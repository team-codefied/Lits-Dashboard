// Development seed. Refuses to run in production. All test accounts share the password below.
import bcrypt from 'bcryptjs';
import { AuditLog, Business, Category, Enquiry, EnquiryItem, EnquiryMessage, MediaAsset, Notification, Order, OtpCode, PreRegistration, Product, Quotation, RefreshToken, Review, SavedItem, User, Verification, VerificationDocument, closeDb, plain, sequelize, tx } from '../src/lib/db.js';
import { migrate } from '../src/lib/migrate.js';

if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed in production');
export const SEED_PASSWORD = 'Password123';
await migrate(() => {}); // make sure the tables exist (a no-op on an up-to-date database)
const hash = await bcrypt.hash(SEED_PASSWORD, 10);
const ago = (h: number) => new Date(Date.now() - h * 3600_000);

await tx(async (t) => {
  for (const m of [AuditLog, Notification, SavedItem, Review, Order, Quotation, EnquiryMessage, EnquiryItem, Enquiry, VerificationDocument, Verification, MediaAsset, Product, Business, OtpCode, RefreshToken, User, Category, PreRegistration]) {
    await m.destroy({ where: {}, transaction: t });
  }
});

const catDefs = [
  ['Cables & Wiring', 'cable'], ['Lighting', 'lightbulb'], ['Switches & Sockets', 'plug'], ['Consumer Units', 'layout-grid'],
  ['Tools & Equipment', 'wrench'], ['Safety', 'hard-hat'], ['Switchgear', 'zap'], ['Plumbing', 'droplets'], ['HVAC', 'fan'],
] as const;
const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cats: Record<string, string> = {};
for (const [i, [name, icon]] of catDefs.entries()) cats[name] = (await Category.create({ name, slug: slug(name), icon, sortOrder: i })).id;

const mkUser = (email: string, name: string, role: any, extra: object = {}): Promise<any> =>
  User.create({ email, name, role, passwordHash: hash, emailVerifiedAt: new Date(), phone: '+44 7700 900123', city: 'London', ...extra });

const admin = await mkUser('admin@lits.test', 'LITS Admin', 'ADMIN', { city: 'London' });

