import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { adminProductDecisionSchema, adminUserUpdateSchema, adminVerificationDecisionSchema, categorySchema, USER_STATUSES } from '@lits/shared';
import { AuditLog, Business, Category, Enquiry, EnquiryMessage, MediaAsset, Notification, Op, Order, PreRegistration, Product, Quotation, RefreshToken, Review, User, Verification, VerificationDocument, contains, countBy, lit, pageOpts, plain, recalcRating, sumOf, tx } from '../lib/db.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit, notify } from '../lib/services.js';
import { num, slugify } from '../lib/util.js';
import { parse } from '../app.js';

const pg = z.object({ q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(10) });
const ROLE_ENUM = z.enum(['CUSTOMER', 'TRADESPERSON', 'SUPPLIER', 'RETAILER', 'ADMIN']);
const day = (d: Date) => d.toISOString().slice(0, 10);

export async function adminRoutes(app: FastifyInstance) {
  // Every route in this plugin is admin-only (checked against the DB role, not the token).
  app.addHook('preHandler', app.auth(['ADMIN']));
  const skipTake = (q: { page: number; pageSize: number }) => pageOpts(q.page, q.pageSize);

  app.get('/admin/stats', async (req) => {
    const { days } = parse(z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d)).default(30) }), req.query);
    const from = new Date(Date.now() - days * 864e5), prev = new Date(Date.now() - 2 * days * 864e5);
    const pct = (c: number, p: number) => (p === 0 ? (c > 0 ? 100 : 0) : Math.round(((c - p) / p) * 100));
    const inWindow = { [Op.gte]: from }, inPrev = { [Op.gte]: prev, [Op.lt]: from };
    const roleGroups = await countBy(User, 'role');
    const roleNew = await countBy(User, 'role', { createdAt: inWindow });
    const rolePrev = await countBy(User, 'role', { createdAt: inPrev });
    const get = (g: { key: string; count: number }[], r: string) => g.find((x) => x.key === r)?.count ?? 0;
    const [totalUsers, newUsers, prevUsers, listings, enquiries, rev, revPrev, recentUsers, pendingVerif, pendingProducts, signups, recentActivity, openEnq, orders] = await Promise.all([
      User.count(), User.count({ where: { createdAt: inWindow } }), User.count({ where: { createdAt: inPrev } }),
      Product.count(), Enquiry.count(),
      sumOf(Order, 'total', { createdAt: inWindow, status: { [Op.ne]: 'CANCELLED' } }),
      sumOf(Order, 'total', { createdAt: inPrev, status: { [Op.ne]: 'CANCELLED' } }),
      User.findAll({ order: [['createdAt', 'DESC']], limit: 5, include: [{ model: Business, as: 'business', attributes: ['name', 'city'] }] }).then((r) => plain<any[]>(r)),
      Verification.count({ where: { status: { [Op.in]: ['PENDING', 'UNDER_REVIEW'] } } }),
      Product.count({ where: { status: 'PENDING' } }),
      User.findAll({ where: { createdAt: inWindow }, attributes: ['createdAt'] }).then((r) => plain<any[]>(r)),
      AuditLog.findAll({ order: [['createdAt', 'DESC']], limit: 6 }).then((r) => plain<any[]>(r)),
      Enquiry.count({ where: { status: 'NEW' } }),
      Order.count(),
    ]);
    const trend = new Map<string, number>();
    for (let i = days - 1; i >= 0; i--) trend.set(day(new Date(Date.now() - i * 864e5)), 0);
    for (const s of signups) { const k = day(s.createdAt); if (trend.has(k)) trend.set(k, trend.get(k)! + 1); }
    return {
      days,
      users: { total: totalUsers, change: pct(newUsers, prevUsers) },
      byRole: Object.fromEntries(['TRADESPERSON', 'SUPPLIER', 'RETAILER', 'CUSTOMER'].map((r) => [r, { count: get(roleGroups, r), change: pct(get(roleNew, r), get(rolePrev, r)) }])),
      listings, enquiries, orders, revenue: { total: rev, change: pct(rev, revPrev) },
      signupTrend: [...trend].map(([date, count]) => ({ date, count })),
      recentUsers: recentUsers.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, createdAt: u.createdAt, company: u.business?.name ?? null, city: u.business?.city ?? u.city })),
      pending: { verifications: pendingVerif, products: pendingProducts, newEnquiries: openEnq },
      recentActivity: recentActivity.map((a) => ({ id: a.id, action: a.action, entity: a.entity, createdAt: a.createdAt })),
    };
  });

  /* ---- Users ---- */
  app.get('/admin/users', async (req) => {
    const q = parse(pg.extend({ role: ROLE_ENUM.optional(), status: z.enum(USER_STATUSES).optional() }), req.query);
    const where: any = { ...(q.role && { role: q.role }), ...(q.status && { status: q.status }), ...(q.q && { [Op.or]: [{ name: contains(q.q) }, { email: contains(q.q) }, { '$business.name$': contains(q.q) }] }) };
    const [items, total] = await Promise.all([
      User.findAll({ where, order: [['createdAt', 'DESC']], include: [{ model: Business, as: 'business', attributes: ['id', 'name', 'city', 'verification'] }], ...skipTake(q) }),
      User.count({ where, include: [{ model: Business, as: 'business', attributes: [] }] }),
    ]);
    return { items: plain<any[]>(items).map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, status: u.status, emailVerified: !!u.emailVerifiedAt, createdAt: u.createdAt, business: u.business })), total, page: q.page, pageSize: q.pageSize };
  });

  app.patch('/admin/users/:id', async (req) => {
    const { id } = req.params as { id: string };
    const { status } = parse(adminUserUpdateSchema, req.body);
    if (id === req.me.id) throw forbidden('You cannot change your own account status');
    const u: any = await User.findByPk(id);
    if (!u) throw notFound('User not found');
    if (u.role === 'ADMIN') throw forbidden('Admin accounts cannot be modified here');
    await User.update({ status }, { where: { id } });
    if (status !== 'ACTIVE') await RefreshToken.update({ revokedAt: new Date() }, { where: { userId: id, revokedAt: null } });
    await audit(req.me.id, `user.status.${status.toLowerCase()}`, 'User', id, { from: u.status });
    return { ok: true, status };
  });

  // Permanently delete an account and everything it owns (business, products, enquiries, messages, orders, files).
  app.delete('/admin/users/:id', async (req) => {
    const { id } = req.params as { id: string };
    if (id === req.me.id) throw forbidden('You cannot delete your own account');
    const u: any = await User.findByPk(id, { include: [{ model: Business, as: 'business', attributes: ['id'] }] });
    if (!u) throw notFound('User not found');
    if (u.role === 'ADMIN') throw forbidden('Admin accounts cannot be deleted here');
    await tx(async (t) => {
      // Orders and messages reference users without cascading deletes, so clear them first.
      await Order.destroy({ where: { [Op.or]: [{ buyerId: id }, ...(u.business ? [{ businessId: u.business.id }] : [])] }, transaction: t });
      await EnquiryMessage.destroy({ where: { senderId: id }, transaction: t });
      await User.destroy({ where: { id }, transaction: t }); // the database cascades the rest (business, products, enquiries, files...)
    });
    await audit(req.me.id, 'user.delete', 'User', id, { email: u.email, role: u.role });
    return { ok: true };
  });

  /* ---- Verification ---- */
  app.get('/admin/verifications', async (req) => {
    const q = parse(pg.extend({ status: z.enum(['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION']).optional() }), req.query);
    const where: any = { ...(q.status && { status: q.status }), ...(q.q && { [Op.or]: [{ '$user.name$': contains(q.q) }, { '$user.email$': contains(q.q) }] }) };
    const userInc = () => [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'phone', 'role'], include: [{ model: Business, as: 'business', attributes: ['name', 'tradeCategory', 'city'] }] }];
    const [found, total, groups] = await Promise.all([
      Verification.findAll({ where, order: [['submittedAt', 'DESC']], include: userInc(), ...skipTake(q) }),
      Verification.count({ where, include: [{ model: User, as: 'user', attributes: [] }] }),
      countBy(Verification, 'status'),
    ]);
    const rows = plain<any[]>(found);
    const docs = rows.length ? plain<any[]>(await VerificationDocument.findAll({ where: { verificationId: { [Op.in]: rows.map((r) => r.id) } }, include: [{ model: MediaAsset, as: 'asset', attributes: ['id', 'mime', 'filename'] }] })) : [];
    for (const r of rows) r.documents = docs.filter((d) => d.verificationId === r.id);
    const counts: Record<string, number> = { ALL: 0 };
    for (const g of groups) { counts[g.key] = g.count; counts.ALL += g.count; }
    return { items: rows.map((v) => ({ id: v.id, type: v.type, status: v.status, submittedAt: v.submittedAt, reviewNote: v.reviewNote, user: v.user, documents: v.documents.map((d: any) => ({ id: d.id, label: d.label, assetId: d.assetId, mime: d.asset.mime, filename: d.asset.filename })) })), total, page: q.page, pageSize: q.pageSize, counts };
  });

  app.post('/admin/verifications/:id/decision', async (req) => {
    const { id } = req.params as { id: string };
    const { decision, note } = parse(adminVerificationDecisionSchema, req.body);
    const v: any = await Verification.findByPk(id);
    if (!v) throw notFound('Verification not found');
    await tx(async (t) => {
      await Verification.update({ status: decision, reviewNote: note ?? null, reviewedAt: new Date() }, { where: { id }, transaction: t });
      await Business.update({ verification: decision }, { where: { ownerId: v.userId }, transaction: t });
    });
    const msg = { VERIFIED: 'Your business is now verified.', REJECTED: 'Your verification was rejected.', RESUBMISSION: 'Please resubmit your verification documents.' }[decision];
    await notify(v.userId, 'verification', 'Verification update', note ? `${msg} ${note}` : msg, { verificationId: id, decision });
    await audit(req.me.id, `verification.${decision.toLowerCase()}`, 'Verification', id);
    return { ok: true, status: decision };
  });

  /* ---- Businesses ---- */
  app.get('/admin/businesses', async (req) => {
    const q = parse(pg.extend({ type: z.enum(['TRADESPERSON', 'SUPPLIER', 'RETAILER']).optional() }), req.query);
    const where: any = { ...(q.type && { type: q.type }), ...(q.q && { [Op.or]: [{ name: contains(q.q) }, { city: contains(q.q) }] }) };
    const [items, total] = await Promise.all([
      Business.findAll({ where, order: [['createdAt', 'DESC']], include: [{ model: User, as: 'owner', attributes: ['name', 'email'] }], attributes: { include: [[lit('(SELECT COUNT(*) FROM "Product" p WHERE p."businessId" = "Business"."id")'), 'productCount'], [lit('(SELECT COUNT(*) FROM "Enquiry" e WHERE e."businessId" = "Business"."id")'), 'enquiryCount']] }, ...skipTake(q) }),
      Business.count({ where }),
    ]);
    return { items: plain<any[]>(items).map((b) => ({ id: b.id, name: b.name, type: b.type, city: b.city, verification: b.verification, suspended: b.suspended, owner: b.owner, products: Number(b.productCount), enquiries: Number(b.enquiryCount), rating: b.ratingAvg, createdAt: b.createdAt })), total, page: q.page, pageSize: q.pageSize };
  });
  app.patch('/admin/businesses/:id', async (req) => {
    const { id } = req.params as { id: string };
    const { suspended } = parse(z.object({ suspended: z.boolean() }), req.body);
    const b = await Business.findByPk(id);
    if (!b) throw notFound();
    await Business.update({ suspended }, { where: { id } });
    await audit(req.me.id, suspended ? 'business.suspend' : 'business.restore', 'Business', id);
    return { ok: true, suspended };
  });

  /* ---- Listings / products ---- */
  app.get('/admin/products', async (req) => {
    const q = parse(pg.extend({ status: z.enum(['ACTIVE', 'PENDING', 'REJECTED', 'ARCHIVED']).optional(), categoryId: z.string().optional(), sellerType: z.enum(['SUPPLIER', 'RETAILER', 'TRADESPERSON']).optional(), outOfStock: z.enum(['true']).optional() }), req.query);
    const where: any = { ...(q.status && { status: q.status }), ...(q.categoryId && { categoryId: q.categoryId }), ...(q.outOfStock && { stock: 0 }), ...(q.q && { [Op.or]: [{ name: contains(q.q) }, { sku: contains(q.q) }, { brand: contains(q.q) }] }) };
    const biz = () => [{ model: Business, as: 'business', attributes: ['id', 'name', 'type'], ...(q.sellerType && { required: true, where: { type: q.sellerType } }) }];
    const [items, total, groups, outOfStock, categories] = await Promise.all([
      Product.findAll({ where, order: [['createdAt', 'DESC']], include: [{ model: Category, as: 'category' }, ...biz()], ...skipTake(q) }),
      Product.count({ where, include: biz().map((b) => ({ ...b, attributes: [] })) }), countBy(Product, 'status'), Product.count({ where: { stock: 0 } }), Category.count(),
    ]);
    const counts: Record<string, number> = { ALL: 0, ACTIVE: 0, PENDING: 0, REJECTED: 0, ARCHIVED: 0 };
    for (const g of groups) { counts[g.key] = g.count; counts.ALL += g.count; }
    return { items: plain<any[]>(items).map((p) => ({ id: p.id, name: p.name, sku: p.sku, brand: p.brand, price: num(p.price), stock: p.stock, status: p.status, imageUrl: p.imageUrls[0] ?? null, category: p.category.name, business: p.business })), total, page: q.page, pageSize: q.pageSize, counts: { ...counts, OUT_OF_STOCK: outOfStock, CATEGORIES: categories } };
  });
  app.patch('/admin/products/:id/status', async (req) => {
    const { id } = req.params as { id: string };
    const { status } = parse(adminProductDecisionSchema, req.body);
    const p: any = await Product.findByPk(id, { include: [{ model: Business, as: 'business' }] });
    if (!p) throw notFound('Product not found');
    await Product.update({ status }, { where: { id } });
    if (status === 'ACTIVE' || status === 'REJECTED') await notify(p.business.ownerId, 'product.decision', `Listing ${status === 'ACTIVE' ? 'approved' : 'rejected'}`, p.name, { productId: id });
    await audit(req.me.id, `product.${status.toLowerCase()}`, 'Product', id);
    return { ok: true, status };
  });

  /* ---- Enquiries & orders oversight ---- */
  app.get('/admin/enquiries', async (req) => {
    const q = parse(pg.extend({ status: z.enum(['NEW', 'IN_PROGRESS', 'REPLIED', 'COMPLETED', 'CLOSED']).optional() }), req.query);
    const where: any = { ...(q.status && { status: q.status }), ...(q.q && { [Op.or]: [{ subject: contains(q.q) }, { '$customer.name$': contains(q.q) }, { '$business.name$': contains(q.q) }] }) };
    const [found, total, groups] = await Promise.all([
      Enquiry.findAll({ where, order: [['createdAt', 'DESC']], include: [{ model: User, as: 'customer', attributes: ['name', 'email'] }, { model: Business, as: 'business', attributes: ['name', 'city'] }], ...skipTake(q) }),
      Enquiry.count({ where, include: [{ model: User, as: 'customer', attributes: [] }, { model: Business, as: 'business', attributes: [] }] }), countBy(Enquiry, 'status'),
    ]);
    const items = plain<any[]>(found);
    const quotes = items.length ? plain<any[]>(await Quotation.findAll({ where: { enquiryId: { [Op.in]: items.map((e) => e.id) } }, attributes: ['enquiryId', 'amount', 'status'], order: [['createdAt', 'ASC']] })) : [];
    for (const e of items) e.quotations = quotes.filter((x) => x.enquiryId === e.id);
    const counts: Record<string, number> = { ALL: 0 };
    for (const g of groups) { counts[g.key] = g.count; counts.ALL += g.count; }
    return { items: items.map((e) => ({ id: e.id, subject: e.subject, status: e.status, createdAt: e.createdAt, customer: e.customer, business: e.business, estimatedValue: e.quotations[0] ? num(e.quotations[0].amount) : null })), total, page: q.page, pageSize: q.pageSize, counts };
  });
  app.get('/admin/orders', async (req) => {
    const q = parse(pg, req.query);
    const [items, total, sum] = await Promise.all([
      Order.findAll({ order: [['createdAt', 'DESC']], include: [{ model: User, as: 'buyer', attributes: ['name'] }, { model: Business, as: 'business', attributes: ['name'] }], ...skipTake(q) }),
      Order.count(), sumOf(Order, 'total', { status: { [Op.ne]: 'CANCELLED' } }),
    ]);
    return { items: plain<any[]>(items).map((o) => ({ id: o.id, total: num(o.total), status: o.status, createdAt: o.createdAt, buyer: o.buyer.name, business: o.business.name })), total, page: q.page, pageSize: q.pageSize, revenue: sum };
  });

  /* ---- Categories ---- */
  app.post('/admin/categories', async (req, reply) => {
    const d = parse(categorySchema, req.body);
    const slug = slugify(d.name);
    if (await Category.findOne({ where: { slug } })) throw new HttpError(409, 'CONFLICT', 'Category already exists');
    const max = ((await Category.max('sortOrder')) as number | null) ?? 0;
    const c = await Category.create({ ...d, slug, sortOrder: max + 1 });
    await audit(req.me.id, 'category.create', 'Category', c.id);
    return reply.status(201).send(c);
  });
  app.patch('/admin/categories/:id', async (req) => {
    const { id } = req.params as { id: string };
    const d = parse(categorySchema.partial(), req.body);
    if (!(await Category.findByPk(id))) throw notFound();
    await Category.update(d, { where: { id } }); // undefined fields are ignored
    const c = await Category.findByPk(id);
    await audit(req.me.id, 'category.update', 'Category', id);
    return c;
  });
  app.delete('/admin/categories/:id', async (req) => {
    const { id } = req.params as { id: string };
    if (await Product.count({ where: { categoryId: id } })) throw new HttpError(409, 'CATEGORY_IN_USE', 'Category still has products; move or remove them first');
    if (!(await Category.destroy({ where: { id } }))) throw notFound();
    await audit(req.me.id, 'category.delete', 'Category', id);
    return { ok: true };
  });

  /* ---- Reviews moderation ---- */
  app.get('/admin/reviews', async (req) => {
    const q = parse(pg, req.query);
    const [items, total] = await Promise.all([
      Review.findAll({ order: [['createdAt', 'DESC']], include: [{ model: User, as: 'author', attributes: ['name'] }, { model: Business, as: 'business', attributes: ['name'] }], ...skipTake(q) }),
      Review.count(),
    ]);
    return { items: plain<any[]>(items).map((r) => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.createdAt, author: r.author.name, business: r.business.name })), total, page: q.page, pageSize: q.pageSize };
  });
  app.delete('/admin/reviews/:id', async (req) => {
    const { id } = req.params as { id: string };
    const r: any = await Review.findByPk(id);
    if (!r) throw notFound();
    await tx(async (t) => {
      await Review.destroy({ where: { id }, transaction: t });
      await recalcRating(r.businessId, t);
    });
    await audit(req.me.id, 'review.delete', 'Review', id);
    return { ok: true };
  });

  /* ---- Broadcast notification, audit log, pre-registrations ---- */
  app.post('/admin/notifications', async (req, reply) => {
    const d = parse(z.object({ role: ROLE_ENUM.optional(), title: z.string().trim().min(2).max(80), body: z.string().trim().max(300).optional() }), req.body);
    const users = await User.findAll({ where: { status: 'ACTIVE', ...(d.role && { role: d.role }) }, attributes: ['id'], limit: 5000 });
    if (!users.length) throw badRequest('No recipients match');
    await Notification.bulkCreate(users.map((u: any) => ({ userId: u.id, type: 'broadcast', title: d.title, body: d.body ?? null })));
    await audit(req.me.id, 'notification.broadcast', 'Notification', undefined, { role: d.role ?? 'ALL', recipients: users.length });
    return reply.status(201).send({ recipients: users.length });
  });
  app.get('/admin/audit', async (req) => {
    const q = parse(pg, req.query);
    const [items, total] = await Promise.all([AuditLog.findAll({ order: [['createdAt', 'DESC']], ...skipTake(q) }), AuditLog.count()]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });
  app.get('/admin/pre-registrations', async (req) => {
    const q = parse(pg, req.query);
    const [items, total] = await Promise.all([PreRegistration.findAll({ order: [['createdAt', 'DESC']], ...skipTake(q) }), PreRegistration.count()]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });
}
