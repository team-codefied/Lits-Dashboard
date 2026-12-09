import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { preRegisterSchema } from '@lits/shared';
import { prisma } from '../lib/db.js';
import { notFound } from '../lib/errors.js';
import { bizCard, originFrom, productCard, productDetail } from '../lib/serialize.js';
import { parse } from '../app.js';
import type { Prisma } from '../generated/prisma/client.js';

const pageQ = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  lat: z.string().optional(), lng: z.string().optional(),
  sort: z.string().max(20).optional(),
  category: z.string().max(60).optional(),
});
const bizInclude = { categories: { select: { id: true, name: true, slug: true } } } as const;

export async function publicRoutes(app: FastifyInstance) {
  app.get('/categories', async () => ({
    items: await prisma.category.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, slug: true, icon: true } }),
  }));

  /* ---- Businesses (suppliers / retailers / tradespeople) ---- */
  app.get('/businesses', async (req) => {
    const q = parse(pageQ.extend({ type: z.enum(['TRADESPERSON', 'SUPPLIER', 'RETAILER']).optional(), openNow: z.enum(['true', 'false']).optional(), minRating: z.coerce.number().min(0).max(5).optional() }), req.query);
    const origin = originFrom(q);
    const where: Prisma.BusinessWhereInput = { suspended: false, owner: { status: 'ACTIVE' } };
    if (q.type) where.type = q.type;
    if (q.minRating) where.ratingAvg = { gte: q.minRating };
    if (q.category) where.categories = { some: { OR: [{ slug: q.category }, { id: q.category }] } };
    if (q.q) where.OR = [
      { name: { contains: q.q, mode: 'insensitive' } }, { city: { contains: q.q, mode: 'insensitive' } }, { tagline: { contains: q.q, mode: 'insensitive' } },
      { services: { has: q.q } }, { categories: { some: { name: { contains: q.q, mode: 'insensitive' } } } },
      { products: { some: { status: 'ACTIVE', name: { contains: q.q, mode: 'insensitive' } } } },
    ];
    const all = await prisma.business.findMany({ where, include: bizInclude, take: 500, orderBy: q.sort === 'rating' ? { ratingAvg: 'desc' } : { name: 'asc' } });
    let cards = all.map((b) => bizCard(b, origin));
    if (q.openNow === 'true') cards = cards.filter((c) => c.open.open);
    if (origin && q.sort !== 'rating' && q.sort !== 'name') cards.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
    const total = cards.length;
    return { items: cards.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total, page: q.page, pageSize: q.pageSize };
  });

  app.get('/businesses/:id', async (req) => {
    const { id } = req.params as { id: string };
    const origin = originFrom(req.query as { lat?: string; lng?: string });
    const b = await prisma.business.findFirst({
      where: { suspended: false, OR: [{ id }, { slug: id }] },
      include: { ...bizInclude, products: { where: { status: 'ACTIVE' }, include: { business: { include: bizInclude }, category: true }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 12 } },
    });
    if (!b) throw notFound('Business not found');
    return { ...bizCard(b, origin), description: b.description, phone: b.phone, website: b.website, openDays: b.openDays, opensAt: b.opensAt, closesAt: b.closesAt, addressLine: b.addressLine, postcode: b.postcode, products: b.products.map((p) => productCard(p, origin)) };
  });

  app.get('/businesses/:id/reviews', async (req) => {
    const { id } = req.params as { id: string };
    const { page, pageSize } = parse(pageQ, req.query);
    const where = { businessId: id };
    const [items, total] = await Promise.all([
      prisma.review.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { author: { select: { name: true, avatarUrl: true } } } }),
      prisma.review.count({ where }),
    ]);
    return { items: items.map((r) => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.createdAt, author: r.author.name })), total, page, pageSize };
  });

  /* ---- Products ---- */
  app.get('/products', async (req) => {
    const q = parse(pageQ.extend({ brand: z.string().max(60).optional(), minPrice: z.coerce.number().min(0).optional(), maxPrice: z.coerce.number().min(0).optional(), inStock: z.enum(['true', 'false']).optional(), businessId: z.string().max(40).optional(), featured: z.enum(['true']).optional() }), req.query);
    const origin = originFrom(q);
    const where: Prisma.ProductWhereInput = { status: 'ACTIVE', business: { suspended: false, owner: { status: 'ACTIVE' } } };
    if (q.category) where.category = { OR: [{ slug: q.category }, { id: q.category }] };
    if (q.brand) where.brand = { equals: q.brand, mode: 'insensitive' };
    if (q.businessId) where.businessId = q.businessId;
    if (q.featured) where.featured = true;
    if (q.inStock === 'true') where.stock = { gt: 0 };
    if (q.minPrice != null || q.maxPrice != null) where.price = { ...(q.minPrice != null && { gte: q.minPrice }), ...(q.maxPrice != null && { lte: q.maxPrice }) };
    if (q.q) where.OR = [
      { name: { contains: q.q, mode: 'insensitive' } }, { subtitle: { contains: q.q, mode: 'insensitive' } }, { brand: { contains: q.q, mode: 'insensitive' } },
      { sku: { contains: q.q, mode: 'insensitive' } }, { business: { name: { contains: q.q, mode: 'insensitive' } } },
    ];
    const include = { business: { include: bizInclude }, category: true };
    if (q.sort === 'nearest' && origin) {
      const all = await prisma.product.findMany({ where, include, take: 500 });
      const cards = all.map((p) => productCard(p, origin)).sort((a, b) => (a.business.distanceKm ?? 1e9) - (b.business.distanceKm ?? 1e9));
      return { items: cards.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total: cards.length, page: q.page, pageSize: q.pageSize };
    }
    const orderBy: Prisma.ProductOrderByWithRelationInput = q.sort === 'price_asc' ? { price: 'asc' } : q.sort === 'price_desc' ? { price: 'desc' } : { createdAt: 'desc' };
    const [items, total] = await Promise.all([
      prisma.product.findMany({ where, include, orderBy, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.product.count({ where }),
    ]);
    return { items: items.map((p) => productCard(p, origin)), total, page: q.page, pageSize: q.pageSize };
  });

  app.get('/products/brands', async () => {
    const rows = await prisma.product.findMany({ where: { status: 'ACTIVE', brand: { not: null } }, distinct: ['brand'], select: { brand: true }, orderBy: { brand: 'asc' } });
    return { items: rows.map((r) => r.brand!) };
  });

  app.get('/products/:id', async (req) => {
    const { id } = req.params as { id: string };
    const origin = originFrom(req.query as { lat?: string; lng?: string });
    const p = await prisma.product.findFirst({ where: { id, status: 'ACTIVE', business: { suspended: false } }, include: { business: { include: bizInclude }, category: true } });
    if (!p) throw notFound('Product not found');
    const related = await prisma.product.findMany({ where: { status: 'ACTIVE', categoryId: p.categoryId, id: { not: p.id } }, include: { business: { include: bizInclude }, category: true }, take: 6 });
    return { ...productDetail(p, origin), related: related.map((r) => productCard(r, origin)) };
  });

  /* ---- Website pre-registration (landing pages) ---- */
  app.post('/pre-register', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { email, audience } = parse(preRegisterSchema, req.body);
    await prisma.preRegistration.upsert({ where: { email }, update: {}, create: { email, audience } });
    return reply.status(201).send({ ok: true });
  });
}
