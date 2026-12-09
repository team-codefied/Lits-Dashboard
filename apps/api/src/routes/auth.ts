import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { registerSchema, loginSchema, verifyOtpSchema, resendOtpSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema, type SessionUser } from '@lits/shared';
import { prisma } from '../lib/db.js';
import { env } from '../lib/env.js';
import { HttpError, conflict, unauthorized } from '../lib/errors.js';
import { otp6, randomToken, sha256, slugify } from '../lib/util.js';
import { audit, notify, sendEmail } from '../lib/services.js';
import { parse } from '../app.js';

const strict = { config: { rateLimit: { max: env.NODE_ENV === 'test' ? 10_000 : 10, timeWindow: '1 minute' } } };
const REFRESH_DAYS = 30;

export function sessionUser(u: { id: string; email: string; name: string; role: string; status: string; emailVerifiedAt: Date | null; phone: string | null; avatarUrl: string | null; business?: { id: string } | null }): SessionUser {
  return { id: u.id, email: u.email, name: u.name, role: u.role as SessionUser['role'], status: u.status, emailVerified: !!u.emailVerifiedAt, phone: u.phone, avatarUrl: u.avatarUrl, businessId: u.business?.id ?? null };
}

async function issueTokens(app: FastifyInstance, userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { business: { select: { id: true } } } });
  const accessToken = app.jwt.sign({ sub: user.id });
  const refreshToken = randomToken();
  await prisma.refreshToken.create({ data: { userId, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_DAYS * 864e5) } });
  return { accessToken, refreshToken, user: sessionUser(user) };
}

async function createOtp(userId: string, email: string, purpose = 'VERIFY_EMAIL') {
  const code = otp6();
  await prisma.otpCode.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.otpCode.create({ data: { userId, purpose, codeHash: sha256(code), expiresAt: new Date(Date.now() + 10 * 60_000) } });
  const verify = purpose === 'VERIFY_EMAIL';
  const r = await sendEmail(email, verify ? 'Your LITS verification code' : 'Reset your LITS password', `Your LITS ${verify ? 'verification' : 'password reset'} code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`);
  // Only expose the code in non-production when the console provider is active (no real email is sent).
  const devCode = env.NODE_ENV !== 'production' && env.EMAIL_PROVIDER === 'console' ? code : undefined;
  return { emailDelivered: r.delivered, devCode };
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', strict, async (req, reply) => {
    const input = parse(registerSchema, req.body);
    const exists = await prisma.user.findUnique({ where: { email: input.email } });
    if (exists) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
    const passwordHash = await bcrypt.hash(input.password, 12);
    const isBusiness = input.role !== 'CUSTOMER';
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { email: input.email, name: input.name, phone: input.phone, role: input.role, passwordHash } });
      if (isBusiness) {
        const name = input.businessName ?? `${input.name}${input.role === 'TRADESPERSON' ? '' : ' Ltd'}`;
        const base = slugify(name);
        const clash = await tx.business.count({ where: { slug: { startsWith: base } } });
        await tx.business.create({ data: { ownerId: u.id, type: input.role, name, slug: clash ? `${base}-${clash + 1}` : base, phone: input.phone } });
      }
      return u;
    });
    const otp = await createOtp(user.id, user.email);
    await audit(user.id, 'auth.register', 'User', user.id, { role: input.role });
    return reply.status(201).send({ email: user.email, verificationRequired: true, ...otp });
  });

  app.post('/auth/verify-otp', strict, async (req) => {
    const { email, code } = parse(verifyOtpSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    const bad = new HttpError(400, 'INVALID_CODE', 'That code is incorrect or has expired');
    if (!user) throw bad;
    const rec = await prisma.otpCode.findFirst({ where: { userId: user.id, purpose: 'VERIFY_EMAIL', usedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!rec || rec.expiresAt < new Date() || rec.attempts >= 5) throw bad;
    if (rec.codeHash !== sha256(code)) {
      await prisma.otpCode.update({ where: { id: rec.id }, data: { attempts: { increment: 1 } } });
      throw bad;
    }
    await prisma.$transaction([
      prisma.otpCode.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
      prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } }),
    ]);
    await notify(user.id, 'welcome', 'Welcome to LITS', 'Your email is verified. Complete your profile to get started.');
    return issueTokens(app, user.id);
  });

  app.post('/auth/resend-otp', strict, async (req) => {
    const { email } = parse(resendOtpSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    // Always respond the same way to avoid account enumeration.
    if (user && !user.emailVerifiedAt) return { sent: true, ...(await createOtp(user.id, user.email)) };
    return { sent: true };
  });

  app.post('/auth/login', strict, async (req) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    // Constant-ish time: always run bcrypt.
    const ok = await bcrypt.compare(password, user?.passwordHash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidu');
    if (!user || !ok) throw unauthorized('Incorrect email or password', 'INVALID_CREDENTIALS');
    if (user.status === 'BLOCKED' || user.status === 'SUSPENDED') throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
    if (!user.emailVerifiedAt) throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first');
    return issueTokens(app, user.id);
  });

  app.post('/auth/refresh', strict, async (req) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    const rec = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (!rec || rec.revokedAt || rec.expiresAt < new Date()) throw unauthorized('Session expired', 'SESSION_EXPIRED');
    const user = await prisma.user.findUnique({ where: { id: rec.userId } });
    if (!user || user.status === 'BLOCKED' || user.status === 'SUSPENDED') throw unauthorized('Session expired', 'SESSION_EXPIRED');
    await prisma.refreshToken.update({ where: { id: rec.id }, data: { revokedAt: new Date() } }); // rotate
    return issueTokens(app, rec.userId);
  });

  app.post('/auth/forgot-password', strict, async (req) => {
    const { email } = parse(forgotPasswordSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    // Same response whether or not the account exists (no enumeration).
    if (user && user.status === 'ACTIVE') return { sent: true, ...(await createOtp(user.id, user.email, 'RESET_PASSWORD')) };
    return { sent: true };
  });

  app.post('/auth/reset-password', strict, async (req) => {
    const { email, code, newPassword } = parse(resetPasswordSchema, req.body);
    const bad = new HttpError(400, 'INVALID_CODE', 'That code is incorrect or has expired');
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw bad;
    const rec = await prisma.otpCode.findFirst({ where: { userId: user.id, purpose: 'RESET_PASSWORD', usedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!rec || rec.expiresAt < new Date() || rec.attempts >= 5) throw bad;
    if (rec.codeHash !== sha256(code)) { await prisma.otpCode.update({ where: { id: rec.id }, data: { attempts: { increment: 1 } } }); throw bad; }
    await prisma.$transaction([
      prisma.otpCode.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
      prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12), emailVerifiedAt: user.emailVerifiedAt ?? new Date() } }),
      prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await audit(user.id, 'auth.password_reset', 'User', user.id);
    return { ok: true };
  });

  app.post('/auth/logout', async (req) => {
    const body = (req.body ?? {}) as { refreshToken?: string };
    if (body.refreshToken) await prisma.refreshToken.updateMany({ where: { tokenHash: sha256(body.refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  });
}