type S = { email: string; owner: string; name: string; type: 'SUPPLIER' | 'RETAILER'; tagline: string; city: string; addr: string; post: string; lat: number; lng: number; close: string; cats: string[]; verified: boolean; rating: number; count: number };
const suppliers: S[] = [
  { email: 'rexel@lits.test', owner: 'Rexel Manager', name: 'Rexel UK', type: 'SUPPLIER', tagline: 'Electrical Wholesaler & Supplier', city: 'Islington, London', addr: 'Unit 3, 250 Hornsey Rd', post: 'N7 6RA', lat: 51.5465, lng: -0.1058, close: '17:30', cats: ['Cables & Wiring', 'Lighting', 'Switches & Sockets', 'Consumer Units', 'Tools & Equipment', 'Switchgear'], verified: true, rating: 4.6, count: 89 },
  { email: 'cityelectrical@lits.test', owner: 'City Electrical Manager', name: 'City Electrical Wholesale', type: 'SUPPLIER', tagline: 'Trade counter for electricians', city: 'Camden, London', addr: '12 Camden Rd', post: 'NW1 9DP', lat: 51.5392, lng: -0.1426, close: '18:00', cats: ['Cables & Wiring', 'Lighting', 'Switches & Sockets'], verified: true, rating: 4.8, count: 124 },
  { email: 'cef@lits.test', owner: 'CEF Manager', name: 'CEF', type: 'SUPPLIER', tagline: 'City Electrical Factors', city: 'Hackney, London', addr: '88 Mare St', post: 'E8 4RT', lat: 51.5362, lng: -0.0553, close: '17:00', cats: ['Switches & Sockets', 'Tools & Equipment', 'Cables & Wiring'], verified: true, rating: 4.5, count: 76 },
  { email: 'edmundson@lits.test', owner: 'Edmundson Manager', name: 'Edmundson Electrical', type: 'SUPPLIER', tagline: 'Electrical products and solutions', city: 'Brixton, London', addr: '5 Coldharbour Ln', post: 'SW9 8PR', lat: 51.4613, lng: -0.1156, close: '17:30', cats: ['Consumer Units', 'Switchgear', 'Cables & Wiring'], verified: true, rating: 4.4, count: 62 },
  { email: 'toolstation@lits.test', owner: 'Toolstation Manager', name: 'Toolstation', type: 'RETAILER', tagline: 'Tools, trade supplies and more', city: 'Kensington, London', addr: '40 Warwick Rd', post: 'SW5 9UD', lat: 51.4902, lng: -0.1951, close: '20:00', cats: ['Tools & Equipment', 'Safety', 'Plumbing'], verified: true, rating: 4.7, count: 98 },
  { email: 'wolseley@lits.test', owner: 'Wolseley Manager', name: 'Wolseley', type: 'SUPPLIER', tagline: 'Plumbing, heating and cabling', city: 'Greenwich, London', addr: '2 Trafalgar Rd', post: 'SE10 9TS', lat: 51.4826, lng: -0.0077, close: '17:00', cats: ['Plumbing', 'HVAC', 'Cables & Wiring'], verified: false, rating: 4.6, count: 51 },
];
type P = [string, string, string, string, number, string, number, string, Record<string, string>];
const catalog: Record<string, P[]> = {
  'Cables & Wiring': [
    ['Twin & Earth Cable', '2.5mm – 100m | Grey', 'TE-25-100', 'Nexans', 45, 'roll', 120, 'High quality Twin & Earth cable, suitable for general fixed wiring in domestic, commercial and industrial installations. 2.5mm conductor with durable PVC insulation and grey outer sheath. Ideal for power, lighting and socket circuits.', { Size: '2.5mm', Length: '100m', Type: 'Twin & Earth', Colour: 'Grey', Brand: 'Nexans' }],
    ['Cat6 Network Cable', '305m – Blue', 'C6-305-BL', 'Excel', 54, 'box', 40, 'Cat6 U/UTP solid copper network cable for structured cabling.', { Length: '305m', Colour: 'Blue', Type: 'Cat6 U/UTP' }],
    ['SWA Armoured Cable', '3 Core 2.5mm – 50m', 'SWA-3C-50', 'Prysmian', 98.5, 'drum', 18, 'Steel wire armoured cable for underground and outdoor supply.', { Cores: '3', Size: '2.5mm', Length: '50m' }],
  ],
  Lighting: [
    ['LED Downlight', '10W – 6500K', 'LD-10-65', 'Aurora', 12.5, 'piece', 300, 'Fire-rated, dimmable LED downlight with IP65 front face.', { Wattage: '10W', 'Colour temp': '6500K', IP: 'IP65' }],
    ['LED Batten', '5ft – 4000K', 'LB-5-40', 'Philips', 24.9, 'piece', 75, 'Slimline LED batten for commercial spaces.', { Length: '5ft', 'Colour temp': '4000K' }],
  ],
  'Switches & Sockets': [
    ['BG Double Socket', '13A – White', 'BG-DS-13W', 'British General', 6.75, 'piece', 500, 'Double switched socket outlet, 13A, white moulded.', { Rating: '13A', Colour: 'White', Gang: '2' }],
    ['MK 1-Gang Switch', '10A – Brushed Steel', 'MK-1G-BS', 'MK', 4.2, 'piece', 0, '1-gang 2-way switch in brushed steel.', { Rating: '10A', Finish: 'Brushed Steel' }],
  ],
  'Consumer Units': [
    ['Consumer Unit', '6 Way – Metal', 'CU-6W-M', 'Hager', 28, 'piece', 64, '6 way metal consumer unit, 18th Edition compliant.', { Ways: '6', Material: 'Metal' }],
    ['RCBO 32A', 'Type B – 30mA', 'RCBO-32B', 'Hager', 31.5, 'piece', 140, 'Single-module RCBO, 32A Type B, 30mA.', { Rating: '32A', Type: 'B', Sensitivity: '30mA' }],
  ],
  'Tools & Equipment': [
    ['Cordless Drill', '18V – Brushless', 'CD-18-BL', 'DeWalt', 89, 'piece', 36, '18V brushless combi drill with two batteries.', { Voltage: '18V', Motor: 'Brushless' }],
    ['Multimeter', 'True RMS', 'MM-TR-1', 'Fluke', 119, 'piece', 22, 'True RMS digital multimeter for electricians.', { Type: 'True RMS' }],
  ],
  Safety: [['Safety Helmet', 'Hi-vis – Yellow', 'SH-HV-Y', 'JSP', 9.5, 'piece', 200, 'Vented safety helmet, EN397 certified.', { Colour: 'Yellow' }]],
  Switchgear: [['Isolator Switch', '63A – 4 Pole', 'IS-63-4P', 'Schneider', 36, 'piece', 31, 'Rotary isolator switch in IP65 enclosure.', { Rating: '63A', Poles: '4' }]],
  Plumbing: [['Copper Pipe', '15mm – 3m', 'CP-15-3', 'Wednesbury', 14.8, 'piece', 90, 'Half-hard copper tube to EN1057.', { Diameter: '15mm', Length: '3m' }]],
  HVAC: [['Extractor Fan', '100mm – Timer', 'EF-100-T', 'Xpelair', 32, 'piece', 48, 'Bathroom extractor fan with overrun timer.', { Size: '100mm' }]],
};

