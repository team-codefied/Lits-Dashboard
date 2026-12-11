import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { adminProductDecisionSchema, adminUserUpdateSchema, adminVerificationDecisionSchema, categorySchema, USER_STATUSES } from '@lits/shared';
import { prisma } from '../lib/db.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit, notify } from '../lib/services.js';
import { num, slugify } from '../lib/util.js';
import { parse } from '../app.js';
import type { Prisma } from '../generated/prisma/client.js';

const pg = z.object({ q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(10) });
const ROLE_ENUM = z.enum(['CUSTOMER', 'TRADESPERSON', 'SUPPLIER', 'RETAILER', 'ADMIN']);
const day = (d: Date) => d.toISOString().slice(0, 10);

export async function adminRoutes(app: FastifyInstance) {
  // Every route in this plugin is admin-only (checked against the DB role, not the token).
  app.addHook('preHandler', app.auth(['ADMIN']));
  const skipTake = (q: { page: number; pageSize: number }) => ({ skip: (q.page - 1) * q.pageSize, take: q.pageSize });

  app.get('/admin/stats', async (req) => {
    const { days } = parse(z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d)).default(30) }), req.query);
    const from = new Date(Date.now() - days * 864e5), prev = new Date(Date.now() - 2 * days * 864e5);
    const pct = (c: number, p: number) => (p === 0 ? (c > 0 ? 100 : 0) : Math.round(((c - p) / p) * 100));
    const roleGroups = await prisma.user.groupBy({ by: ['role'], _count: true });
    const roleNew = await prisma.user.groupBy({ by: ['role'], where: { createdAt: { gte: from } }, _count: true });
    const rolePrev = await prisma.user.groupBy({ by: ['role'], where: { createdAt: { gte: prev, lt: from } }, _count: true });
    const get = (g: { role: string; _count: number }[], r: string) => g.find((x) => x.role === r)?._count ?? 0;
    const [totalUsers, newUsers, prevUsers, listings, enquiries, revAgg, revPrev, recentUsers, pendingVerif, pendingProducts, signups, recentActivity, openEnq, orders] = await Promise.all([
      prisma.user.count(), prisma.user.count({ where: { createdAt: { gte: from } } }), prisma.user.count({ where: { createdAt: { gte: prev, lt: from } } }),
      prisma.product.count(), prisma.enquiry.count(),
      prisma.order.aggregate({ where: { createdAt: { gte: from }, status: { not: 'CANCELLED' } }, _sum: { total: true } }),
      prisma.order.aggregate({ where: { createdAt: { gte: prev, lt: from }, status: { not: 'CANCELLED' } }, _sum: { total: true } }),
      prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5, include: { business: { select: { name: true, city: true } } } }),
      prisma.verification.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
      prisma.product.count({ where: { status: 'PENDING' } }),
      prisma.user.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 6 }),
      prisma.enquiry.count({ where: { status: 'NEW' } }),
      prisma.order.count(),
    ]);
    const trend = new Map<string, number>();
    for (let i = days - 1; i >= 0; i--) trend.set(day(new Date(Date.now() - i * 864e5)), 0);
    for (const s of signups) { const k = day(s.createdAt); if (trend.has(k)) trend.set(k, trend.get(k)! + 1); }
    const rev = num(revAgg._sum.total);
    return {
      days,
      users: { total: totalUsers, change: pct(newUsers, prevUsers) },
      byRole: Object.fromEntries(['TRADESPERSON', 'SUPPLIER', 'RETAILER', 'CUSTOMER'].map((r) => [r, { count: get(roleGroups, r), change: pct(get(roleNew, r), get(rolePrev, r)) }])),
      listings, enquiries, orders, revenue: { total: rev, change: pct(rev, num(revPrev._sum.total)) },
      signupTrend: [...trend].map(([date, count]) => ({ date, count })),
      recentUsers: recentUsers.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, createdAt: u.createdAt, company: u.business?.name ?? null, city: u.business?.city ?? u.city })),
      pending: { verifications: pendingVerif, products: pendingProducts, newEnquiries: openEnq },
      recentActivity: recentActivity.map((a) => ({ id: a.id, action: a.action, entity: a.entity, createdAt: a.createdAt })),
    };
  });

  /* ---- Users ---- */
  app.get('/admin/users', async (req) => {
    const q = parse(pg.extend({ role: ROLE_ENUM.optional(), status: z.enum(USER_STATUSES).optional() }), req.query);
    const where: Prisma.UserWhereInput = { ...(q.role && { role: q.role }), ...(q.status && { status: q.status }), ...(q.q && { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }, { business: { name: { contains: q.q, mode: 'insensitive' } } }] }) };
    const [items, total] = await Promise.all([
      prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, include: { business: { select: { id: true, name: true, city: true, verification: true } } }, ...skipTake(q) }),
      prisma.user.count({ where }),
    ]);
    return { items: items.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, status: u.status, emailVerified: !!u.emailVerifiedAt, createdAt: u.createdAt, business: u.business })), total, page: q.page, pageSize: q.pageSize };
  });

  app.patch('/admin/users/:id', async (req) => {
    const { id } = req.params as { id: string };
    const { status } = parse(adminUserUpdateSchema, req.body);
    if (id === req.me.id) throw forbidden('You cannot change your own account status');
    const u = await prisma.user.findUnique({ where: { id } });
    if (!u) throw notFound('User not found');
    if (u.role === 'ADMIN') throw forbidden('Admin accounts cannot be modified here');
    await prisma.user.update({ where: { id }, data: { status } });
    if (status !== 'ACTIVE') await prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(req.me.id, `user.status.${status.toLowerCase()}`, 'User', id, { from: u.status });
    return { ok: true, status };
  });

  // Permanently delete an account and everything it owns (business, products, enquiries, messages, orders, files).
  app.delete('/admin/users/:id', async (req) => {
    const { id } = req.params as { id: string };
    if (id === req.me.id) throw forbidden('You cannot delete your own account');
    const u = await prisma.user.findUnique({ where: { id }, include: { business: { select: { id: true } } } });
    if (!u) throw notFound('User not found');
    if (u.role === 'ADMIN') throw forbidden('Admin accounts cannot be deleted here');
    await prisma.$transaction([
      // Orders and messages reference users without cascading deletes, so clear them first.
      prisma.order.deleteMany({ where: { OR: [{ buyerId: id }, ...(u.business ? [{ businessId: u.business.id }] : [])] } }),
      prisma.enquiryMessage.deleteMany({ where: { senderId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);
    await audit(req.me.id, 'user.delete', 'User', id, { email: u.email, role: u.role });
    return { ok: true };
  });

  /* ---- Verification ---- */
  app.get('/admin/verifications', async (req) => {
    const q = parse(pg.extend({ status: z.enum(['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION']).optional() }), req.query);
    const where: Prisma.VerificationWhereInput = { ...(q.status && { status: q.status }), ...(q.q && { user: { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }] } }) };
    const [rows, total, groups] = await Promise.all([
      prisma.verification.findMany({ where, orderBy: { submittedAt: 'desc' }, include: { user: { select: { id: true, name: true, email: true, phone: true, role: true, business: { select: { name: true, tradeCategory: true, city: true } } } }, documents: { include: { asset: { select: { id: true, mime: true, filename: true } } } } }, ...skipTake(q) }),
      prisma.verification.count({ where }),
      prisma.verification.groupBy({ by: ['status'], _count: true }),
    ]);
    const counts: Record<string, number> = { ALL: 0 };
    for (const g of groups) { counts[g.status] = g._count; counts.ALL += g._count; }
    return { items: rows.map((v) => ({ id: v.id, type: v.type, status: v.status, submittedAt: v.submittedAt, reviewNote: v.reviewNote, user: v.user, documents: v.documents.map((d) => ({ id: d.id, label: d.label, assetId: d.assetId, mime: d.asset.mime, filename: d.asset.filename })) })), total, page: q.page, pageSize: q.pageSize, counts };
  });

  app.post('/admin/verifications/:id/decision', async (req) => {
    const { id } = req.params as { id: string };
    const { decision, note } = parse(adminVerificationDecisionSchema, req.body);
    const v = await prisma.verification.findUnique({ where: { id } });
    if (!v) throw notFound('Verification not found');
    await prisma.$transaction([
      prisma.verification.update({ where: { id }, data: { status: decision, reviewNote: note, reviewedAt: new Date() } }),
      prisma.business.updateMany({ where: { ownerId: v.userId }, data: { verification: decision } }),
    ]);
    const msg = { VERIFIED: 'Your business is now verified.', REJECTED: 'Your verification was rejected.', RESUBMISSION: 'Please resubmit your verification documents.' }[decision];
    await notify(v.userId, 'verification', 'Verification update', note ? `${msg} ${note}` : msg, { verificationId: id, decision });
    await audit(req.me.id, `verification.${decision.toLowerCase()}`, 'Verification', id);
    return { ok: true, status: decision };
  });

  /* ---- Businesses ---- */
  app.get('/admin/businesses', async (req) => {
    const q = parse(pg.extend({ type: z.enum(['TRADESPERSON', 'SUPPLIER', 'RETAILER']).optional() }), req.query);
    const where: Prisma.BusinessWhereInput = { ...(q.type && { type: q.type }), ...(q.q && { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { city: { contains: q.q, mode: 'insensitive' } }] }) };
    const [items, total] = await Promise.all([
      prisma.business.findMany({ where, orderBy: { createdAt: 'desc' }, include: { owner: { select: { name: true, email: true } }, _count: { select: { products: true, enquiries: true } } }, ...skipTake(q) }),
      prisma.business.count({ where }),
    ]);
    return { items: items.map((b) => ({ id: b.id, name: b.name, type: b.type, city: b.city, verification: b.verification, suspended: b.suspended, owner: b.owner, products: b._count.products, enquiries: b._count.enquiries, rating: b.ratingAvg, createdAt: b.createdAt })), total, page: q.page, pageSize: q.pageSize };
  });
  app.patch('/admin/businesses/:id', async (req) => {
    const { id } = req.params as { id: string };
    const { suspended } = parse(z.object({ suspended: z.boolean() }), req.body);
    const b = await prisma.business.findUnique({ where: { id } });
    if (!b) throw notFound();
    await prisma.business.update({ where: { id }, data: { suspended } });
    await audit(req.me.id, suspended ? 'business.suspend' : 'business.restore', 'Business', id);
    return { ok: true, suspended };
  });

  /* ---- Listings / products ---- */
  app.get('/admin/products', async (req) => {
    const q = parse(pg.extend({ status: z.enum(['ACTIVE', 'PENDING', 'REJECTED', 'ARCHIVED']).optional(), categoryId: z.string().optional(), sellerType: z.enum(['SUPPLIER', 'RETAILER', 'TRADESPERSON']).optional(), outOfStock: z.enum(['true']).optional() }), req.query);
    const where: Prisma.ProductWhereInput = { ...(q.status && { status: q.status }), ...(q.categoryId && { categoryId: q.categoryId }), ...(q.sellerType && { business: { type: q.sellerType } }), ...(q.outOfStock && { stock: 0 }), ...(q.q && { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { sku: { contains: q.q, mode: 'insensitive' } }, { brand: { contains: q.q, mode: 'insensitive' } }] }) };
    const [items, total, groups, outOfStock, categories] = await Promise.all([
      prisma.product.findMany({ where, orderBy: { createdAt: 'desc' }, include: { category: true, business: { select: { id: true, name: true, type: true } } }, ...skipTake(q) }),
      prisma.product.count({ where }), prisma.product.groupBy({ by: ['status'], _count: true }), prisma.product.count({ where: { stock: 0 } }), prisma.category.count(),
    ]);
    const counts: Record<string, number> = { ALL: 0, ACTIVE: 0, PENDING: 0, REJECTED: 0, ARCHIVED: 0 };
    for (const g of groups) { counts[g.status] = g._count; counts.ALL += g._count; }
    return { items: items.map((p) => ({ id: p.id, name: p.name, sku: p.sku, brand: p.brand, price: num(p.price), stock: p.stock, status: p.status, imageUrl: p.imageUrls[0] ?? null, category: p.category.name, business: p.business })), total, page: q.page, pageSize: q.pageSize, counts: { ...counts, OUT_OF_STOCK: outOfStock, CATEGORIES: categories } };
  });
  app.patch('/admin/products/:id/status', async (req) => {
    const { id } = req.params as { id: string };
    const { status } = parse(adminProductDecisionSchema, req.body);
    const p = await prisma.product.findUnique({ where: { id }, include: { business: true } });
    if (!p) throw notFound('Product not found');
    await prisma.product.update({ where: { id }, data: { status } });
    if (status === 'ACTIVE' || status === 'REJECTED') await notify(p.business.ownerId, 'product.decision', `Listing ${status === 'ACTIVE' ? 'approved' : 'rejected'}`, p.name, { productId: id });
    await audit(req.me.id, `product.${status.toLowerCase()}`, 'Product', id);
    return { ok: true, status };
  });

  /* ---- Enquiries & orders oversight ---- */
  app.get('/admin/enquiries', async (req) => {
    const q = parse(pg.extend({ status: z.enum(['NEW', 'IN_PROGRESS', 'REPLIED', 'COMPLETED', 'CLOSED']).optional() }), req.query);
    const where: Prisma.EnquiryWhereInput = { ...(q.status && { status: q.status }), ...(q.q && { OR: [{ subject: { contains: q.q, mode: 'insensitive' } }, { customer: { name: { contains: q.q, mode: 'insensitive' } } }, { business: { name: { contains: q.q, mode: 'insensitive' } } }] }) };
    const [items, total, groups] = await Promise.all([
      prisma.enquiry.findMany({ where, orderBy: { createdAt: 'desc' }, include: { customer: { select: { name: true, email: true } }, business: { select: { name: true, city: true } }, quotations: { select: { amount: true, status: true } } }, ...skipTake(q) }),
      prisma.enquiry.count({ where }), prisma.enquiry.groupBy({ by: ['status'], _count: true }),
    ]);
    const counts: Record<string, number> = { ALL: 0 };
    for (const g of groups) { counts[g.status] = g._count; counts.ALL += g._count; }
    return { items: items.map((e) => ({ id: e.id, subject: e.subject, status: e.status, createdAt: e.createdAt, customer: e.customer, business: e.business, estimatedValue: e.quotations[0] ? num(e.quotations[0].amount) : null })), total, page: q.page, pageSize: q.pageSize, counts };
  });
  app.get('/admin/orders', async (req) => {
    const q = parse(pg, req.query);
    const [items, total, sum] = await Promise.all([
      prisma.order.findMany({ orderBy: { createdAt: 'desc' }, include: { buyer: { select: { name: true } }, business: { select: { name: true } } }, ...skipTake(q) }),
      prisma.order.count(), prisma.order.aggregate({ where: { status: { not: 'CANCELLED' } }, _sum: { total: true } }),
    ]);
    return { items: items.map((o) => ({ id: o.id, total: num(o.total), status: o.status, createdAt: o.createdAt, buyer: o.buyer.name, business: o.business.name })), total, page: q.page, pageSize: q.pageSize, revenue: num(sum._sum.total) };
  });

  /* ---- Categories ---- */
  app.post('/admin/categories', async (req, reply) => {
    const d = parse(categorySchema, req.body);
    const slug = slugify(d.name);
    if (await prisma.category.findUnique({ where: { slug } })) throw new HttpError(409, 'CONFLICT', 'Category already exists');
    const max = await prisma.category.aggregate({ _max: { sortOrder: true } });
    const c = await prisma.category.create({ data: { ...d, slug, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    await audit(req.me.id, 'category.create', 'Category', c.id);
    return reply.status(201).send(c);
  });
  app.patch('/admin/categories/:id', async (req) => {
    const { id } = req.params as { id: string };
    const d = parse(categorySchema.partial(), req.body);
    const c = await prisma.category.update({ where: { id }, data: d }).catch(() => { throw notFound(); });
    await audit(req.me.id, 'category.update', 'Category', id);
    return c;
  });
  app.delete('/admin/categories/:id', async (req) => {
    const { id } = req.params as { id: string };
    if (await prisma.product.count({ where: { categoryId: id } })) throw new HttpError(409, 'CATEGORY_IN_USE', 'Category still has products; move or remove them first');
    await prisma.category.delete({ where: { id } }).catch(() => { throw notFound(); });
    await audit(req.me.id, 'category.delete', 'Category', id);
    return { ok: true };
  });

  /* ---- Reviews moderation ---- */
  app.get('/admin/reviews', async (req) => {
    const q = parse(pg, req.query);
    const [items, total] = await Promise.all([
      prisma.review.findMany({ orderBy: { createdAt: 'desc' }, include: { author: { select: { name: true } }, business: { select: { name: true } } }, ...skipTake(q) }),
      prisma.review.count(),
    ]);
    return { items: items.map((r) => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.createdAt, author: r.author.name, business: r.business.name })), total, page: q.page, pageSize: q.pageSize };
  });
  app.delete('/admin/reviews/:id', async (req) => {
    const { id } = req.params as { id: string };
    const r = await prisma.review.findUnique({ where: { id } });
    if (!r) throw notFound();
    await prisma.$transaction(async (tx) => {
      await tx.review.delete({ where: { id } });
      const agg = await tx.review.aggregate({ where: { businessId: r.businessId }, _avg: { rating: true }, _count: true });
      await tx.business.update({ where: { id: r.businessId }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
    });
    await audit(req.me.id, 'review.delete', 'Review', id);
    return { ok: true };
  });

  /* ---- Broadcast notification, audit log, pre-registrations ---- */
  app.post('/admin/notifications', async (req, reply) => {
    const d = parse(z.object({ role: ROLE_ENUM.optional(), title: z.string().trim().min(2).max(80), body: z.string().trim().max(300).optional() }), req.body);
    const users = await prisma.user.findMany({ where: { status: 'ACTIVE', ...(d.role && { role: d.role }) }, select: { id: true }, take: 5000 });
    if (!users.length) throw badRequest('No recipients match');
    await prisma.notification.createMany({ data: users.map((u) => ({ userId: u.id, type: 'broadcast', title: d.title, body: d.body })) });
    await audit(req.me.id, 'notification.broadcast', 'Notification', undefined, { role: d.role ?? 'ALL', recipients: users.length });
    return reply.status(201).send({ recipients: users.length });
  });
  app.get('/admin/audit', async (req) => {
    const q = parse(pg, req.query);
    const [items, total] = await Promise.all([prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, ...skipTake(q) }), prisma.auditLog.count()]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });
  app.get('/admin/pre-registrations', async (req) => {
    const q = parse(pg, req.query);
    const [items, total] = await Promise.all([prisma.preRegistration.findMany({ orderBy: { createdAt: 'desc' }, ...skipTake(q) }), prisma.preRegistration.count()]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });
}
