import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from './env.js';
import { AuditLog, EnquiryMessage, MediaAsset, Notification, Op, Order, PreRegistration, Review, User, recalcRating, tx } from './db.js';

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
  async remove(key: string) {
    if (key.includes('/') || key.includes('\\') || key.includes('..')) throw new Error('bad key');
    await fs.rm(path.join(root, key), { force: true });
  },
};

/* ---------- Notifications + audit ---------- */
export async function notify(userId: string, type: string, title: string, body?: string, data: Record<string, unknown> = {}) {
  await Notification.create({ userId, type, title, body: body ?? null, data });
}
export async function audit(actorId: string | null, action: string, entity: string, entityId?: string, meta: Record<string, unknown> = {}) {
  await AuditLog.create({ actorId, action, entity, entityId: entityId ?? null, meta });
}

/* ---------- Account deletion (used by the user themself and by an admin) ---------- */
export async function deleteAccount(user: { id: string; email: string; businessId?: string | null }) {
  const files = ((await MediaAsset.findAll({ where: { ownerId: user.id } })) as any[]).map((a) => a.storageKey as string);
  const reviewed = ((await Review.findAll({ where: { authorId: user.id } })) as any[]).map((r) => r.businessId as string);
  await tx(async (t) => {
    // Orders and messages reference users without cascading deletes, so clear them first.
    await Order.destroy({ where: { [Op.or]: [{ buyerId: user.id }, ...(user.businessId ? [{ businessId: user.businessId }] : [])] }, transaction: t });
    await EnquiryMessage.destroy({ where: { senderId: user.id }, transaction: t });
    await PreRegistration.destroy({ where: { email: user.email }, transaction: t });
    await User.destroy({ where: { id: user.id }, transaction: t }); // the database cascades the rest (business, products, enquiries, reviews...)
    for (const businessId of new Set(reviewed)) await recalcRating(businessId, t);
  });
  // Uploaded files live on disk, outside the database. A failure here must not bring the account back.
  for (const key of files) await storage.remove(key).catch((e) => console.error('[storage] could not remove', key, (e as Error).message));
}
