import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import { ZodError, type ZodType } from 'zod';
import type { Role } from '@lits/shared';
import { env } from './lib/env.js';
import { Business, User, sequelize } from './lib/db.js';
import { HttpError, forbidden, unauthorized } from './lib/errors.js';
import { authRoutes } from './routes/auth.js';
import { publicRoutes } from './routes/public.js';
import { enquiryRoutes } from './routes/enquiries.js';
import { businessRoutes } from './routes/business.js';
import { meRoutes } from './routes/me.js';
import { adminRoutes } from './routes/admin.js';
import { uploadRoutes } from './routes/uploads.js';

export interface AuthUser { id: string; email: string; name: string; role: Role; status: string; businessId: string | null }
declare module 'fastify' {
  interface FastifyRequest { me: AuthUser }
  interface FastifyInstance { auth: (roles?: Role[]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void> }
}

export function parse<T>(schema: ZodType<T>, data: unknown): T {
  return schema.parse(data);
}

export async function buildApp() {
  const app = Fastify({ trustProxy: true, logger: env.NODE_ENV === 'test' ? false : { level: 'info', redact: ['req.headers.authorization'] }, bodyLimit: 1_000_000 });

  await app.register(helmet, { crossOriginResourcePolicy: { policy: 'cross-origin' } });
  const corsOrigins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  await app.register(cors, {
    origin: corsOrigins.includes('*') ? true : corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: false,
  });
  await app.register(rateLimit, { global: true, max: env.NODE_ENV === 'test' ? 10_000 : 300, timeWindow: '1 minute' });
  await app.register(jwt, { secret: env.JWT_SECRET, sign: { expiresIn: '15m' } });
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

  app.decorateRequest('me', undefined as unknown as AuthUser);
  app.decorate('auth', (roles?: Role[]) => async (req: FastifyRequest) => {
    let payload: { sub: string };
    try {
      payload = await req.jwtVerify<{ sub: string }>();
    } catch {
      throw unauthorized('Invalid or expired token', 'INVALID_TOKEN');
    }
    // Never trust role/status from the token: reload from the database on every request.
    const u: any = await User.findByPk(payload.sub, { include: [{ model: Business, as: 'business', attributes: ['id'] }] });
    if (!u) throw unauthorized('Account not found', 'INVALID_TOKEN');
    if (u.status === 'BLOCKED' || u.status === 'SUSPENDED') throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
    req.me = { id: u.id, email: u.email, name: u.name, role: u.role as Role, status: u.status, businessId: u.business?.id ?? null };
    if (roles && !roles.includes(req.me.role)) throw forbidden();
  });

  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const i of err.issues) fields[i.path.join('.') || '_'] ??= i.message;
      return reply.status(400).send({ error: { code: 'VALIDATION_ERROR', message: 'Please check the highlighted fields', fields } });
    }
    if (err instanceof HttpError) return reply.status(err.status).send({ error: { code: err.code, message: err.message, fields: err.fields } });
    if (err.statusCode === 429) return reply.status(429).send({ error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down' } });
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ error: { code: err.code ?? 'BAD_REQUEST', message: err.message } });
    req.log.error(err); if (env.NODE_ENV === 'test') console.error(err);
    return reply.status(500).send({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));

  app.get('/health', async () => {
    await sequelize.query('SELECT 1');
    return { status: 'ok', db: 'up', time: new Date().toISOString() };
  });

  await app.register(
    async (v1) => {
      await v1.register(authRoutes);
      await v1.register(publicRoutes);
      await v1.register(meRoutes);
      await v1.register(enquiryRoutes);
      await v1.register(businessRoutes);
      await v1.register(uploadRoutes);
      await v1.register(adminRoutes);
    },
    { prefix: '/api/v1' },
  );
  return app;
}
