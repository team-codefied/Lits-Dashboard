import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { AuditLog, Business, Enquiry, Order, PreRegistration, Product, User, closeDb, sequelize, MediaAsset } from '../src/lib/db.js';
import { storage } from '../src/lib/services.js';

const byEmail = async (email: string): Promise<any> => { const u = await User.findOne({ where: { email } }); if (!u) throw new Error(`no user ${email}`); return u; };

let app: FastifyInstance;
const PW = 'Password123';
beforeAll(async () => { app = await buildApp(); });
afterAll(async () => { await app.close(); await closeDb(); });

const call = async (method: string, url: string, token?: string, payload?: unknown) => {
  const res = await app.inject({ method: method as 'GET', url: `/api/v1${url}`, payload: payload as object, headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.statusCode, body: res.json() as any };
};
const login = async (email: string) => (await call('POST', '/auth/login', undefined, { email, password: PW })).body.accessToken as string;

describe('health', () => {
  it('reports db up', async () => {
    const r = await app.inject({ url: '/health' });
    expect(r.statusCode).toBe(200);
    expect(r.json().db).toBe('up');
  });
});

describe('Workflow A: customer registration & sessions', () => {
  const email = 'newcustomer@example.com';
  let refresh = '';
  it('rejects weak passwords and self-assigned ADMIN role (server-side validation)', async () => {
    expect((await call('POST', '/auth/register', undefined, { role: 'CUSTOMER', name: 'Al', email, password: 'short' })).status).toBe(400);
    expect((await call('POST', '/auth/register', undefined, { role: 'ADMIN', name: 'Evil', email: 'evil@example.com', password: PW })).status).toBe(400);
  });
  it('registers, stores a hashed password, blocks login until verified', async () => {
    const r = await call('POST', '/auth/register', undefined, { role: 'CUSTOMER', name: 'New Customer', email, password: PW });
    expect(r.status).toBe(201);
    const u = await byEmail(email);
    expect(u.passwordHash).not.toContain(PW);
    expect(u.role).toBe('CUSTOMER');
    expect((await call('POST', '/auth/login', undefined, { email, password: PW })).body.error.code).toBe('EMAIL_NOT_VERIFIED');
    const bad = await call('POST', '/auth/verify-otp', undefined, { email, code: '000000' });
    expect(bad.status).toBe(400);
    const ok = await call('POST', '/auth/verify-otp', undefined, { email, code: r.body.devCode });
    expect(ok.status).toBe(200);
    expect(ok.body.user.role).toBe('CUSTOMER');
    refresh = ok.body.refreshToken;
  });
  it('rejects duplicate email', async () => {
    expect((await call('POST', '/auth/register', undefined, { role: 'CUSTOMER', name: 'Dup', email, password: PW })).status).toBe(409);
  });
  it('logs in, rotates refresh token (old one dies), logs out', async () => {
    const l = await call('POST', '/auth/login', undefined, { email, password: PW });
    expect(l.status).toBe(200);
    const r1 = await call('POST', '/auth/refresh', undefined, { refreshToken: l.body.refreshToken });
    expect(r1.status).toBe(200);
    expect((await call('POST', '/auth/refresh', undefined, { refreshToken: l.body.refreshToken })).status).toBe(401);
    await call('POST', '/auth/logout', undefined, { refreshToken: r1.body.refreshToken });
    expect((await call('POST', '/auth/refresh', undefined, { refreshToken: r1.body.refreshToken })).status).toBe(401);
    expect((await call('POST', '/auth/login', undefined, { email, password: 'WrongPass1' })).status).toBe(401);
    void refresh;
  });
});

describe('Password reset', () => {
  it('resets with a valid code, rejects reuse, revokes old sessions', async () => {
    const old = await call('POST', '/auth/login', undefined, { email: 'sarah@lits.test', password: PW });
    const f = await call('POST', '/auth/forgot-password', undefined, { email: 'sarah@lits.test' });
    expect(f.body.devCode).toMatch(/^\d{6}$/);
    expect((await call('POST', '/auth/forgot-password', undefined, { email: 'nobody@example.com' })).body).toEqual({ sent: true });
    expect((await call('POST', '/auth/reset-password', undefined, { email: 'sarah@lits.test', code: '111111', newPassword: 'NewPass123' })).status).toBe(400);
    expect((await call('POST', '/auth/reset-password', undefined, { email: 'sarah@lits.test', code: f.body.devCode, newPassword: 'NewPass123' })).status).toBe(200);
    expect((await call('POST', '/auth/reset-password', undefined, { email: 'sarah@lits.test', code: f.body.devCode, newPassword: 'Another123' })).status).toBe(400);
    expect((await call('POST', '/auth/refresh', undefined, { refreshToken: old.body.refreshToken })).status).toBe(401);
    expect((await call('POST', '/auth/login', undefined, { email: 'sarah@lits.test', password: 'NewPass123' })).status).toBe(200);
    const hash = (await byEmail('customer@lits.test')).passwordHash;
    await User.update({ passwordHash: hash }, { where: { email: 'sarah@lits.test' } });
  });
});

describe('Workflow B/E: business registration & product management', () => {
  let supplier = '';
  it('registers a supplier with a business profile that starts unverified', async () => {
    const reg = await call('POST', '/auth/register', undefined, { role: 'SUPPLIER', name: 'Sam Supplier', email: 'sam@example.com', password: PW, businessName: 'Sam Supplies' });
    const v = await call('POST', '/auth/verify-otp', undefined, { email: 'sam@example.com', code: reg.body.devCode });
    supplier = v.body.accessToken;
    const me = await call('GET', '/business/me', supplier);
    expect(me.body.name).toBe('Sam Supplies');
    expect(me.body.verification).toBe('PENDING');
  });
  it('edits profile; new products need approval and cannot be self-activated', async () => {
    const cats = (await call('GET', '/categories')).body.items;
    expect((await call('PATCH', '/business/me', supplier, { city: 'Leeds', services: ['Local Delivery'] })).body.city).toBe('Leeds');
    const c = await call('POST', '/business/products', supplier, { name: 'Test Cable', sku: 'T-1', categoryId: cats[0].id, price: 10.5, unit: 'roll', stock: 5 });
    expect(c.status).toBe(201);
    expect(c.body.status).toBe('PENDING');
    await call('PATCH', `/business/products/${c.body.id}`, supplier, { status: 'ACTIVE' });
    expect(((await Product.findByPk(c.body.id)) as any).status).toBe('PENDING');
    expect((await call('GET', `/products/${c.body.id}`)).status).toBe(404); // not publicly visible yet
    expect((await call('POST', '/business/products', supplier, { name: 'Dup', sku: 'T-1', categoryId: cats[0].id, price: 1, stock: 1 })).status).toBe(409);
  });
  it("another business cannot edit someone else's product", async () => {
    const mine = (await call('GET', '/business/products', supplier)).body.items[0];
    const other = await login('cef@lits.test');
    expect((await call('PATCH', `/business/products/${mine.id}`, other, { name: 'Hijack' })).status).toBe(404);
    expect((await call('DELETE', `/business/products/${mine.id}`, other)).status).toBe(404);
  });
  it('verified supplier products go live immediately and appear in discovery', async () => {
    const rexel = await login('rexel@lits.test');
    const cats = (await call('GET', '/categories')).body.items;
    const c = await call('POST', '/business/products', rexel, { name: 'Zzz Unique Widget', sku: 'ZW-1', categoryId: cats[0].id, price: 99, stock: 3 });
    expect(c.body.status).toBe('ACTIVE');
    const s = await call('GET', '/products?q=zzz unique');
    expect(s.body.total).toBe(1);
  });
});

describe('Workflow C: discovery', () => {
  it('searches and filters businesses and products from the database', async () => {
    const b = await call('GET', '/businesses?q=rexel');
    expect(b.body.items.map((x: any) => x.name)).toContain('Rexel UK');
    expect((await call('GET', '/businesses?q=nonexistentxyz')).body.total).toBe(0);
    const near = await call('GET', '/businesses?lat=51.5392&lng=-0.1426');
    expect(near.body.items[0].name).toBe('City Electrical Wholesale');
    expect(near.body.items[0].distanceKm).toBeLessThan(0.5);
    const p = await call('GET', '/products?category=cables-and-wiring&minPrice=40&maxPrice=60&sort=price_asc');
    expect(p.body.items.length).toBeGreaterThan(0);
    for (const x of p.body.items) { expect(x.price).toBeGreaterThanOrEqual(40); expect(x.price).toBeLessThanOrEqual(60); }
    const inStock = await call('GET', '/products?inStock=true&pageSize=50');
    expect(inStock.body.items.every((x: any) => x.stock > 0)).toBe(true);
    const detail = await call('GET', `/products/${p.body.items[0].id}`);
    expect(detail.body.specs).toBeTruthy();
  });
  it('does not expose pending (unapproved) products from unverified suppliers', async () => {
    const all = await call('GET', '/products?q=wolseley&pageSize=50');
    expect(all.body.total).toBe(0);
  });
});

describe('Workflow D & F: enquiries, quotes, orders, notifications', () => {
  let cust = '', rexel = '', cef = '', enquiryId = '', quoteId = '', productId = '', rexelBizId = '';
  it('customer submits an enquiry which the right business receives + notification', async () => {
    cust = await login('customer@lits.test'); rexel = await login('rexel@lits.test'); cef = await login('cef@lits.test');
    const biz = (await call('GET', '/businesses?q=Rexel')).body.items[0]; rexelBizId = biz.id;
    productId = (await call('GET', `/products?businessId=${rexelBizId}`)).body.items[0].id;
    const before = (await call('GET', '/notifications?unread=true', rexel)).body.unreadCount;
    expect((await call('POST', '/enquiries', cust, { businessId: rexelBizId, message: 'x' })).status).toBe(400);
    const e = await call('POST', '/enquiries', cust, { businessId: rexelBizId, message: 'Need 20 of these please', items: [{ productId, quantity: 20 }] });
    expect(e.status).toBe(201); enquiryId = e.body.id;
    const list = await call('GET', '/enquiries?as=business', rexel);
    expect(list.body.items.map((x: any) => x.id)).toContain(enquiryId);
    expect((await call('GET', '/notifications?unread=true', rexel)).body.unreadCount).toBe(before + 1);
  });
  it('blocks access to other users\' private enquiries (ID tampering)', async () => {
    expect((await call('GET', `/enquiries/${enquiryId}`, cef)).status).toBe(404);
    expect((await call('GET', `/enquiries/${enquiryId}`, await login('sarah@lits.test'))).status).toBe(404);
    expect((await call('POST', `/enquiries/${enquiryId}/messages`, cef, { body: 'hi' })).status).toBe(404);
    expect((await call('PATCH', `/enquiries/${enquiryId}/status`, cef, { status: 'CLOSED' })).status).toBe(404);
    expect((await call('GET', '/enquiries?as=business', cust)).status).toBe(403);
  });
  it('business replies, status moves, customer sees reply + notification', async () => {
    expect((await call('POST', `/enquiries/${enquiryId}/messages`, rexel, { body: 'Yes, in stock.' })).status).toBe(201);
    expect((await call('GET', `/enquiries/${enquiryId}`, cust)).body.status).toBe('IN_PROGRESS');
    expect((await call('GET', `/enquiries/${enquiryId}`, cust)).body.messages.length).toBe(2);
    const n = (await call('GET', '/notifications', cust)).body.items.map((x: any) => x.type);
    expect(n).toContain('enquiry.reply');
  });
  it('only the receiving business may quote; customer accepts exactly once -> order', async () => {
    expect((await call('POST', `/enquiries/${enquiryId}/quotations`, cust, { amount: 5 })).status).toBe(403);
    const q = await call('POST', `/enquiries/${enquiryId}/quotations`, rexel, { amount: 850.5, note: 'Next-day delivery' });
    expect(q.status).toBe(201); quoteId = q.body.id;
    expect((await call('GET', `/enquiries/${enquiryId}`, cust)).body.status).toBe('REPLIED');
    expect((await call('POST', `/quotations/${quoteId}/respond`, rexel, { decision: 'ACCEPT' })).status).toBe(404);
    const acc = await call('POST', `/quotations/${quoteId}/respond`, cust, { decision: 'ACCEPT' });
    expect(acc.body.status).toBe('ACCEPTED');
    expect((await call('POST', `/quotations/${quoteId}/respond`, cust, { decision: 'ACCEPT' })).status).toBe(409);
    expect((await call('GET', `/enquiries/${enquiryId}`, cust)).body.status).toBe('COMPLETED');
    const orders = await call('GET', '/orders?as=business', rexel);
    const o = orders.body.items.find((x: any) => x.id === acc.body.orderId);
    expect(o.total).toBe(850.5);
    expect((await call('PATCH', `/orders/${o.id}/status`, cef, { status: 'SHIPPED' })).status).toBe(404);
    expect((await call('PATCH', `/orders/${o.id}/status`, rexel, { status: 'SHIPPED' })).status).toBe(200);
    expect((await call('GET', '/notifications', cust)).body.items.map((x: any) => x.type)).toContain('order.status');
  });
  it('business analytics reflect real data', async () => {
    const a = await call('GET', '/business/analytics?days=30', rexel);
    expect(a.body.totals.orders).toBeGreaterThanOrEqual(1);
    expect(a.body.totals.revenue).toBeGreaterThanOrEqual(850.5);
    expect(a.body.trend.length).toBe(30);
  });
  it('customer can review after enquiring and rating recalculates; saved toggle works', async () => {
    expect((await call('POST', `/businesses/${rexelBizId}/reviews`, cust, { rating: 4, body: 'Good' })).status).toBe(201);
    const cef2 = (await call('GET', '/businesses?q=Wolseley')).body.items[0];
    expect((await call('POST', `/businesses/${cef2.id}/reviews`, cust, { rating: 5 })).status).toBe(403); // never dealt with Wolseley
    expect((await call('POST', '/me/saved', cust, { productId })).body.saved).toBe(true);
    expect((await call('POST', '/me/saved', cust, { productId })).body.saved).toBe(false);
  });
});

describe('Authorization', () => {
  it('rejects missing/invalid tokens and wrong roles', async () => {
    expect((await call('GET', '/me')).status).toBe(401);
    expect((await call('GET', '/me', 'not.a.token')).status).toBe(401);
    const cust = await login('customer@lits.test');
    expect((await call('GET', '/admin/stats', cust)).status).toBe(403);
    expect((await call('GET', '/admin/users', cust)).status).toBe(403);
    expect((await call('POST', '/business/products', cust, {})).status).toBe(403);
    expect((await call('GET', '/admin/stats', await login('rexel@lits.test'))).status).toBe(403);
  });
  it('a forged JWT with an admin role claim is useless (role comes from the DB)', async () => {
    const cust = await byEmail('customer@lits.test');
    const forged = app.jwt.sign({ sub: cust.id, role: 'ADMIN' } as any);
    expect((await call('GET', '/admin/stats', forged)).status).toBe(403);
  });
});

describe('Workflow G: admin management', () => {
  let admin = '';
  it('dashboard metrics come from real data', async () => {
    admin = await login('admin@lits.test');
    const s = await call('GET', '/admin/stats', admin);
    expect(s.status).toBe(200);
    expect(s.body.users.total).toBe(await User.count());
    expect(s.body.listings).toBe(await Product.count());
    expect(s.body.byRole.SUPPLIER.count).toBe(await User.count({ where: { role: 'SUPPLIER' } }));
  });
  it('lists/filter users; block prevents login and kills sessions; audit logged', async () => {
    const list = await call('GET', '/admin/users?role=CUSTOMER&q=sarah', admin);
    expect(list.body.total).toBe(1);
    const sarah = list.body.items[0];
    const tok = await login('sarah@lits.test');
    expect((await call('PATCH', `/admin/users/${sarah.id}`, admin, { status: 'BLOCKED' })).status).toBe(200);
    expect((await call('GET', '/me', tok)).status).toBe(403);
    expect((await call('POST', '/auth/login', undefined, { email: 'sarah@lits.test', password: PW })).body.error.code).toBe('ACCOUNT_DISABLED');
    expect((await call('PATCH', `/admin/users/${sarah.id}`, admin, { status: 'ACTIVE' })).status).toBe(200);
    expect(await AuditLog.count({ where: { action: 'user.status.blocked' } })).toBe(1);
    const self = (await byEmail('admin@lits.test')).id;
    expect((await call('PATCH', `/admin/users/${self}`, admin, { status: 'BLOCKED' })).status).toBe(403);
  });
  it('verification approval verifies the business and notifies the owner', async () => {
    const v = (await call('GET', '/admin/verifications?status=UNDER_REVIEW', admin)).body.items[0];
    expect(v.user.email).toBe('trade@lits.test');
    expect((await call('POST', `/admin/verifications/${v.id}/decision`, admin, { decision: 'VERIFIED' })).status).toBe(200);
    expect((await call('GET', '/business/me', await login('trade@lits.test'))).body.verification).toBe('VERIFIED');
    expect((await call('GET', '/notifications', await login('trade@lits.test'))).body.items.map((n: any) => n.type)).toContain('verification');
  });
  it('listing approval makes a pending product public', async () => {
    const pending = (await call('GET', '/admin/products?status=PENDING&q=Test Cable', admin)).body.items[0];
    expect((await call('GET', `/products/${pending.id}`)).status).toBe(404);
    expect((await call('PATCH', `/admin/products/${pending.id}/status`, admin, { status: 'ACTIVE' })).status).toBe(200);
    expect((await call('GET', `/products/${pending.id}`)).status).toBe(200);
  });
  it('category management and broadcast notifications', async () => {
    const c = await call('POST', '/admin/categories', admin, { name: 'Test Cat' });
    expect(c.status).toBe(201);
    expect((await call('DELETE', `/admin/categories/${c.body.id}`, admin)).status).toBe(200);
    const b = await call('POST', '/admin/notifications', admin, { role: 'CUSTOMER', title: 'Hello', body: 'Welcome' });
    expect(b.body.recipients).toBeGreaterThan(0);
  });
});

describe('Uploads', () => {
  const boundary = '----t';
  const send = (token: string, name: string, data: Buffer, purpose = 'image') =>
    app.inject({ method: 'POST', url: `/api/v1/uploads?purpose=${purpose}`, headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: image/png\r\n\r\n`), data, Buffer.from(`\r\n--${boundary}--\r\n`)]) });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  it('accepts real images, rejects disguised files', async () => {
    const t = await login('rexel@lits.test');
    expect((await send(t, 'a.png', png)).statusCode).toBe(201);
    expect((await send(t, 'evil.png', Buffer.from('MZ\x90\x00 not an image'))).statusCode).toBe(415);
  });
  it('private documents are readable only by owner and admin', async () => {
    const t = await login('rexel@lits.test');
    const res = await send(t, 'id.png', png, 'document');
    const id = res.json().id;
    const get = async (tok?: string) => (await app.inject({ url: `/api/v1/files/${id}`, headers: tok ? { authorization: `Bearer ${tok}` } : {} })).statusCode;
    expect(await get()).toBe(401);
    expect(await get(await login('cef@lits.test'))).toBe(403);
    expect(await get(t)).toBe(200);
    expect(await get(await login('admin@lits.test'))).toBe(200);
  });
});

describe('Website pre-registration', () => {
  it('captures emails idempotently and validates', async () => {
    expect((await call('POST', '/pre-register', undefined, { email: 'not-an-email' })).status).toBe(400);
    expect((await call('POST', '/pre-register', undefined, { email: 'Hello@Example.com', audience: 'tradesperson' })).status).toBe(201);
    expect((await call('POST', '/pre-register', undefined, { email: 'hello@example.com' })).status).toBe(201);
    expect(await PreRegistration.count({ where: { email: 'hello@example.com' } })).toBe(1);
  });
});

describe('Admin can delete users', () => {
  it('deletes a buyer with enquiries and orders, and protects admins and self', async () => {
    const admin = await login('admin@lits.test');
    const buyer = await byEmail('customer@lits.test');
    expect(await Order.count({ where: { buyerId: buyer.id } })).toBeGreaterThan(0);
    expect((await call('DELETE', `/admin/users/${buyer.id}`, await login('customer@lits.test'))).status).toBe(403);
    expect((await call('DELETE', `/admin/users/${buyer.id}`, admin)).status).toBe(200);
    expect(await User.count({ where: { id: buyer.id } })).toBe(0);
    expect(await Order.count({ where: { buyerId: buyer.id } })).toBe(0);
    expect(await Enquiry.count({ where: { customerId: buyer.id } })).toBe(0);
    expect((await call('DELETE', `/admin/users/${buyer.id}`, admin)).status).toBe(404);
    const adminRow = await byEmail('admin@lits.test');
    expect((await call('DELETE', `/admin/users/${adminRow.id}`, admin)).status).toBe(403);
  });
  it('deletes a supplier together with its business, products, orders and enquiries', async () => {
    const admin = await login('admin@lits.test');
    const sup = await byEmail('rexel@lits.test');
    const supBiz: any = await Business.findOne({ where: { ownerId: sup.id } });
    expect((await call('DELETE', `/admin/users/${sup.id}`, admin)).status).toBe(200);
    expect(await Business.count({ where: { id: supBiz.id } })).toBe(0);
    expect(await Product.count({ where: { businessId: supBiz.id } })).toBe(0);
    expect(await Order.count({ where: { businessId: supBiz.id } })).toBe(0);
  });
});

describe('Rows written by the old Prisma code', () => {
  it('reads NULL text-array columns as empty lists instead of crashing', async () => {
    const p: any = await Product.findOne({ where: { status: 'ACTIVE' }, include: [{ model: Business, as: 'business', attributes: ['id'] }] });
    await sequelize.query('UPDATE "Product" SET "imageUrls" = NULL WHERE id = :id', { replacements: { id: p.id } });
    await sequelize.query('UPDATE "Business" SET services = NULL WHERE id = :id', { replacements: { id: p.business.id } });
    const prod = await call('GET', `/products/${p.id}`);
    expect(prod.status).toBe(200);
    expect(prod.body.imageUrls).toEqual([]);
    const biz = await call('GET', `/businesses/${p.business.id}`);
    expect(biz.status).toBe(200);
    expect(biz.body.services).toEqual([]);
    expect((await call('GET', '/products?pageSize=50')).status).toBe(200);
  });
});

describe('Deleting your own account', () => {
  it('deletes a supplier with their business, products and uploaded files', async () => {
    const me = await byEmail('cef@lits.test');
    const biz: any = await Business.findOne({ where: { ownerId: me.id } });
    const key = await storage.put(Buffer.from('%PDF-test'), '.pdf');
    await MediaAsset.create({ ownerId: me.id, filename: 'doc.pdf', storageKey: key, mime: 'application/pdf', size: 9, isPrivate: true });
    const tok = (await call('POST', '/auth/login', undefined, { email: me.email, password: 'Password123' })).body.accessToken;
    expect((await call('POST', '/me/delete', tok, { password: 'Password123' })).status).toBe(200);
    expect(await Business.count({ where: { id: biz.id } })).toBe(0);
    expect(await Product.count({ where: { businessId: biz.id } })).toBe(0);
    expect(await Order.count({ where: { businessId: biz.id } })).toBe(0);
    await expect(storage.read(key)).rejects.toThrow();
  });

  it('deletes a customer who has enquiries, orders and reviews', async () => {
    const me = await byEmail('sarah@lits.test');
    const login = await call('POST', '/auth/login', undefined, { email: 'sarah@lits.test', password: 'Password123' });
    const tok = login.body.accessToken;
    const biz: any = await Business.findOne();
    expect((await call('POST', '/enquiries', tok, { businessId: biz.id, message: 'Quote please' })).status).toBe(201);
    expect((await call('POST', `/businesses/${biz.id}/reviews`, tok, { rating: 1, body: 'bye' })).status).toBe(201);
    const before: any = await Business.findByPk(biz.id);
    expect((await call('POST', '/me/delete', tok, { password: 'WrongPass123' })).status).toBe(400);
    expect(await User.count({ where: { id: me.id } })).toBe(1);
    expect((await call('POST', '/me/delete', tok, { password: 'Password123' })).status).toBe(200);
    expect(await User.count({ where: { id: me.id } })).toBe(0);
    expect(await Order.count({ where: { buyerId: me.id } })).toBe(0);
    expect(await Enquiry.count({ where: { customerId: me.id } })).toBe(0);
    expect(((await Business.findByPk(biz.id)) as any).ratingCount).toBe(before.ratingCount - 1);
    expect((await call('GET', '/me', tok)).status).toBe(401);
    expect((await call('POST', '/auth/login', undefined, { email: 'sarah@lits.test', password: 'Password123' })).status).toBe(401);
  });

  it('refuses without a login and refuses admins', async () => {
    expect((await call('POST', '/me/delete', undefined, { password: 'Password123' })).status).toBe(401);
    const admin = await call('POST', '/auth/login', undefined, { email: 'admin@lits.test', password: 'Password123' });
    expect((await call('POST', '/me/delete', admin.body.accessToken, { password: 'Password123' })).status).toBe(403);
  });
});
