// Starts a real local PostgreSQL server (embedded-postgres binaries) for development
// when Docker / a system Postgres is not available. Data persists in ./.pgdata.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.cwd(), '.pgdata');
const port = Number(process.env.PGPORT ?? 5433);
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'lits',
  password: 'lits',
  port,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

if (!existsSync(path.join(dir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
for (const name of ['lits', 'lits_test']) {
  try { await pg.createDatabase(name); } catch { /* exists */ }
}
console.log(`PostgreSQL running on postgresql://lits:lits@localhost:${port}/lits`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
