// Website + admin only (no /app mobile bundle). Used by Vercel; works on Windows too.
import { spawnSync } from 'node:child_process';
const r = spawnSync('npx', ['astro', 'build'], { stdio: 'inherit', shell: true, env: { ...process.env, WEB_ONLY: '1' } });
process.exit(r.status ?? 1);