const bizByName: Record<string, { id: string; ownerId: string }> = {};
const productIds: Record<string, string[]> = {};
for (const s of suppliers) {
  const u = await mkUser(s.email, s.owner, s.type, { city: s.city });
  const b: any = await Business.create({
    ...{
      ownerId: u.id, type: s.type, name: s.name, slug: slug(s.name), tagline: s.tagline, city: s.city, addressLine: s.addr, postcode: s.post, lat: s.lat, lng: s.lng, phone: '+44 20 7946 0000', website: `https://www.${slug(s.name)}.example`,
      description: `${s.name} supplies a comprehensive range of electrical products, solutions and services to tradespeople, contractors and businesses. With a strong local presence and expert team, we provide high-quality products, technical support and reliable delivery options.`,
      closesAt: s.close, openDays: 'Mon - Sat', services: ['Click & Collect', 'Local Delivery', 'Trade Counter', 'Technical Advice'],
      verification: s.verified ? 'VERIFIED' : 'PENDING', ratingAvg: s.rating, ratingCount: s.count,
    },
  });
  await b.setCategories(s.cats.map((c) => cats[c]!));
  bizByName[s.name] = { id: b.id, ownerId: u.id }; productIds[s.name] = [];
  for (const c of s.cats) for (const [name, subtitle, sku, brand, price, unit, stock, description, specs] of catalog[c] ?? []) {
    const p = await Product.create({
      ...{ businessId: b.id, categoryId: cats[c]!, name, subtitle, sku: `${sku}-${s.name.slice(0, 2).toUpperCase()}`, brand, price: +(price * (0.92 + Math.random() * 0.16)).toFixed(2), unit, stock, status: s.verified ? 'ACTIVE' : 'PENDING', description, specs, featured: sku.startsWith('TE-') || sku.startsWith('LD-') },
    });
    productIds[s.name]!.push(p.id);
  }
}

// Design imagery (cropped from the Figma mobile screens into apps/web/public/img/app, served by the web app and bundled in the APK).
const IMG = '/img/app/';
const brandImg: Record<string, { logo: string; cover?: string }> = {
  'Rexel UK': { logo: 'logo-rexel', cover: 'store-rexel' }, 'City Electrical Wholesale': { logo: 'logo-city-electrical', cover: 'store-city-electrical' },
  CEF: { logo: 'logo-cef', cover: 'store-cef' }, 'Edmundson Electrical': { logo: 'logo-edmundson' }, Toolstation: { logo: 'logo-toolstation' }, Wolseley: { logo: 'logo-wolseley' },
};
for (const [name, v] of Object.entries(brandImg)) {
  await Business.update({ logoUrl: `${IMG}${v.logo}.webp`, coverUrl: v.cover ? `${IMG}${v.cover}.webp` : null }, { where: { id: bizByName[name]!.id } });
}
const productImg: Record<string, string[]> = {
  'Twin & Earth Cable': ['p-twin-earth-lg', 'p-twin-earth-2', 'p-twin-earth-3', 'p-twin-earth-4'], 'BG Double Socket': ['p-socket'], 'LED Downlight': ['p-downlight'],
  'Consumer Unit': ['p-consumer-unit'], 'Cordless Drill': ['p-drill'], 'Cat6 Network Cable': ['p-cat6'],
};
// Photographed products are listed first (newest), one of each before any repeats, as in the design.
const base = Date.now() + 3_600_000; let pi = 0;
const designLead: Record<string, [string, number]> = {
  'Twin & Earth Cable': ['Rexel UK', 42.5], 'BG Double Socket': ['CEF', 3.2], 'LED Downlight': ['City Electrical Wholesale', 12.9],
  'Consumer Unit': ['Edmundson Electrical', 28.75], 'Cordless Drill': ['Toolstation', 89], 'Cat6 Network Cable': ['CEF', 54],
};
for (const [name, imgs] of Object.entries(productImg)) {
  // The design's Browse Products page shows each of these from a particular supplier at a particular price: list that one first.
  const [leadBiz, leadPrice] = designLead[name] ?? [];
  const rows = plain<any[]>(await Product.findAll({ where: { name }, attributes: ['id'], include: [{ model: Business, as: 'business', attributes: ['name'] }], order: [['id', 'ASC']] }))
    .sort((x: any, y: any) => Number(y.business.name === leadBiz) - Number(x.business.name === leadBiz));
  // Raw SQL: createdAt is a managed timestamp, and here it is set on purpose to order the listing.
  for (const [ri, r] of rows.entries()) {
    const price = ri === 0 && leadPrice && r.business.name === leadBiz ? leadPrice : null;
    await sequelize.query(`UPDATE "Product" SET "imageUrls" = ARRAY[:imgs]::text[], featured = true, "createdAt" = :created${price ? ', price = :price' : ''} WHERE id = :id`, { replacements: { imgs: imgs.map((i) => `${IMG}${i}.webp`), created: new Date(base - ri * 60_000 - pi * 1000), price, id: r.id } });
  }
  pi++;
}

