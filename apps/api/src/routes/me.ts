import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { changePasswordSchema, profileUpdateSchema, reviewSchema } from '@lits/shared';
import { prisma } from '../lib/db.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit, notify } from '../lib/services.js';
import { bizCard, originFrom, productCard } from '../lib/serialize.js';
import { parse } from '../app.js';
import { sessionUser } from './auth.js';

const bizInc = { categories: { select: { id: true, name: true, slug: true } } } as const;

export async function meRoutes(app: FastifyInstance) {
  const authed = { preHandler: app.auth() };

  app.get('/me', authed, async (req) => {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: req.me.id }, include: { business: { select: { id: true, verification: true } } } });
    const [enquiries, quotes, orders, saved] = await Promise.all([
      prisma.enquiry.count({ where: { customerId: u.id } }),
      prisma.quotation.count({ where: { enquiry: { customerId: u.id } } }),
      prisma.order.count({ where: { buyerId: u.id } }),
      prisma.savedItem.count({ where: { userId: u.id } }),
    ]);
    return { user: sessionUser(u), city: u.city, createdAt: u.createdAt, verification: u.business?.verification ?? null, stats: { enquiries, quotes, orders, saved } };
  });

  app.patch('/me', authed, async (req) => {
    const data = parse(profileUpdateSchema, req.body);
    const u = await prisma.user.update({ where: { id: req.me.id }, data, include: { business: { select: { id: true } } } });
    return { user: sessionUser(u) };
  });

  app.post('/me/password', { ...authed, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
    const u = await prisma.user.findUniqueOrThrow({ where: { id: req.me.id } });
    if (!(await bcrypt.compare(currentPassword, u.passwordHash))) throw new HttpError(400, 'INVALID_CREDENTIALS', 'Current password is incorrect');
    await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12) } });
    await prisma.refreshToken.updateMany({ where: { userId: u.id, revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  });

  /* ---- Notifications ---- */
  app.get('/notifications', authed, async (req) => {
    const { page, pageSize, unread } = parse(z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20), unread: z.enum(['true']).optional() }), req.query);
    const where = { userId: req.me.id, ...(unread && { readAt: null }) };
    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: req.me.id, readAt: null } }),
    ]);
    return { items, total, page, pageSize, unreadCount };
  });
  app.post('/notifications/read-all', authed, async (req) => {
    await prisma.notification.updateMany({ where: { userId: req.me.id, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  });
  app.post('/notifications/:id/read', authed, async (req) => {
    const { id } = req.params as { id: string };
    const r = await prisma.notification.updateMany({ where: { id, userId: req.me.id }, data: { readAt: new Date() } });
    if (!r.count) throw notFound();
    return { ok: true };
  });

  /* ---- Saved (favourites) ---- */
  app.get('/me/saved', authed, async (req) => {
    const origin = originFrom(req.query as { lat?: string; lng?: string });
    const rows = await prisma.savedItem.findMany({
      where: { userId: req.me.id }, orderBy: { createdAt: 'desc' },
      include: { business: { include: bizInc }, product: { include: { business: { include: bizInc }, category: true } } },
    });
    return {
      businesses: rows.filter((r) => r.business).map((r) => bizCard(r.business!, origin)),
      products: rows.filter((r) => r.product).map((r) => productCard(r.product!, origin)),
    };
  });
  app.get('/me/saved/ids', authed, async (req) => {
    const rows = await prisma.savedItem.findMany({ where: { userId: req.me.id }, select: { businessId: true, productId: true } });
    return { businessIds: rows.map((r) => r.businessId).filter(Boolean), productIds: rows.map((r) => r.productId).filter(Boolean) };
  });
  app.post('/me/saved', authed, async (req) => {
    const b = parse(z.object({ businessId: z.string().optional(), productId: z.string().optional() }).refine((v) => !!v.businessId !== !!v.productId, 'Provide exactly one of businessId or productId'), req.body);
    const key = b.businessId ? { userId_businessId: { userId: req.me.id, businessId: b.businessId } } : { userId_productId: { userId: req.me.id, productId: b.productId! } };
    const existing = await prisma.savedItem.findUnique({ where: key });
    if (existing) { await prisma.savedItem.delete({ where: { id: existing.id } }); return { saved: false }; }
    if (b.businessId ? !(await prisma.business.findUnique({ where: { id: b.businessId } })) : !(await prisma.product.findUnique({ where: { id: b.productId! } }))) throw notFound();
    await prisma.savedItem.create({ data: { userId: req.me.id, businessId: b.businessId, productId: b.productId } });
    return { saved: true };
  });

  /* ---- Verification submission (business roles) ---- */
  app.post('/me/verification', { preHandler: app.auth(['TRADESPERSON', 'SUPPLIER', 'RETAILER']) }, async (req, reply) => {
    const body = parse(z.object({ type: z.string().max(40).default('Business Verification'), documents: z.array(z.object({ assetId: z.string(), label: z.string().max(80) })).min(1).max(6) }), req.body);
    const assets = await prisma.mediaAsset.findMany({ where: { id: { in: body.documents.map((d) => d.assetId) }, ownerId: req.me.id } });
    if (assets.length !== body.documents.length) throw badRequest('Documents must be files you uploaded');
    const v = await prisma.$transaction(async (tx) => {
      const v = await tx.verification.create({ data: { userId: req.me.id, type: body.type, documents: { create: body.documents.map((d) => ({ assetId: d.assetId, label: d.label })) } } });
      await tx.business.updateMany({ where: { ownerId: req.me.id }, data: { verification: 'UNDER_REVIEW' } });
      return v;
    });
    await audit(req.me.id, 'verification.submit', 'Verification', v.id);
    return reply.status(201).send({ id: v.id, status: v.status });
  });
  app.get('/me/verification', { preHandler: app.auth() }, async (req) => ({
    items: await prisma.verification.findMany({ where: { userId: req.me.id }, orderBy: { submittedAt: 'desc' }, include: { documents: true } }),
  }));

  /* ---- Reviews ---- */
  app.post('/businesses/:id/reviews', authed, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = parse(reviewSchema, req.body);
    const biz = await prisma.business.findUnique({ where: { id } });
    if (!biz) throw notFound('Business not found');
    if (biz.ownerId === req.me.id) throw forbidden('You cannot review your own business');
    const dealt = await prisma.enquiry.count({ where: { customerId: req.me.id, businessId: id } });
    if (!dealt) throw forbidden('You can review a business after sending an enquiry');
    await prisma.$transaction(async (tx) => {
      await tx.review.upsert({ where: { businessId_authorId: { businessId: id, authorId: req.me.id } }, update: input, create: { ...input, businessId: id, authorId: req.me.id } });
      const agg = await tx.review.aggregate({ where: { businessId: id }, _avg: { rating: true }, _count: true });
      await tx.business.update({ where: { id }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
    });
    await notify(biz.ownerId, 'review', 'New review', `${req.me.name} left a ${input.rating}★ review`, { businessId: id });
    return reply.status(201).send({ ok: true });
  });
}
