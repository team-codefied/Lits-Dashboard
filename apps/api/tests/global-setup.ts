import { execSync } from 'node:child_process';

export default function setup() {
  const env = { ...process.env, DATABASE_URL: 'postgresql://lits:lits@localhost:5433/lits_test', NODE_ENV: 'test' };
  execSync('npx tsx scripts/migrate.ts', { env, stdio: 'pipe' });
  execSync('npx tsx db/seed.ts', { env, stdio: 'pipe' });
}
