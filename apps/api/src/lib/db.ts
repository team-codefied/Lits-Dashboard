import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { DataTypes, Op, QueryTypes, Sequelize, type ModelAttributes, type ModelStatic, type Transaction } from 'sequelize';
import { env } from './env.js';

// The tables use "timestamp without time zone" holding UTC. node-pg would read them as local time, so read them as UTC.
pg.types.setTypeParser(1114, (s: string) => new Date(`${s.replace(' ', 'T')}Z`));

export const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false,
  define: { freezeTableName: true },
  pool: { max: 10, min: 0, idle: 10_000 },
});

/** Short unique text id (replaces the old cuid; existing ids keep working, any text is a valid id). */
export const newId = () => `c${Date.now().toString(36)}${randomBytes(9).toString('hex')}`;

type Mdl = ModelStatic<any>;
const T = DataTypes.TEXT, D = DataTypes.DATE, I = DataTypes.INTEGER, F = DataTypes.DOUBLE, B = DataTypes.BOOLEAN;
const id = { type: T, primaryKey: true, allowNull: false, defaultValue: newId };
const req = (type: any, extra: object = {}) => ({ type, allowNull: false, ...extra });
const opt = (type: any) => ({ type, allowNull: true });
/** text[] column. Rows written by the old Prisma code can hold NULL (Prisma read that as an empty list), so always read it as a list. */
const list = (name: string) => req(DataTypes.ARRAY(T), { defaultValue: [], get(this: any) { return this.getDataValue(name) ?? []; } });

/** timestamps: which of createdAt / updatedAt the table really has. */
function def(name: string, attributes: ModelAttributes, stamps: { createdAt?: boolean; updatedAt?: boolean } = {}, tableName = name): Mdl {
  return sequelize.define(name, attributes, {
    tableName,
    timestamps: !!(stamps.createdAt || stamps.updatedAt),
    createdAt: stamps.createdAt ? 'createdAt' : false,
    updatedAt: stamps.updatedAt ? 'updatedAt' : false,
  }) as Mdl;
}
const both = { createdAt: true, updatedAt: true };
const created = { createdAt: true };

/* ---------- Models (they map onto the existing tables; nothing here changes the database) ---------- */
export const User = def('User', {
  id, email: req(T), passwordHash: req(T), name: req(T), phone: opt(T), avatarUrl: opt(T), role: req(T), status: req(T, { defaultValue: 'ACTIVE' }),
  emailVerifiedAt: opt(D), city: opt(T),
}, both);
export const OtpCode = def('OtpCode', { id, userId: req(T), purpose: req(T, { defaultValue: 'VERIFY_EMAIL' }), codeHash: req(T), expiresAt: req(D), usedAt: opt(D), attempts: req(I, { defaultValue: 0 }) }, created);
export const RefreshToken = def('RefreshToken', { id, userId: req(T), tokenHash: req(T), expiresAt: req(D), revokedAt: opt(D) }, created);
export const Category = def('Category', { id, name: req(T), slug: req(T), icon: req(T, { defaultValue: 'package' }), sortOrder: req(I, { defaultValue: 0 }) });
export const Business = def('Business', {
  id, ownerId: req(T), type: req(T), name: req(T), slug: req(T), tagline: opt(T), description: opt(T), addressLine: opt(T), city: opt(T), postcode: opt(T),
  lat: opt(F), lng: opt(F), phone: opt(T), website: opt(T), logoUrl: opt(T), coverUrl: opt(T),
  openDays: req(T, { defaultValue: 'Mon - Sat' }), opensAt: req(T, { defaultValue: '07:00' }), closesAt: req(T, { defaultValue: '17:30' }),
  services: list('services'), tradeCategory: opt(T), verification: req(T, { defaultValue: 'PENDING' }),
  suspended: req(B, { defaultValue: false }), ratingAvg: req(F, { defaultValue: 0 }), ratingCount: req(I, { defaultValue: 0 }),
}, both);
/** Join table (named by the original schema) for the Business <-> Category many-to-many ("A" = Business id, "B" = Category id). */
export const BusinessCategory = def('BusinessCategory', { A: { type: T, primaryKey: true, allowNull: false }, B: { type: T, primaryKey: true, allowNull: false } }, {}, '_BusinessToCategory');
export const Product = def('Product', {
  id, businessId: req(T), categoryId: req(T), name: req(T), subtitle: opt(T), description: opt(T), sku: req(T), brand: opt(T), price: req(DataTypes.DECIMAL(10, 2)),
  unit: req(T, { defaultValue: 'piece' }), stock: req(I, { defaultValue: 0 }), status: req(T, { defaultValue: 'PENDING' }), specs: req(DataTypes.JSONB, { defaultValue: {} }),
  imageUrls: list('imageUrls'), featured: req(B, { defaultValue: false }),
}, both);
export const Enquiry = def('Enquiry', { id, customerId: req(T), businessId: req(T), subject: req(T), status: req(T, { defaultValue: 'NEW' }) }, both);
export const EnquiryItem = def('EnquiryItem', { id, enquiryId: req(T), productId: req(T), quantity: req(I, { defaultValue: 1 }) });
export const EnquiryMessage = def('EnquiryMessage', { id, enquiryId: req(T), senderId: req(T), body: req(T) }, created);
export const Quotation = def('Quotation', { id, enquiryId: req(T), amount: req(DataTypes.DECIMAL(10, 2)), note: opt(T), validUntil: opt(D), status: req(T, { defaultValue: 'SENT' }) }, created);
export const Order = def('Order', {
  id, enquiryId: req(T), quotationId: req(T), buyerId: req(T), businessId: req(T), total: req(DataTypes.DECIMAL(10, 2)), status: req(T, { defaultValue: 'PROCESSING' }),
}, both);
export const Review = def('Review', { id, businessId: req(T), authorId: req(T), rating: req(I), body: opt(T) }, created);
export const SavedItem = def('SavedItem', { id, userId: req(T), businessId: opt(T), productId: opt(T) }, created);
export const Notification = def('Notification', { id, userId: req(T), type: req(T), title: req(T), body: opt(T), data: req(DataTypes.JSONB, { defaultValue: {} }), readAt: opt(D) }, created);
export const MediaAsset = def('MediaAsset', { id, ownerId: req(T), filename: req(T), storageKey: req(T), mime: req(T), size: req(I), isPrivate: req(B, { defaultValue: false }) }, created);
export const Verification = def('Verification', { id, userId: req(T), type: req(T), status: req(T, { defaultValue: 'PENDING' }), reviewNote: opt(T), submittedAt: req(D, { defaultValue: DataTypes.NOW }), reviewedAt: opt(D) });
export const VerificationDocument = def('VerificationDocument', { id, verificationId: req(T), assetId: req(T), label: req(T) });
export const AuditLog = def('AuditLog', { id, actorId: opt(T), action: req(T), entity: req(T), entityId: opt(T), meta: req(DataTypes.JSONB, { defaultValue: {} }) }, created);
export const PreRegistration = def('PreRegistration', { id, email: req(T), audience: req(T, { defaultValue: 'customer' }) }, created);

