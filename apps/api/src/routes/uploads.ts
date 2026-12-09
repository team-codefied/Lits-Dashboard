import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/errors.js';
import { storage } from '../lib/services.js';
import { env } from '../lib/env.js';
import { parse } from '../app.js';

/** Detect type from magic bytes — never trust the client-supplied mimetype or filename. */
function sniff(b: Buffer): { mime: string; ext: string } | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg' };
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: '.png' };
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: '.webp' };
  if (b.length > 5 && b.subarray(0, 5).toString() === '%PDF-') return { mime: 'application/pdf', ext: '.pdf' };
  return null;
}

export async function uploadRoutes(app: FastifyInstance) {
  app.post('/uploads', { preHandler: app.auth(), config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { purpose } = parse(z.object({ purpose: z.enum(['image', 'document']).default('image') }), req.query);
    const part = await req.file();
    if (!part) throw badRequest('No file provided');
    let buf: Buffer;
    try { buf = await part.toBuffer(); } catch { throw new HttpError(413, 'FILE_TOO_LARGE', 'File must be 5MB or smaller'); }
    const t = sniff(buf);
    if (!t || (purpose === 'image' && t.mime === 'application/pdf')) throw new HttpError(415, 'UNSUPPORTED_TYPE', purpose === 'image' ? 'Only JPG, PNG or WebP images are allowed' : 'Only JPG, PNG, WebP or PDF files are allowed');
    const key = await storage.put(buf, t.ext);
    const safeName = part.filename.replace(/[^\w.\- ]/g, '_').slice(0, 80);
    const asset = await prisma.mediaAsset.create({ data: { ownerId: req.me.id, filename: safeName, storageKey: key, mime: t.mime, size: buf.length, isPrivate: purpose === 'document' } });
    return reply.status(201).send({ id: asset.id, url: `${env.PUBLIC_API_URL}/api/v1/files/${asset.id}`, mime: asset.mime, size: asset.size, private: asset.isPrivate });
  });

  // Public assets are served openly; private documents require the owner or an admin.
  app.get('/files/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const a = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!a) throw notFound();
    if (a.isPrivate) {
      await app.auth()(req, reply);
      if (req.me.id !== a.ownerId && req.me.role !== 'ADMIN') throw forbidden();
    }
    const buf = await storage.read(a.storageKey);
    return reply.header('Content-Type', a.mime).header('X-Content-Type-Options', 'nosniff').header('Cache-Control', a.isPrivate ? 'private, no-store' : 'public, max-age=86400').header('Content-Disposition', `inline; filename="${a.filename}"`).send(buf);
  });
}
