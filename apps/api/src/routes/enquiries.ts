import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { enquiryCreateSchema, enquiryStatusSchema, messageSchema, quotationSchema } from '@lits/shared';
import type { EnquiryStatus } from '@lits/shared';
import { prisma } from '../lib/db.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit, notify } from '../lib/services.js';
import { num } from '../lib/util.js';
import { parse } from '../app.js';
import type { AuthUser } from '../app.js';

const enqInclude = {
  customer: { select: { id: true, name: true, avatarUrl: true, city: true } },
  business: { select: { id: true, name: true, logoUrl: true, ratingAvg: true, ratingCount: true, city: true, ownerId: true, lat: true, lng: true } },
  items: { include: { product: { select: { id: true, name: true, subtitle: true, imageUrls: true, price: true, unit: true } } } },
} as const;

/** Load an enquiry and verify the caller is the customer, the receiving business owner, or an admin. */
async function loadAccessible(id: string, user: AuthUser) {
  const e = await prisma.enquiry.findUnique({ where: { id }, include: { ...enqInclude, messages: { orderBy: { createdAt: 'asc' }, include: { sender: { select: { id: true, name: true } } } }, quotations: { orderBy: { createdAt: 'desc' } }, orders: true } });
  if (!e) throw notFound('Enquiry not found'); // same response for no-access to avoid ID probing
  const isCustomer = e.customerId === user.id, isBusiness = e.business.ownerId === user.id, isAdmin = user.role === 'ADMIN';
  if (!isCustomer && !isBusiness && !isAdmin) throw notFound('Enquiry not found');
  return { e, isCustomer, isBusiness, isAdmin };
}

function card(e: any) {
  const first = e.items[0]?.product;
  const last = e.messages?.[e.messages.length - 1];
  return {
    id: e.id, subject: e.subject, status: e.status as EnquiryStatus, createdAt: e.createdAt, updatedAt: e.updatedAt,
    customer: e.customer, business: { id: e.business.id, name: e.business.name, logoUrl: e.business.logoUrl, rating: Math.round(e.business.ratingAvg * 10) / 10, reviewCount: e.business.ratingCount, city: e.business.city },
    product: first ? { id: first.id, name: first.name, subtitle: first.subtitle, imageUrl: first.imageUrls[0] ?? null } : null,
    itemCount: e.items.length, lastMessage: last?.body ?? null, hasQuote: (e.quotations?.length ?? 0) > 0,
  };
}