/* ---------- Associations (names match how the routes read the data) ---------- */
const fk = (foreignKey: string, as: string) => ({ foreignKey, as, constraints: false });
User.hasOne(Business, fk('ownerId', 'business')); Business.belongsTo(User, fk('ownerId', 'owner'));
Business.belongsToMany(Category, { as: 'categories', through: BusinessCategory, foreignKey: 'A', otherKey: 'B', constraints: false });
Category.belongsToMany(Business, { as: 'businesses', through: BusinessCategory, foreignKey: 'B', otherKey: 'A', constraints: false });
Business.hasMany(Product, fk('businessId', 'products')); Product.belongsTo(Business, fk('businessId', 'business'));
Category.hasMany(Product, fk('categoryId', 'products')); Product.belongsTo(Category, fk('categoryId', 'category'));
User.hasMany(Enquiry, fk('customerId', 'enquiries')); Enquiry.belongsTo(User, fk('customerId', 'customer'));
Business.hasMany(Enquiry, fk('businessId', 'enquiries')); Enquiry.belongsTo(Business, fk('businessId', 'business'));
Enquiry.hasMany(EnquiryItem, fk('enquiryId', 'items')); EnquiryItem.belongsTo(Enquiry, fk('enquiryId', 'enquiry'));
Product.hasMany(EnquiryItem, fk('productId', 'items')); EnquiryItem.belongsTo(Product, fk('productId', 'product'));
Enquiry.hasMany(EnquiryMessage, fk('enquiryId', 'messages')); EnquiryMessage.belongsTo(Enquiry, fk('enquiryId', 'enquiry'));
EnquiryMessage.belongsTo(User, fk('senderId', 'sender'));
Enquiry.hasMany(Quotation, fk('enquiryId', 'quotations')); Quotation.belongsTo(Enquiry, fk('enquiryId', 'enquiry'));
Quotation.hasOne(Order, fk('quotationId', 'order')); Order.belongsTo(Quotation, fk('quotationId', 'quotation'));
Enquiry.hasMany(Order, fk('enquiryId', 'orders')); Order.belongsTo(Enquiry, fk('enquiryId', 'enquiry'));
User.hasMany(Order, fk('buyerId', 'orders')); Order.belongsTo(User, fk('buyerId', 'buyer'));
Business.hasMany(Order, fk('businessId', 'orders')); Order.belongsTo(Business, fk('businessId', 'business'));
Business.hasMany(Review, fk('businessId', 'reviews')); Review.belongsTo(Business, fk('businessId', 'business'));
Review.belongsTo(User, fk('authorId', 'author'));
SavedItem.belongsTo(User, fk('userId', 'user')); SavedItem.belongsTo(Business, fk('businessId', 'business')); SavedItem.belongsTo(Product, fk('productId', 'product'));
MediaAsset.belongsTo(User, fk('ownerId', 'owner'));
Verification.belongsTo(User, fk('userId', 'user')); Verification.hasMany(VerificationDocument, fk('verificationId', 'documents'));
VerificationDocument.belongsTo(MediaAsset, fk('assetId', 'asset'));

