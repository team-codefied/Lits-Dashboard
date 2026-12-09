import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16).default('dev-only-secret-change-me-please-0123456789'),
  CORS_ORIGINS: z.string().default('http://localhost:4321,capacitor://localhost,http://localhost'),
  PUBLIC_API_URL: z.string().default('http://localhost:4000'),
  EMAIL_PROVIDER: z.enum(['console', 'resend']).default('console'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('LITS <no-reply@example.com>'),
  UPLOAD_DIR: z.string().default('./uploads'),
});
export const env = schema.parse(process.env);
if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('dev-only')) {
  throw new Error('JWT_SECRET must be set in production');
}