export async function enquiryRoutes(app: FastifyInstance) {
  const authed = { preHandler: app.auth() };

  app.post('/enquiries', { preHandler: app.auth(['CUSTOMER', 'TRADESPERSON', 'SUPPLIER', 'RETAILER']) }, async (req, reply) => {
    const input = parse(enquiryCreateSchema, req.body);
    const biz = await prisma.business.findFirst({ where: { id: input.businessId, suspended: false }, include: { owner: true } });
    if (!biz) throw notFound('Business not found');
    if (biz.ownerId === req.me.id) throw badRequest('You cannot send an enquiry to your own business');
    const products = input.items.length ? await prisma.product.findMany({ where: { id: { in: input.items.map((i) => i.productId) }, businessId: biz.id, status: 'ACTIVE' } }) : [];
    if (products.length !== new Set(input.items.map((i) => i.productId)).size) throw badRequest('Some products do not belong to this business or are unavailable');
    const subject = input.subject ?? (products[0] ? `${products[0].name}${products.length > 1 ? ` +${products.length - 1} more` : ''}` : `Enquiry for ${biz.name}`);
    const enquiry = await prisma.enquiry.create({
      data: {
        customerId: req.me.id, businessId: biz.id, subject,
        items: { create: input.items.map((i) => ({ productId: i.productId, quantity: i.quantity })) },
        messages: { create: { senderId: req.me.id, body: input.message } },
      },
    });
    await notify(biz.ownerId, 'enquiry.new', 'New enquiry', `${req.me.name}: ${subject}`, { enquiryId: enquiry.id });
    await audit(req.me.id, 'enquiry.create', 'Enquiry', enquiry.id);
    return reply.status(201).send({ id: enquiry.id, status: enquiry.status });
  });

  /** role=buyer -> enquiries I sent; role=business -> enquiries my business received */
  app.get('/enquiries', authed, async (req) => {
    const q = parse(z.object({ as: z.enum(['buyer', 'business']).default('buyer'), status: z.enum(['NEW', 'IN_PROGRESS', 'REPLIED', 'COMPLETED', 'CLOSED']).optional(), q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) }), req.query);
    if (q.as === 'business' && !req.me.businessId) throw forbidden('Only business accounts receive enquiries');
    const base = q.as === 'business' ? { businessId: req.me.businessId! } : { customerId: req.me.id };
    const where = {
      ...base,
      ...(q.status && { status: q.status }),
      ...(q.q && { OR: [{ subject: { contains: q.q, mode: 'insensitive' as const } }, { business: { name: { contains: q.q, mode: 'insensitive' as const } } }, { customer: { name: { contains: q.q, mode: 'insensitive' as const } } }] }),
    };
    const [rows, total, groups] = await Promise.all([
      prisma.enquiry.findMany({ where, include: { ...enqInclude, messages: { orderBy: { createdAt: 'desc' }, take: 1 }, quotations: { select: { id: true } } }, orderBy: { updatedAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.enquiry.count({ where }),
      prisma.enquiry.groupBy({ by: ['status'], where: base, _count: true }),
    ]);
    const counts: Record<string, number> = { ALL: 0, NEW: 0, IN_PROGRESS: 0, REPLIED: 0, COMPLETED: 0, CLOSED: 0 };
    for (const g of groups) { counts[g.status] = g._count; counts.ALL += g._count; }
    return { items: rows.map(card), total, page: q.page, pageSize: q.pageSize, counts };
  });

  app.get('/enquiries/:id', authed, async (req) => {
    const { id } = req.params as { id: string };
    const { e, isCustomer } = await loadAccessible(id, req.me);
    return {
      ...card(e),
      items: e.items.map((i) => ({ id: i.id, quantity: i.quantity, product: { ...i.product, price: num(i.product.price) } })),
      messages: e.messages.map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, sender: m.sender, mine: m.senderId === req.me.id })),
      quotations: e.quotations.map((qt) => ({ id: qt.id, amount: num(qt.amount), note: qt.note, validUntil: qt.validUntil, status: qt.status, createdAt: qt.createdAt })),
      order: e.orders[0] ? { id: e.orders[0].id, status: e.orders[0].status, total: num(e.orders[0].total) } : null,
      viewerRole: isCustomer ? 'buyer' : 'business',
    };
  });

  app.post('/enquiries/:id/messages', authed, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { body } = parse(messageSchema, req.body);
    const { e, isCustomer, isBusiness } = await loadAccessible(id, req.me);
    if (!isCustomer && !isBusiness) throw forbidden('Admins can view but not post in enquiries');
    if (e.status === 'CLOSED' || e.status === 'COMPLETED') throw new HttpError(409, 'ENQUIRY_CLOSED', 'This enquiry is closed');
    await prisma.$transaction([
      prisma.enquiryMessage.create({ data: { enquiryId: id, senderId: req.me.id, body } }),
      prisma.enquiry.update({ where: { id }, data: { status: isBusiness && e.status === 'NEW' ? 'IN_PROGRESS' : e.status } }),
    ]);
    if (isBusiness) await notify(e.customerId, 'enquiry.reply', `${e.business.name} replied`, body.slice(0, 120), { enquiryId: id });
    else await notify(e.business.ownerId, 'enquiry.message', `New message from ${req.me.name}`, body.slice(0, 120), { enquiryId: id });
    return reply.status(201).send({ ok: true });
  });

  app.patch('/enquiries/:id/status', authed, async (req) => {
    const { id } = req.params as { id: string };
    const { status } = parse(enquiryStatusSchema, req.body);
    const { e, isCustomer, isBusiness } = await loadAccessible(id, req.me);
    if (isCustomer && !isBusiness) {
      if (status !== 'CLOSED') throw forbidden('Buyers can only close their own enquiries');
    } else if (!isBusiness) throw forbidden();
    await prisma.enquiry.update({ where: { id }, data: { status } });
    if (isBusiness) await notify(e.customerId, 'enquiry.status', 'Enquiry updated', `${e.business.name} marked your enquiry as ${status.replace('_', ' ').toLowerCase()}`, { enquiryId: id, status });
    else await notify(e.business.ownerId, 'enquiry.status', 'Enquiry closed', `${req.me.name} closed an enquiry`, { enquiryId: id, status });
    return { ok: true, status };
  });

  /* ---- Quotations ---- */
  app.post('/enquiries/:id/quotations', authed, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = parse(quotationSchema, req.body);
    const { e, isBusiness } = await loadAccessible(id, req.me);
    if (!isBusiness) throw forbidden('Only the receiving business can send a quotation');
    if (e.status === 'CLOSED' || e.status === 'COMPLETED') throw new HttpError(409, 'ENQUIRY_CLOSED', 'This enquiry is closed');
    const q = await prisma.$transaction(async (tx) => {
      await tx.quotation.updateMany({ where: { enquiryId: id, status: 'SENT' }, data: { status: 'EXPIRED' } });
      const q = await tx.quotation.create({ data: { enquiryId: id, amount: input.amount, note: input.note, validUntil: new Date(Date.now() + input.validDays * 864e5) } });
      await tx.enquiry.update({ where: { id }, data: { status: 'REPLIED' } });
      return q;
    });
    await notify(e.customerId, 'quotation.received', 'Quotation received', `${e.business.name} sent a quote of £${input.amount.toFixed(2)}`, { enquiryId: id, quotationId: q.id });
    return reply.status(201).send({ id: q.id });
  });

  app.post('/quotations/:id/respond', authed, async (req) => {
    const { id } = req.params as { id: string };
    const { decision } = parse(z.object({ decision: z.enum(['ACCEPT', 'DECLINE']) }), req.body);
    const q = await prisma.quotation.findUnique({ where: { id }, include: { enquiry: { include: { business: true } } } });
    if (!q || q.enquiry.customerId !== req.me.id) throw notFound('Quotation not found');
    if (q.status !== 'SENT') throw new HttpError(409, 'QUOTE_NOT_OPEN', 'This quotation is no longer open');
    if (q.validUntil && q.validUntil < new Date()) throw new HttpError(409, 'QUOTE_EXPIRED', 'This quotation has expired');
    if (decision === 'DECLINE') {
      await prisma.quotation.update({ where: { id }, data: { status: 'DECLINED' } });
      await notify(q.enquiry.business.ownerId, 'quotation.declined', 'Quotation declined', `${req.me.name} declined your quote`, { enquiryId: q.enquiryId });
      return { status: 'DECLINED' };
    }
    const order = await prisma.$transaction(async (tx) => {
      const fresh = await tx.quotation.updateMany({ where: { id, status: 'SENT' }, data: { status: 'ACCEPTED' } }); // guards double-accept
      if (!fresh.count) throw new HttpError(409, 'QUOTE_NOT_OPEN', 'This quotation is no longer open');
      await tx.enquiry.update({ where: { id: q.enquiryId }, data: { status: 'COMPLETED' } });
      return tx.order.create({ data: { enquiryId: q.enquiryId, quotationId: id, buyerId: req.me.id, businessId: q.enquiry.businessId, total: q.amount } });
    });
    await notify(q.enquiry.business.ownerId, 'order.new', 'New order received', `${req.me.name} accepted your quote (£${num(q.amount).toFixed(2)})`, { orderId: order.id, enquiryId: q.enquiryId });
    await audit(req.me.id, 'order.create', 'Order', order.id);
    return { status: 'ACCEPTED', orderId: order.id };
  });
}
