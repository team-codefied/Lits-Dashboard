// Creates / updates the database tables: npm run db:migrate. Safe to run any time (it only applies what is missing).
import { closeDb } from '../src/lib/db.js';
import { migrate } from '../src/lib/migrate.js';

try { await migrate(); } finally { await closeDb(); }
