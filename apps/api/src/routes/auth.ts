import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { registerSchema, loginSchema, verifyOtpSchema, resendOtpSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema, type SessionUser } from '@lits/shared';
import { Business, OtpCode, Op, RefreshToken, User, mustFind, tx } from '../lib/db.js';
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
  const user = await mustFind(User, userId, { include: [{ model: Business, as: 'business', attributes: ['id'] }] });
  const accessToken = app.jwt.sign({ sub: user.id });
  const refreshToken = randomToken();
  await RefreshToken.create({ userId, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_DAYS * 864e5) });
  return { accessToken, refreshToken, user: sessionUser(user) };
}

async function createOtp(userId: string, email: string, purpose = 'VERIFY_EMAIL') {
  const code = otp6();
  await OtpCode.update({ usedAt: new Date() }, { where: { userId, purpose, usedAt: null } });
  await OtpCode.create({ userId, purpose, codeHash: sha256(code), expiresAt: new Date(Date.now() + 10 * 60_000) });
  const verify = purpose === 'VERIFY_EMAIL';
  const r = await sendEmail(email, verify ? 'Your LITS verification code' : 'Reset your LITS password', `Your LITS ${verify ? 'verification' : 'password reset'} code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`);
  // Only expose the code in non-production when the console provider is active (no real email is sent).
  const devCode = env.NODE_ENV !== 'production' && env.EMAIL_PROVIDER === 'console' ? code : undefined;
  return { emailDelivered: r.delivered, devCode };
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', strict, async (req, reply) => {
    const input = parse(registerSchema, req.body);
    const exists = await User.findOne({ where: { email: input.email } });
    if (exists) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
    const passwordHash = await bcrypt.hash(input.password, 12);
    const isBusiness = input.role !== 'CUSTOMER';
    const user = await tx(async (t) => {
      const u = await User.create({ email: input.email, name: input.name, phone: input.phone ?? null, role: input.role, passwordHash }, { transaction: t });
      if (isBusiness) {
        const name = input.businessName ?? `${input.name}${input.role === 'TRADESPERSON' ? '' : ' Ltd'}`;
        const base = slugify(name);
        const clash = await Business.count({ where: { slug: { [Op.startsWith]: base } }, transaction: t });
        await Business.create({ ownerId: u.id, type: input.role, name, slug: clash ? `${base}-${clash + 1}` : base, phone: input.phone ?? null }, { transaction: t });
      }
      return u;
    });
    const otp = await createOtp(user.id, user.email);
    await audit(user.id, 'auth.register', 'User', user.id, { role: input.role });
    return reply.status(201).send({ email: user.email, verificationRequired: true, ...otp });
  });

  app.post('/auth/verify-otp', strict, async (req) => {
    const { email, code } = parse(verifyOtpSchema, req.body);
    const user = await User.findOne({ where: { email } });
    const bad = new HttpError(400, 'INVALID_CODE', 'That code is incorrect or has expired');
    if (!user) throw bad;
    const rec = await OtpCode.findOne({ where: { userId: user.id, purpose: 'VERIFY_EMAIL', usedAt: null }, order: [['createdAt', 'DESC']] });
    if (!rec || rec.expiresAt < new Date() || rec.attempts >= 5) throw bad;
    if (rec.codeHash !== sha256(code)) {
      await OtpCode.increment('attempts', { by: 1, where: { id: rec.id } });
      throw bad;
    }
    await tx(async (t) => {
      await OtpCode.update({ usedAt: new Date() }, { where: { id: rec.id }, transaction: t });
      await User.update({ emailVerifiedAt: new Date() }, { where: { id: user.id }, transaction: t });
    });
    await notify(user.id, 'welcome', 'Welcome to LITS', 'Your email is verified. Complete your profile to get started.');
    return issueTokens(app, user.id);
  });

  app.post('/auth/resend-otp', strict, async (req) => {
    const { email } = parse(resendOtpSchema, req.body);
    const user = await User.findOne({ where: { email } });
    // Always respond the same way to avoid account enumeration.
    if (user && !user.emailVerifiedAt) return { sent: true, ...(await createOtp(user.id, user.email)) };
    return { sent: true };
  });

  app.post('/auth/login', strict, async (req) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await User.findOne({ where: { email } });
    // Constant-ish time: always run bcrypt.
    const ok = await bcrypt.compare(password, user?.passwordHash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidu');
    if (!user || !ok) throw unauthorized('Incorrect email or password', 'INVALID_CREDENTIALS');
    if (user.status === 'BLOCKED' || user.status === 'SUSPENDED') throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
    if (!user.emailVerifiedAt) throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first');
    return issueTokens(app, user.id);
  });

  app.post('/auth/refresh', strict, async (req) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    const rec = await RefreshToken.findOne({ where: { tokenHash: sha256(refreshToken) } });
    if (!rec || rec.revokedAt || rec.expiresAt < new Date()) throw unauthorized('Session expired', 'SESSION_EXPIRED');
    const user = await User.findByPk(rec.userId);
    if (!user || user.status === 'BLOCKED' || user.status === 'SUSPENDED') throw unauthorized('Session expired', 'SESSION_EXPIRED');
    await RefreshToken.update({ revokedAt: new Date() }, { where: { id: rec.id } }); // rotate
    return issueTokens(app, rec.userId);
  });

  app.post('/auth/forgot-password', strict, async (req) => {
    const { email } = parse(forgotPasswordSchema, req.body);
    const user = await User.findOne({ where: { email } });
    // Same response whether or not the account exists (no enumeration).
    if (user && user.status === 'ACTIVE') return { sent: true, ...(await createOtp(user.id, user.email, 'RESET_PASSWORD')) };
    return { sent: true };
  });

  app.post('/auth/reset-password', strict, async (req) => {
    const { email, code, newPassword } = parse(resetPasswordSchema, req.body);
    const bad = new HttpError(400, 'INVALID_CODE', 'That code is incorrect or has expired');
    const user = await User.findOne({ where: { email } });
    if (!user) throw bad;
    const rec = await OtpCode.findOne({ where: { userId: user.id, purpose: 'RESET_PASSWORD', usedAt: null }, order: [['createdAt', 'DESC']] });
    if (!rec || rec.expiresAt < new Date() || rec.attempts >= 5) throw bad;
    if (rec.codeHash !== sha256(code)) { await OtpCode.increment('attempts', { by: 1, where: { id: rec.id } }); throw bad; }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await tx(async (t) => {
      await OtpCode.update({ usedAt: new Date() }, { where: { id: rec.id }, transaction: t });
      await User.update({ passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() }, { where: { id: user.id }, transaction: t });
      await RefreshToken.update({ revokedAt: new Date() }, { where: { userId: user.id, revokedAt: null }, transaction: t });
    });
    await audit(user.id, 'auth.password_reset', 'User', user.id);
    return { ok: true };
  });

  app.post('/auth/logout', async (req) => {
    const body = (req.body ?? {}) as { refreshToken?: string };
    if (body.refreshToken) await RefreshToken.update({ revokedAt: new Date() }, { where: { tokenHash: sha256(body.refreshToken), revokedAt: null } });
    return { ok: true };
  });
}