/* ---------- Helpers ---------- */
export { Op, QueryTypes };
export type Tx = Transaction;
/** Run a function in a transaction (commits on success, rolls back on any thrown error). */
export const tx = <T>(fn: (t: Transaction) => Promise<T>) => sequelize.transaction(fn);
/** Case-insensitive "contains" with LIKE wildcards in the input escaped. */
export const contains = (s: string) => ({ [Op.iLike]: `%${s.replace(/[\\%_]/g, '\\$&')}%` });
/** Model instance(s) -> plain objects (so they can be spread / serialised safely). */
export function plain<T = any>(x: any): T {
  if (x == null) return x;
  if (Array.isArray(x)) return x.map((r) => (typeof r?.get === 'function' ? r.get({ plain: true }) : r)) as T;
  return (typeof x.get === 'function' ? x.get({ plain: true }) : x) as T;
}
export const pageOpts = (page: number, pageSize: number) => ({ offset: (page - 1) * pageSize, limit: pageSize });
/** findByPk that throws when the row does not exist. */
export async function mustFind(model: Mdl, id: string, options: object = {}) {
  const row = await model.findByPk(id, options);
  if (!row) throw new Error(`${model.name} ${id} not found`);
  return row;
}
/** GROUP BY a column and count: [{ key, count }]. */
export async function countBy(model: Mdl, column: string, where: any = {}): Promise<{ key: string; count: number }[]> {
  const rows = (await model.findAll({ attributes: [column, [sequelize.fn('COUNT', sequelize.col('*')), 'n']], where, group: [column], raw: true })) as any[];
  return rows.map((r) => ({ key: r[column], count: Number(r.n) }));
}
/** SUM of a numeric column (0 when there are no rows). */
export async function sumOf(model: Mdl, column: string, where: any = {}): Promise<number> {
  const r = (await model.findOne({ attributes: [[sequelize.fn('COALESCE', sequelize.fn('SUM', sequelize.col(column)), 0), 's']], where, raw: true })) as any;
  return Number(r?.s ?? 0);
}
/** Attach `categories` ({id,name,slug}[]) to plain business objects with one extra query. */
export async function withCategories<T extends { id: string }>(businesses: T[]): Promise<(T & { categories: { id: string; name: string; slug: string }[] })[]> {
  if (!businesses.length) return [];
  const rows = (await sequelize.query(
    'SELECT bc."A" AS "businessId", c.id, c.name, c.slug FROM "_BusinessToCategory" bc JOIN "Category" c ON c.id = bc."B" WHERE bc."A" IN (:ids) ORDER BY c."sortOrder"',
    { replacements: { ids: businesses.map((b) => b.id) }, type: QueryTypes.SELECT },
  )) as { businessId: string; id: string; name: string; slug: string }[];
  const byBiz = new Map<string, { id: string; name: string; slug: string }[]>();
  for (const r of rows) { const l = byBiz.get(r.businessId) ?? []; l.push({ id: r.id, name: r.name, slug: r.slug }); byBiz.set(r.businessId, l); }
  return businesses.map((b) => ({ ...b, categories: byBiz.get(b.id) ?? [] }));
}
/** SQL fragment helpers for relation filters (Sequelize has no "some" operator). Values are escaped by Sequelize. */
export const esc = (v: string) => sequelize.escape(v);
export const lit = (sql: string) => sequelize.literal(sql);
export const closeDb = () => sequelize.close();
/** Recompute a business's average rating and review count from its reviews (call inside the review write's transaction). */
export async function recalcRating(businessId: string, transaction?: Transaction) {
  const [agg] = (await Review.findAll({ where: { businessId }, attributes: [[sequelize.fn('AVG', sequelize.col('rating')), 'avg'], [sequelize.fn('COUNT', sequelize.col('id')), 'n']], raw: true, transaction })) as any[];
  await Business.update({ ratingAvg: Number(agg?.avg ?? 0), ratingCount: Number(agg?.n ?? 0) }, { where: { id: businessId }, transaction });
}
/** count() that always returns a number (Sequelize's typing also allows grouped results). */
export const countOf = async (model: Mdl, options: any = {}): Promise<number> => Number(await model.count(options));
