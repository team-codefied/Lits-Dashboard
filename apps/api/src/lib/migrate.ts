import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { QueryTypes, sequelize } from './db.js';

/** Folder of numbered .sql files (works from src/ with tsx and from dist/src/ when compiled). */
async function migrationsDir() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const rel of ['../../db/migrations', '../../../db/migrations']) {
    const dir = path.resolve(here, rel);
    try { await fs.access(dir); return dir; } catch { /* try next */ }
  }
  throw new Error('db/migrations folder not found');
}

/**
 * Applies any db/migrations/*.sql file that has not been applied yet, in name order.
 * An existing database that was created before this runner existed (it already has the "User" table) is
 * recognised and baselined: 0001_init.sql is recorded as applied without being run again.
 */
export async function migrate(log: (m: string) => void = console.log) {
  await sequelize.query('CREATE TABLE IF NOT EXISTS lits_migrations (name TEXT PRIMARY KEY, "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  const done = new Set(((await sequelize.query('SELECT name FROM lits_migrations', { type: QueryTypes.SELECT })) as { name: string }[]).map((r) => r.name));
  const dir = await migrationsDir();
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const hasTables = ((await sequelize.query(`SELECT to_regclass('"User"') AS t`, { type: QueryTypes.SELECT })) as { t: string | null }[])[0]?.t != null;
  for (const f of files) {
    if (done.has(f)) continue;
    if (f === '0001_init.sql' && hasTables) {
      await sequelize.query('INSERT INTO lits_migrations (name) VALUES (:f)', { replacements: { f } });
      log(`baseline  ${f} (database already has these tables)`);
      continue;
    }
    const sql = await fs.readFile(path.join(dir, f), 'utf8');
    await sequelize.transaction(async (t) => {
      await sequelize.query(sql, { transaction: t });
      await sequelize.query('INSERT INTO lits_migrations (name) VALUES (:f)', { replacements: { f }, transaction: t });
    });
    log(`applied   ${f}`);
  }
  log('database is up to date');
}
