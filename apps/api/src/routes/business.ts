import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { businessUpdateSchema, orderStatusSchema, productInputSchema, productUpdateSchema } from '@lits/shared';
import { prisma } from '../lib/db.js';
import { HttpError, conflict, forbidden, notFound } from '../lib/errors.js';
import { audit, notify } from '../lib/services.js';
import { num } from '../lib/util.js';
import { bizCard } from '../lib/serialize.js';
import { parse } from '../app.js';

const BIZ = ['TRADESPERSON', 'SUPPLIER', 'RETAILER'] as const;
const day = (d: Date) => d.toISOString().slice(0, 10);

export async function businessRoutes(app: FastifyInstance) {
  const biz = { preHandler: app.auth([...BIZ]) };
  const myBiz = async (userId: string) => {
    const b = await prisma.business.findUnique({ where: { ownerId: userId }, include: { categories: { select: { id: true, name: true, slug: true } } } });
    if (!b) throw notFound('Business profile not found');
    return b;
  };

  app.get('/business/me', biz, async (req) => {
    const b = await myBiz(req.me.id);
    return { ...bizCard(b), description: b.description, phone: b.phone, website: b.website, openDays: b.openDays, opensAt: b.opensAt, closesAt: b.closesAt, tradeCategory: b.tradeCategory, verification: b.verification, categoryIds: b.categories.map((c) => c.id) };
  });

  app.patch('/business/me', biz, async (req) => {
    const { categoryIds, ...data } = parse(businessUpdateSchema, req.body);
    const b = await myBiz(req.me.id);
    if (categoryIds && (await prisma.category.count({ where: { id: { in: categoryIds } } })) !== categoryIds.length) throw new HttpError(400, 'BAD_REQUEST', 'Unknown category');
    const u = await prisma.business.update({ where: { id: b.id }, data: { ...data, ...(categoryIds && { categories: { set: categoryIds.map((id) => ({ id })) } }) }, include: { categories: { select: { id: true, name: true, slug: true } } } });
    return { ...bizCard(u), verification: u.verification };
  });

  /* ---- Products (own) ---- */
  app.get('/business/products', biz, async (req) => {
    const q = parse(z.object({ q: z.string().trim().max(100).optional(), status: z.enum(['ACTIVE', 'PENDING', 'REJECTED', 'ARCHIVED']).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) }), req.query);
    const b = await myBiz(req.me.id);
    const where = { businessId: b.id, ...(q.status && { status: q.status }), ...(q.q && { OR: [{ name: { contains: q.q, mode: 'insensitive' as const } }, { sku: { contains: q.q, mode: 'insensitive' as const } }] }) };
    const [items, total] = await Promise.all([
      prisma.product.findMany({ where, include: { category: true }, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.product.count({ where }),
    ]);
    return { items: items.map((p) => ({ ...p, price: num(p.price), category: p.category.name })), total, page: q.page, pageSize: q.pageSize };
  });

  app.post('/business/products', biz, async (req, reply) => {
    const input = parse(productInputSchema, req.body);
    const b = await myBiz(req.me.id);
    if (b.type === 'TRADESPERSON') throw forbidden('Tradespeople list services, not stock products');
    if (!(await prisma.category.findUnique({ where: { id: input.categoryId } }))) throw new HttpError(400, 'BAD_REQUEST', 'Unknown category');
    if (await prisma.product.findUnique({ where: { businessId_sku: { businessId: b.id, sku: input.sku } } })) throw conflict('You already have a product with this SKU', 'SKU_TAKEN');
    const p = await prisma.product.create({ data: { ...input, businessId: b.id, status: b.verification === 'VERIFIED' ? 'ACTIVE' : 'PENDING' } });
    await audit(req.me.id, 'product.create', 'Product', p.id);
    return reply.status(201).send({ id: p.id, status: p.status });
  });

  app.patch('/business/products/:id', biz, async (req) => {
    const { id } = req.params as { id: string };
    const input = parse(productUpdateSchema, req.body);
    const b = await myBiz(req.me.id);
    const existing = await prisma.product.findFirst({ where: { id, businessId: b.id } }); // ownership check
    if (!existing) throw notFound('Product not found');
    const { status, ...rest } = input;
    let nextStatus = existing.status;
    // Owners cannot self-approve: ACTIVE only when un-archiving on a verified business, or an already-approved product.
    if (status === 'ARCHIVED') nextStatus = 'ARCHIVED';
    else if (status === 'ACTIVE' && existing.status === 'ARCHIVED') nextStatus = b.verification === 'VERIFIED' ? 'ACTIVE' : 'PENDING';
    if (rest.sku && rest.sku !== existing.sku && (await prisma.product.findUnique({ where: { businessId_sku: { businessId: b.id, sku: rest.sku } } }))) throw conflict('SKU already used', 'SKU_TAKEN');
    const p = await prisma.product.update({ where: { id }, data: { ...rest, status: nextStatus } });
    return { id: p.id, status: p.status };
  });

  app.delete('/business/products/:id', biz, async (req) => {
    const { id } = req.params as { id: string };
    const b = await myBiz(req.me.id);
    const r = await prisma.product.deleteMany({ where: { id, businessId: b.id } });
    if (!r.count) throw notFound('Product not found');
    return { ok: true };
  });

  /* ---- Orders ---- */
  const orderInc = { buyer: { select: { id: true, name: true } }, business: { select: { id: true, name: true } }, enquiry: { select: { id: true, subject: true } } } as const;
  const orderOut = (o: any) => ({ id: o.id, total: num(o.total), status: o.status, createdAt: o.createdAt, buyer: o.buyer, business: o.business, enquiry: o.enquiry });

  app.get('/orders', { preHandler: app.auth() }, async (req) => {
    const q = parse(z.object({ as: z.enum(['buyer', 'business']).default('buyer'), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) }), req.query);
    if (q.as === 'business' && !req.me.businessId) throw forbidden();
    const where = q.as === 'business' ? { businessId: req.me.businessId! } : { buyerId: req.me.id };
    const [items, total] = await Promise.all([
      prisma.order.findMany({ where, include: orderInc, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.order.count({ where }),
    ]);
    return { items: items.map(orderOut), total, page: q.page, pageSize: q.pageSize };
  });

  app.patch('/orders/:id/status', biz, async (req) => {
    const { id } = req.params as { id: string };
    const { status } = parse(orderStatusSchema, req.body);
    const b = await myBiz(req.me.id);
    const o = await prisma.order.findFirst({ where: { id, businessId: b.id } });
    if (!o) throw notFound('Order not found');
    if (o.status === 'CANCELLED' || o.status === 'DELIVERED') throw new HttpError(409, 'ORDER_FINAL', 'This order can no longer change');
    await prisma.order.update({ where: { id }, data: { status } });
    await notify(o.buyerId, 'order.status', 'Order update', `Your order is now ${status.toLowerCase()}`, { orderId: id });
    return { ok: true, status };
  });

  /* ---- Analytics (real aggregates) ---- */
  app.get('/business/analytics', biz, async (req) => {
    const { days } = parse(z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d)).default(30) }), req.query);
    const b = await myBiz(req.me.id);
    const now = Date.now(), from = new Date(now - days * 864e5), prev = new Date(now - 2 * days * 864e5);
    const pct = (cur: number, p: number) => (p === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - p) / p) * 100));
    const [enq, enqP, quotes, quotesP, orders, ordersP, revenueAgg, revenueP, statusGroups, orderGroups, trendRows, topItems, quoteRows, orderRows] = await Promise.all([
      prisma.enquiry.count({ where: { businessId: b.id, createdAt: { gte: from } } }),
      prisma.enquiry.count({ where: { businessId: b.id, createdAt: { gte: prev, lt: from } } }),
      prisma.quotation.count({ where: { enquiry: { businessId: b.id }, createdAt: { gte: from } } }),
      prisma.quotation.count({ where: { enquiry: { businessId: b.id }, createdAt: { gte: prev, lt: from } } }),
      prisma.order.count({ where: { businessId: b.id, createdAt: { gte: from } } }),
      prisma.order.count({ where: { businessId: b.id, createdAt: { gte: prev, lt: from } } }),
      prisma.order.aggregate({ where: { businessId: b.id, createdAt: { gte: from }, status: { not: 'CANCELLED' } }, _sum: { total: true } }),
      prisma.order.aggregate({ where: { businessId: b.id, createdAt: { gte: prev, lt: from }, status: { not: 'CANCELLED' } }, _sum: { total: true } }),
      prisma.enquiry.groupBy({ by: ['status'], where: { businessId: b.id, createdAt: { gte: from } }, _count: true }),
      prisma.order.groupBy({ by: ['status'], where: { businessId: b.id, createdAt: { gte: from } }, _count: true }),
      prisma.enquiry.findMany({ where: { businessId: b.id, createdAt: { gte: from } }, select: { createdAt: true, customer: { select: { city: true } } } }),
      prisma.enquiryItem.groupBy({ by: ['productId'], where: { enquiry: { businessId: b.id, createdAt: { gte: from } } }, _count: true, orderBy: { _count: { productId: 'desc' } }, take: 5 }),
      prisma.quotation.findMany({ where: { enquiry: { businessId: b.id }, createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.order.findMany({ where: { businessId: b.id, createdAt: { gte: from }, status: { not: 'CANCELLED' } }, select: { createdAt: true, total: true } }),
    ]);
    // Daily series: enquiries, quotations sent and revenue (non-cancelled orders).
    const series = () => { const m = new Map<string, number>(); for (let i = days - 1; i >= 0; i--) m.set(day(new Date(now - i * 864e5)), 0); return m; };
    const add = (m: Map<string, number>, d: Date, v = 1) => { const k = day(d); if (m.has(k)) m.set(k, m.get(k)! + v); };
    const trendMap = series(), quoteMap = series(), revMap = series();
    for (const r of trendRows) add(trendMap, r.createdAt);
    for (const r of quoteRows) add(quoteMap, r.createdAt);
    for (const r of orderRows) add(revMap, r.createdAt, num(r.total));
    // Where enquiries come from (the buyer's city on their profile).
    const cityCount = new Map<string, number>();
    for (const r of trendRows) { const c = r.customer.city?.trim() || 'Unknown'; cityCount.set(c, (cityCount.get(c) ?? 0) + 1); }
    const cities = [...cityCount].sort((a, z) => z[1] - a[1]);
    const topLocations = [...cities.slice(0, 4).map(([city, count]) => ({ city, count })), ...(cities.length > 4 ? [{ city: 'Others', count: cities.slice(4).reduce((t, c) => t + c[1], 0) }] : [])];
    const products = await prisma.product.findMany({ where: { id: { in: topItems.map((t) => t.productId) } }, select: { id: true, name: true, imageUrls: true } });
    const rev = num(revenueAgg._sum.total), revP = num(revenueP._sum.total);
    return {
      days,
      totals: { enquiries: enq, quotesSent: quotes, orders, revenue: rev },
      change: { enquiries: pct(enq, enqP), quotesSent: pct(quotes, quotesP), orders: pct(orders, ordersP), revenue: pct(rev, revP) },
      conversionRate: enq ? Math.round((orders / enq) * 1000) / 10 : 0,
      // change in percentage points against the previous period
      conversionChange: Math.round(((enq ? orders / enq : 0) - (enqP ? ordersP / enqP : 0)) * 1000) / 10,
      enquiryStatus: statusGroups.map((g) => ({ status: g.status, count: g._count })),
      orderStatus: orderGroups.map((g) => ({ status: g.status, count: g._count })),
      trend: [...trendMap].map(([date, count]) => ({ date, count, quotes: quoteMap.get(date) ?? 0 })),
      revenueTrend: [...revMap].map(([date, value]) => ({ date, value: Math.round(value * 100) / 100 })),
      topLocations,
      topProducts: topItems.map((t) => ({ productId: t.productId, name: products.find((p) => p.id === t.productId)?.name ?? '—', imageUrl: products.find((p) => p.id === t.productId)?.imageUrls[0] ?? null, enquiries: t._count })),
    };
  });
}
