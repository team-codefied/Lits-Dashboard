import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { preRegisterSchema } from '@lits/shared';
import { Business, Category, Op, PreRegistration, Product, Review, User, contains, esc, lit, pageOpts, plain, withCategories } from '../lib/db.js';
import { notFound } from '../lib/errors.js';
import { bizCard, originFrom, productCard, productDetail } from '../lib/serialize.js';
import { parse } from '../app.js';

const pageQ = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  lat: z.string().optional(), lng: z.string().optional(),
  sort: z.string().max(20).optional(),
  category: z.string().max(60).optional(),
});
/** Escaped ILIKE pattern for use inside raw SQL fragments. */
const likePat = (s: string) => esc(`%${s.replace(/[\\%_]/g, '\\$&')}%`);
/** Product -> business (must be live: not suspended, owner active) and category. */
const liveProduct = () => [
  { model: Business, as: 'business', required: true, where: { suspended: false }, include: [{ model: User, as: 'owner', attributes: [], required: true, where: { status: 'ACTIVE' } }] },
  { model: Category, as: 'category' },
];
const anyProduct = () => [{ model: Business, as: 'business' }, { model: Category, as: 'category' }];

export async function publicRoutes(app: FastifyInstance) {
  app.get('/categories', async () => ({
    items: await Category.findAll({ order: [['sortOrder', 'ASC']], attributes: ['id', 'name', 'slug', 'icon'] }),
  }));

  /* ---- Businesses (suppliers / retailers / tradespeople) ---- */
  app.get('/businesses', async (req) => {
    const q = parse(pageQ.extend({ type: z.enum(['TRADESPERSON', 'SUPPLIER', 'RETAILER']).optional(), openNow: z.enum(['true', 'false']).optional(), minRating: z.coerce.number().min(0).max(5).optional() }), req.query);
    const origin = originFrom(q);
    const where: any = { suspended: false };
    const and: any[] = [];
    if (q.type) where.type = q.type;
    if (q.minRating) where.ratingAvg = { [Op.gte]: q.minRating };
    if (q.category) and.push(lit(`"Business"."id" IN (SELECT bc."A" FROM "_BusinessToCategory" bc JOIN "Category" c ON c.id = bc."B" WHERE c.slug = ${esc(q.category)} OR c.id = ${esc(q.category)})`));
    if (q.q) and.push({ [Op.or]: [
      { name: contains(q.q) }, { city: contains(q.q) }, { tagline: contains(q.q) },
      lit(`${esc(q.q)} = ANY("Business"."services")`),
      lit(`"Business"."id" IN (SELECT bc."A" FROM "_BusinessToCategory" bc JOIN "Category" c ON c.id = bc."B" WHERE c.name ILIKE ${likePat(q.q)})`),
      lit(`"Business"."id" IN (SELECT "businessId" FROM "Product" WHERE status = 'ACTIVE' AND name ILIKE ${likePat(q.q)})`),
    ] });
    if (and.length) where[Op.and] = and;
    const rows = await Business.findAll({ where, include: [{ model: User, as: 'owner', attributes: [], required: true, where: { status: 'ACTIVE' } }], limit: 500, order: q.sort === 'rating' ? [['ratingAvg', 'DESC']] : [['name', 'ASC']] });
    const all = await withCategories(plain(rows));
    let cards = all.map((b: any) => bizCard(b, origin));
    if (q.openNow === 'true') cards = cards.filter((c) => c.open.open);
    if (origin && q.sort !== 'rating' && q.sort !== 'name') cards.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
    const total = cards.length;
    return { items: cards.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total, page: q.page, pageSize: q.pageSize };
  });

  app.get('/businesses/:id', async (req) => {
    const { id } = req.params as { id: string };
    const origin = originFrom(req.query as { lat?: string; lng?: string });
    const row = await Business.findOne({ where: { suspended: false, [Op.or]: [{ id }, { slug: id }] } });
    if (!row) throw notFound('Business not found');
    const [b] = await withCategories([plain<any>(row)]);
    const products = plain<any[]>(await Product.findAll({ where: { businessId: b!.id, status: 'ACTIVE' }, include: anyProduct(), order: [['featured', 'DESC'], ['createdAt', 'DESC']], limit: 12 }));
    return { ...bizCard(b as any, origin), description: b!.description, phone: b!.phone, website: b!.website, openDays: b!.openDays, opensAt: b!.opensAt, closesAt: b!.closesAt, addressLine: b!.addressLine, postcode: b!.postcode, products: products.map((p) => productCard(p, origin)) };
  });

  app.get('/businesses/:id/reviews', async (req) => {
    const { id } = req.params as { id: string };
    const { page, pageSize } = parse(pageQ, req.query);
    const where = { businessId: id };
    const [items, total] = await Promise.all([
      Review.findAll({ where, order: [['createdAt', 'DESC']], ...pageOpts(page, pageSize), include: [{ model: User, as: 'author', attributes: ['name', 'avatarUrl'] }] }),
      Review.count({ where }),
    ]);
    return { items: plain<any[]>(items).map((r) => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.createdAt, author: r.author.name })), total, page, pageSize };
  });

  /* ---- Products ---- */
  app.get('/products', async (req) => {
    const q = parse(pageQ.extend({ brand: z.string().max(60).optional(), minPrice: z.coerce.number().min(0).optional(), maxPrice: z.coerce.number().min(0).optional(), inStock: z.enum(['true', 'false']).optional(), businessId: z.string().max(40).optional(), featured: z.enum(['true']).optional() }), req.query);
    const origin = originFrom(q);
    const where: any = { status: 'ACTIVE' };
    const and: any[] = [];
    if (q.category) and.push(lit(`"Product"."categoryId" IN (SELECT id FROM "Category" WHERE slug = ${esc(q.category)} OR id = ${esc(q.category)})`));
    if (q.brand) where.brand = { [Op.iLike]: q.brand.replace(/[\\%_]/g, '\\$&') };
    if (q.businessId) where.businessId = q.businessId;
    if (q.featured) where.featured = true;
    if (q.inStock === 'true') where.stock = { [Op.gt]: 0 };
    if (q.minPrice != null || q.maxPrice != null) where.price = { ...(q.minPrice != null && { [Op.gte]: q.minPrice }), ...(q.maxPrice != null && { [Op.lte]: q.maxPrice }) };
    if (q.q) and.push({ [Op.or]: [{ name: contains(q.q) }, { subtitle: contains(q.q) }, { brand: contains(q.q) }, { sku: contains(q.q) }, { '$business.name$': contains(q.q) }] });
    if (and.length) where[Op.and] = and;
    if (q.sort === 'nearest' && origin) {
      const all = plain<any[]>(await Product.findAll({ where, include: liveProduct(), limit: 500 }));
      const cards = all.map((p) => productCard(p, origin)).sort((a, b) => (a.business.distanceKm ?? 1e9) - (b.business.distanceKm ?? 1e9));
      return { items: cards.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), total: cards.length, page: q.page, pageSize: q.pageSize };
    }
    const order: any = q.sort === 'price_asc' ? [['price', 'ASC']] : q.sort === 'price_desc' ? [['price', 'DESC']] : [['createdAt', 'DESC']];
    const [items, total] = await Promise.all([
      Product.findAll({ where, include: liveProduct(), order, ...pageOpts(q.page, q.pageSize) }),
      Product.count({ where, include: liveProduct() }),
    ]);
    return { items: plain<any[]>(items).map((p) => productCard(p, origin)), total, page: q.page, pageSize: q.pageSize };
  });

  app.get('/products/brands', async () => {
    const rows = (await Product.findAll({ attributes: [[Product.sequelize!.fn('DISTINCT', Product.sequelize!.col('brand')), 'brand']], where: { status: 'ACTIVE', brand: { [Op.ne]: null } }, order: [['brand', 'ASC']], raw: true })) as { brand: string }[];
    return { items: rows.map((r) => r.brand) };
  });

  app.get('/products/:id', async (req) => {
    const { id } = req.params as { id: string };
    const origin = originFrom(req.query as { lat?: string; lng?: string });
    const row = await Product.findOne({ where: { id, status: 'ACTIVE' }, include: [{ model: Business, as: 'business', required: true, where: { suspended: false } }, { model: Category, as: 'category' }] });
    if (!row) throw notFound('Product not found');
    const p = plain<any>(row);
    const related = plain<any[]>(await Product.findAll({ where: { status: 'ACTIVE', categoryId: p.categoryId, id: { [Op.ne]: p.id } }, include: anyProduct(), limit: 6 }));
    return { ...productDetail(p, origin), related: related.map((r) => productCard(r, origin)) };
  });

  /* ---- Website pre-registration (landing pages) ---- */
  app.post('/pre-register', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { email, audience } = parse(preRegisterSchema, req.body);
    await PreRegistration.findOrCreate({ where: { email }, defaults: { audience } }).catch(() => undefined); // a concurrent duplicate is fine
    return reply.status(201).send({ ok: true });
  });
}
