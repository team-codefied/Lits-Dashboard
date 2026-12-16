import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { changePasswordSchema, profileUpdateSchema, reviewSchema } from '@lits/shared';
import { Business, Category, Enquiry, countOf, MediaAsset, Notification, Order, Product, Quotation, RefreshToken, Review, SavedItem, User, Verification, VerificationDocument, Op, mustFind, pageOpts, plain, recalcRating, tx, withCategories } from '../lib/db.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit, notify, deleteAccount } from '../lib/services.js';
import { bizCard, originFrom, productCard } from '../lib/serialize.js';
import { parse } from '../app.js';
import { sessionUser } from './auth.js';


export async function meRoutes(app: FastifyInstance) {
  const authed = { preHandler: app.auth() };

  app.get('/me', authed, async (req) => {
    const u: any = await mustFind(User, req.me.id, { include: [{ model: Business, as: 'business', attributes: ['id', 'verification'] }] });
    const [enquiries, quotes, orders, saved] = await Promise.all([
      Enquiry.count({ where: { customerId: u.id } }),
      countOf(Quotation, { include: [{ model: Enquiry, as: 'enquiry', attributes: [], required: true, where: { customerId: u.id } }] }),
      Order.count({ where: { buyerId: u.id } }),
      SavedItem.count({ where: { userId: u.id } }),
    ]);
    return { user: sessionUser(u), city: u.city, createdAt: u.createdAt, verification: u.business?.verification ?? null, stats: { enquiries, quotes, orders, saved } };
  });

  app.patch('/me', authed, async (req) => {
    const data = parse(profileUpdateSchema, req.body);
    await User.update(data, { where: { id: req.me.id } });
    const u: any = await mustFind(User, req.me.id, { include: [{ model: Business, as: 'business', attributes: ['id'] }] });
    return { user: sessionUser(u) };
  });

  // Permanent, self-service account deletion (required by the app stores). The password confirms it is really them.
  app.post('/me/delete', { ...authed, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req) => {
    const { password } = parse(z.object({ password: z.string().min(1).max(200) }), req.body);
    const u: any = await User.findByPk(req.me.id, { include: [{ model: Business, as: 'business', attributes: ['id'] }] });
    if (u.role === 'ADMIN') throw forbidden('Admin accounts cannot be deleted here');
    if (!(await bcrypt.compare(password, u.passwordHash))) throw new HttpError(400, 'INVALID_CREDENTIALS', 'Password is incorrect');
    await deleteAccount({ id: u.id, email: u.email, businessId: u.business?.id });
    await audit(u.id, 'user.self_delete', 'User', u.id, { role: u.role }); // no personal details kept
    return { ok: true };
  });

  app.post('/me/password', { ...authed, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
    const u: any = await mustFind(User, req.me.id);
    if (!(await bcrypt.compare(currentPassword, u.passwordHash))) throw new HttpError(400, 'INVALID_CREDENTIALS', 'Current password is incorrect');
    await User.update({ passwordHash: await bcrypt.hash(newPassword, 12) }, { where: { id: u.id } });
    await RefreshToken.update({ revokedAt: new Date() }, { where: { userId: u.id, revokedAt: null } });
    return { ok: true };
  });

  /* ---- Notifications ---- */
  app.get('/notifications', authed, async (req) => {
    const { page, pageSize, unread } = parse(z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20), unread: z.enum(['true']).optional() }), req.query);
    const where = { userId: req.me.id, ...(unread && { readAt: null }) };
    const [items, total, unreadCount] = await Promise.all([
      Notification.findAll({ where, order: [['createdAt', 'DESC']], ...pageOpts(page, pageSize) }),
      Notification.count({ where }),
      Notification.count({ where: { userId: req.me.id, readAt: null } }),
    ]);
    return { items, total, page, pageSize, unreadCount };
  });
  app.post('/notifications/read-all', authed, async (req) => {
    await Notification.update({ readAt: new Date() }, { where: { userId: req.me.id, readAt: null } });
    return { ok: true };
  });
  app.post('/notifications/:id/read', authed, async (req) => {
    const { id } = req.params as { id: string };
    const [count] = await Notification.update({ readAt: new Date() }, { where: { id, userId: req.me.id } });
    if (!count) throw notFound();
    return { ok: true };
  });

  /* ---- Saved (favourites) ---- */
  app.get('/me/saved', authed, async (req) => {
    const origin = originFrom(req.query as { lat?: string; lng?: string });
    const rows = plain<any[]>(await SavedItem.findAll({
      where: { userId: req.me.id }, order: [['createdAt', 'DESC']],
      include: [{ model: Business, as: 'business' }, { model: Product, as: 'product', include: [{ model: Business, as: 'business' }, { model: Category, as: 'category' }] }],
    }));
    const businesses = await withCategories(rows.filter((r) => r.business).map((r) => r.business));
    return {
      businesses: businesses.map((b: any) => bizCard(b, origin)),
      products: rows.filter((r) => r.product).map((r) => productCard(r.product, origin)),
    };
  });
  app.get('/me/saved/ids', authed, async (req) => {
    const rows = await SavedItem.findAll({ where: { userId: req.me.id }, attributes: ['businessId', 'productId'] });
    return { businessIds: rows.map((r) => r.businessId).filter(Boolean), productIds: rows.map((r) => r.productId).filter(Boolean) };
  });
  app.post('/me/saved', authed, async (req) => {
    const b = parse(z.object({ businessId: z.string().optional(), productId: z.string().optional() }).refine((v) => !!v.businessId !== !!v.productId, 'Provide exactly one of businessId or productId'), req.body);
    const key = b.businessId ? { userId: req.me.id, businessId: b.businessId } : { userId: req.me.id, productId: b.productId! };
    const existing = await SavedItem.findOne({ where: key });
    if (existing) { await existing.destroy(); return { saved: false }; }
    if (b.businessId ? !(await Business.findByPk(b.businessId)) : !(await Product.findByPk(b.productId!))) throw notFound();
    await SavedItem.create({ userId: req.me.id, businessId: b.businessId ?? null, productId: b.productId ?? null });
    return { saved: true };
  });

  /* ---- Verification submission (business roles) ---- */
  app.post('/me/verification', { preHandler: app.auth(['TRADESPERSON', 'SUPPLIER', 'RETAILER']) }, async (req, reply) => {
    const body = parse(z.object({ type: z.string().max(40).default('Business Verification'), documents: z.array(z.object({ assetId: z.string(), label: z.string().max(80) })).min(1).max(6) }), req.body);
    const assets = await MediaAsset.findAll({ where: { id: { [Op.in]: body.documents.map((d) => d.assetId) }, ownerId: req.me.id } });
    if (assets.length !== body.documents.length) throw badRequest('Documents must be files you uploaded');
    const v = await tx(async (t) => {
      const v = await Verification.create({ userId: req.me.id, type: body.type }, { transaction: t });
      await VerificationDocument.bulkCreate(body.documents.map((d) => ({ verificationId: v.id, assetId: d.assetId, label: d.label })), { transaction: t });
      await Business.update({ verification: 'UNDER_REVIEW' }, { where: { ownerId: req.me.id }, transaction: t });
      return v;
    });
    await audit(req.me.id, 'verification.submit', 'Verification', v.id);
    return reply.status(201).send({ id: v.id, status: v.status });
  });
  app.get('/me/verification', { preHandler: app.auth() }, async (req) => ({
    items: await Verification.findAll({ where: { userId: req.me.id }, order: [['submittedAt', 'DESC']], include: [{ model: VerificationDocument, as: 'documents' }] }),
  }));

  /* ---- Reviews ---- */
  app.post('/businesses/:id/reviews', authed, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = parse(reviewSchema, req.body);
    const biz: any = await Business.findByPk(id);
    if (!biz) throw notFound('Business not found');
    if (biz.ownerId === req.me.id) throw forbidden('You cannot review your own business');
    const dealt = await Enquiry.count({ where: { customerId: req.me.id, businessId: id } });
    if (!dealt) throw forbidden('You can review a business after sending an enquiry');
    await tx(async (t) => {
      const mine = await Review.findOne({ where: { businessId: id, authorId: req.me.id }, transaction: t });
      if (mine) await Review.update(input, { where: { id: mine.id }, transaction: t });
      else await Review.create({ ...input, businessId: id, authorId: req.me.id }, { transaction: t });
      await recalcRating(id, t);
    });
    await notify(biz.ownerId, 'review', 'New review', `${req.me.name} left a ${input.rating}★ review`, { businessId: id });
    return reply.status(201).send({ ok: true });
  });
}
