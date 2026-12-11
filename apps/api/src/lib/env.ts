import 'dotenv/config';
import { z } from 'zod';

// Tolerate stray spaces, quotes, an inline "# comment" or capital letters in .env values (e.g. EMAIL_PROVIDER="SMTP ").
const clean = (v: unknown) => (typeof v === 'string' ? (v.split('#')[0] ?? '').trim().replace(/^["']|["']$/g, '').trim().toLowerCase() || undefined : v);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16).default('dev-only-secret-change-me-please-0123456789'),
  CORS_ORIGINS: z.string().default('http://localhost:4321,capacitor://localhost,http://localhost'),
  PUBLIC_API_URL: z.string().default('http://localhost:4000'),
  EMAIL_PROVIDER: z.preprocess(clean, z.enum(['console', 'resend', 'smtp']).default('console')),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(465),
  SMTP_SECURE: z.preprocess(clean, z.enum(['true', 'false']).default('true')),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('LITS <no-reply@example.com>'),
  UPLOAD_DIR: z.string().default('./uploads'),
});
export const env = schema.parse(process.env);
if (env.NODE_ENV === 'production' && env.EMAIL_PROVIDER === 'console') {
  console.warn('[email] EMAIL_PROVIDER=console: verification and reset codes are NOT emailed. Set EMAIL_PROVIDER=smtp or resend.');
}
if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('dev-only')) {
  throw new Error('JWT_SECRET must be set in production');
}
