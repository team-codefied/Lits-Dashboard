// Clears test data before launch. Keeps the categories and the real admin account(s).
//   preview only:   pnpm exec tsx scripts/reset-data.ts --admin you@yourdomain.com
//   really delete:  pnpm exec tsx scripts/reset-data.ts --admin you@yourdomain.com --yes
//   no new admin yet: use --keep-test-admin instead of --admin to keep the current @lits.test admin login.
// Every table is written to backups/ before anything is deleted.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  AuditLog, Business, BusinessCategory, Category, Enquiry, EnquiryItem, EnquiryMessage, MediaAsset, Notification, Op, Order,
  OtpCode, PreRegistration, Product, Quotation, RefreshToken, Review, SavedItem, User, Verification, VerificationDocument,
  closeDb, plain, sequelize, tx,
} from '../src/lib/db.js';
import { storage } from '../src/lib/services.js';

const args = process.argv.slice(2);
const apply = args.includes('--yes');
const adminEmail = args.includes('--admin') ? args[args.indexOf('--admin') + 1]?.trim().toLowerCase() : undefined;
const keepTestAdmin = args.includes('--keep-test-admin');
const isTest = (email: string) => email.toLowerCase().endsWith('@lits.test');

// Children before parents.
const content = [VerificationDocument, Verification, MediaAsset, Review, Order, Quotation, EnquiryMessage, EnquiryItem, Enquiry,
  SavedItem, Notification, Product, BusinessCategory, Business, OtpCode, RefreshToken, AuditLog];

async function main() {
  const url = new URL(sequelize.config.host ? `postgres://${sequelize.config.host}:${sequelize.config.port}/${sequelize.config.database}` : 'postgres://unknown');
  console.log(`Database: ${url.host}${url.pathname}`);

  const users = plain<any[]>(await User.findAll());
  const named = adminEmail ? users.find((u) => u.email.toLowerCase() === adminEmail) : undefined;
  if (adminEmail && !named) throw new Error('No account has that --admin email. Sign up with it in the app first.');
  if (named && (isTest(named.email) || !named.emailVerifiedAt)) throw new Error('The --admin account must be a real, verified email address.');

  const keep = users.filter((u) => u.id === named?.id || (u.role === 'ADMIN' && (keepTestAdmin || !isTest(u.email))));
  const keepIds = keep.map((u) => u.id);
  console.log(`Keeping ${keep.length} admin account(s): ${keep.map((u) => u.email).join(', ') || 'NONE'}`);
  console.log(`Keeping ${await Category.count()} categories`);
  console.log(`Deleting ${users.length - keep.length} user account(s)`);
  for (const m of content) console.log(`Deleting ${await m.count()} ${m.name}`);
  console.log(`Deleting ${await PreRegistration.count({ where: { email: { [Op.iLike]: '%@lits.test' } } })} test pre-registrations (real ones are kept)`);

  if (!apply) return console.log('\nPreview only, nothing changed. Add --yes to delete.');
  if (!keep.length) throw new Error('Nothing deleted: no real admin would be left. Add --admin your@email, or --keep-test-admin.');

  const dump: Record<string, unknown> = {};
  for (const m of [...content, User, Category, PreRegistration]) dump[m.name] = plain(await m.findAll());
  await fs.mkdir('backups', { recursive: true });
  const file = path.join('backups', `before-reset-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  await fs.writeFile(file, JSON.stringify(dump), { mode: 0o600 });
  console.log(`\nBackup written to ${file}`);

  const assets = plain<any[]>(await MediaAsset.findAll({ attributes: ['storageKey'] }));
  await tx(async (t) => {
    for (const m of content) await m.destroy({ where: {}, transaction: t });
    await PreRegistration.destroy({ where: { email: { [Op.iLike]: '%@lits.test' } }, transaction: t });
    await User.destroy({ where: { id: { [Op.notIn]: keepIds } }, transaction: t });
    if (named) await User.update({ role: 'ADMIN', status: 'ACTIVE' }, { where: { id: named.id }, transaction: t });
  });
  // Files go only after the database commit succeeded.
  for (const a of assets) await storage.remove(a.storageKey).catch(() => {});
  console.log('Done. Test data removed.');
}

try {
  await main();
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await closeDb();
}