// Tradesperson (also discoverable by customers) + customers
const tradie = await mkUser('trade@lits.test', 'James Carter', 'TRADESPERSON', { city: 'Manchester' });
const tb = await Business.create({ ...{ ownerId: tradie.id, type: 'TRADESPERSON', name: 'Carter Electrical Ltd', slug: 'carter-electrical', tagline: 'Domestic & commercial electrician', city: 'London', lat: 51.462, lng: -0.215, services: ['Rewires', 'EICR', 'Consumer unit upgrades'], tradeCategory: 'Electrical', verification: 'UNDER_REVIEW', description: 'NICEIC approved electrician covering Greater London.' } });
const john = await mkUser('customer@lits.test', 'John Doe', 'CUSTOMER', { avatarUrl: '/img/app/avatar-john.webp' });
const sarah = await mkUser('sarah@lits.test', 'Sarah Khan', 'CUSTOMER');
await mkUser('pending@lits.test', 'Pending Verify', 'CUSTOMER', { emailVerifiedAt: null });

// Enquiries across statuses
const rexel = bizByName['Rexel UK']!;
const mk = async (buyer: string, biz: { id: string; ownerId: string }, bizName: string, pidx: number, status: any, hrs: number, msg: string, reply?: string, quote?: number) => {
  const pid = productIds[bizName]![pidx]!;
  const p: any = await Product.findByPk(pid);
  const e = await Enquiry.create({ customerId: buyer, businessId: biz.id, subject: p.name, status, createdAt: ago(hrs) });
  await EnquiryItem.create({ enquiryId: e.id, productId: pid, quantity: 10 });
  await EnquiryMessage.create({ enquiryId: e.id, senderId: buyer, body: msg, createdAt: ago(hrs) });
  if (reply) await EnquiryMessage.create({ enquiryId: e.id, senderId: biz.ownerId, body: reply, createdAt: ago(hrs - 0.5) });
  if (quote) await Quotation.create({ enquiryId: e.id, amount: quote, note: 'Includes next-day delivery', validUntil: new Date(Date.now() + 7 * 864e5), status: status === 'COMPLETED' ? 'ACCEPTED' : 'SENT' });
  return e;
};
await mk(john.id, rexel, 'Rexel UK', 0, 'NEW', 0.2, 'Hi, could you please share the bulk pricing for 100 meters and the delivery timeline?');
await mk(sarah.id, rexel, 'Rexel UK', 1, 'IN_PROGRESS', 1, 'Can you confirm availability and what discounts you offer for larger quantities?', 'Checking stock now, will revert shortly.');
await mk(john.id, bizByName['CEF']!, 'CEF', 0, 'IN_PROGRESS', 1, 'Can you confirm if this is available in white and what discounts you offer for larger quantities?', 'Yes, in stock in white. Quotation to follow.');
await mk(john.id, bizByName['City Electrical Wholesale']!, 'City Electrical Wholesale', 3, 'REPLIED', 3, 'Need 50 downlights for a refit. Best price?', 'Quote attached.', 590);
const done = await mk(john.id, bizByName['Edmundson Electrical']!, 'Edmundson Electrical', 0, 'COMPLETED', 24, 'Need a 6 way consumer unit.', 'Quote attached.', 280);
const q: any = await Quotation.findOne({ where: { enquiryId: done.id } });
await Order.create({ enquiryId: done.id, quotationId: q.id, buyerId: john.id, businessId: bizByName['Edmundson Electrical']!.id, total: 280, status: 'PROCESSING', createdAt: ago(23) });
await mk(john.id, bizByName['Toolstation']!, 'Toolstation', 0, 'CLOSED', 48, 'Do you stock the 18V drill?', 'We will source from another supplier.');

