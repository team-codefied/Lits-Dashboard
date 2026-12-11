import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from './env.js';
import { prisma } from './db.js';

/* ---------- Email adapter ---------- */
export interface EmailResult { delivered: boolean; provider: string }
let mailer: Transporter | undefined;
export async function sendEmail(to: string, subject: string, text: string): Promise<EmailResult> {
  if (env.EMAIL_PROVIDER === 'resend') {
    if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY missing');
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) { console.error('[email] resend failed', res.status, (await res.text().catch(() => '')).slice(0, 300)); return { delivered: false, provider: 'resend' }; }
      return { delivered: true, provider: 'resend' };
    } catch (e) {
      console.error('[email] resend error', (e as Error).message);
      return { delivered: false, provider: 'resend' };
    }
  }
  if (env.EMAIL_PROVIDER === 'smtp') {
    try {
      if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) throw new Error('SMTP_HOST, SMTP_USER and SMTP_PASS must be set');
      mailer ??= nodemailer.createTransport({ host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE === 'true', auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
      await mailer.sendMail({ from: env.EMAIL_FROM, to, subject, text });
      return { delivered: true, provider: 'smtp' };
    } catch (e) {
      console.error('[email] smtp error', (e as Error).message);
      return { delivered: false, provider: 'smtp' };
    }
  }
  // console provider: development only. Does NOT deliver email.
  console.log(`[email:console] to=${to} subject="${subject}"\n${text}`);
  return { delivered: false, provider: 'console' };
}

/* ---------- Storage adapter (local disk; swap for S3 by implementing the same interface) ---------- */
const root = path.resolve(env.UPLOAD_DIR);
export const storage = {
  async put(buf: Buffer, ext: string) {
    await fs.mkdir(root, { recursive: true });
    const key = `${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(root, key), buf);
    return key;
  },
  async read(key: string) {
    if (key.includes('/') || key.includes('\\') || key.includes('..')) throw new Error('bad key');
    return fs.readFile(path.join(root, key));
  },
};

/* ---------- Notifications + audit ---------- */
export async function notify(userId: string, type: string, title: string, body?: string, data: Record<string, unknown> = {}) {
  await prisma.notification.create({ data: { userId, type, title, body, data: data as object } });
}
export async function audit(actorId: string | null, action: string, entity: string, entityId?: string, meta: Record<string, unknown> = {}) {
  await prisma.auditLog.create({ data: { actorId, action, entity, entityId, meta: meta as object } });
}