// Demo history for Rexel UK (60 days of enquiries, quotes and orders from trade buyers around the UK), so the
// supplier dashboard and analytics have something to show. Deterministic, so every reseed gives the same numbers.
{
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const buyers = await Promise.all(([
    ['BuildPro Ltd', 'London'], ['CityBuild', 'London'], ['Contractors Direct', 'Manchester'], ['Wilson Electrical', 'Birmingham'],
    ['Raza Builders', 'Leeds'], ['Clark Installations', 'London'], ['Northern Sparks', 'Manchester'], ['Midlands Fit-Out', 'Birmingham'],
    ['Avon Electrical', 'Bristol'], ['Clyde Contracts', 'Glasgow'],
  ] as const).map(([name, city], i) => mkUser(`buyer${i + 1}@lits.test`, name, 'TRADESPERSON', { city })));
  const rexelProducts = productIds['Rexel UK']!;
  const weights = [0.38, 0.29, 0.22, 0.11]; // the first four products get most of the interest
  const pickProduct = () => { let r = rnd(), i = 0; while (i < weights.length - 1 && r > weights[i]!) { r -= weights[i]!; i++; } return rexelProducts[i % rexelProducts.length]!; };
  for (let d = 59; d >= 0; d--) {
    const n = Math.round(2 + (59 - d) / 40 + rnd() * 2); // gently rising, ~3 a day to ~4.5 a day
    for (let k = 0; k < n; k++) {
      const hrs = d * 24 + 6 + rnd() * 16;
      const buyer = buyers[Math.floor(rnd() ** 1.5 * buyers.length)]!; // earlier buyers (mostly London) enquire more
      const pid = pickProduct();
      const p: any = await Product.findByPk(pid, { attributes: ['name', 'price'] });
      const roll = rnd();
      const status = d < 2 ? (roll < 0.4 ? 'IN_PROGRESS' : roll < 0.75 ? 'REPLIED' : 'COMPLETED') : roll < 0.3 ? 'REPLIED' : roll < 0.55 ? 'COMPLETED' : roll < 0.8 ? 'CLOSED' : 'IN_PROGRESS';
      const qty = 2 + Math.floor(rnd() * 7);
      const e = await Enquiry.create({ customerId: buyer.id, businessId: rexel.id, subject: p.name, status, createdAt: ago(hrs) });
      await EnquiryItem.create({ enquiryId: e.id, productId: pid, quantity: qty });
      await EnquiryMessage.bulkCreate([{ enquiryId: e.id, senderId: buyer.id, body: `Hi, can you quote for ${qty} × ${p.name}?`, createdAt: ago(hrs) }, { enquiryId: e.id, senderId: rexel.ownerId, body: 'Thanks, quote to follow shortly.', createdAt: ago(hrs - 1) }]);
      if (status === 'REPLIED' || status === 'COMPLETED') {
        const amount = Math.round(Number(p.price) * qty * (0.9 + rnd() * 0.1) * 100) / 100;
        const quote = await Quotation.create({ enquiryId: e.id, amount, note: 'Includes next-day delivery', status: status === 'COMPLETED' ? 'ACCEPTED' : 'SENT', createdAt: ago(hrs - 2) });
        if (status === 'COMPLETED') {
          const age = hrs - 6, s = rnd();
          const ost = age < 48 ? 'PROCESSING' : s < 0.12 ? 'CANCELLED' : age < 120 ? 'SHIPPED' : 'DELIVERED';
          await Order.create({ enquiryId: e.id, quotationId: quote.id, buyerId: buyer.id, businessId: rexel.id, total: amount, status: ost, createdAt: ago(age) });
        }
      }
    }
  }
}

for (const [name, r, txt] of [['Rexel UK', 5, 'Great stock and helpful counter staff.'], ['City Electrical Wholesale', 5, 'Always the best prices in Camden.']] as const) {
  await Review.create({ businessId: bizByName[name]!.id, authorId: sarah.id, rating: r, body: txt });
}
await SavedItem.create({ userId: john.id, businessId: rexel.id });
await Verification.create({ userId: tradie.id, type: 'Identity + Trade', status: 'UNDER_REVIEW' });
await Notification.bulkCreate([
  { userId: rexel.ownerId, type: 'enquiry.new', title: 'New enquiry', body: 'John Doe: Twin & Earth Cable' },
  { userId: john.id, type: 'quotation.received', title: 'Quotation received', body: 'City Electrical Wholesale sent a quote of £590.00' },
]);
await PreRegistration.bulkCreate([{ email: 'early@example.com', audience: 'customer' }, { email: 'sparky@example.com', audience: 'tradesperson' }]);
await AuditLog.create({ actorId: admin.id, action: 'seed', entity: 'System' });

console.log('Seed complete. Test accounts (password "Password123"): admin@lits.test, rexel@lits.test, trade@lits.test, customer@lits.test');
await closeDb();
void tb;
