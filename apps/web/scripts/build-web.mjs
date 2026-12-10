// Website build used by Vercel (website, admin and the web app at /app); works on Windows too.
import { spawnSync } from 'node:child_process';
const r = spawnSync('npx', ['astro', 'build'], { stdio: 'inherit', shell: true, env: { ...process.env, WEB_ONLY: '1' } });
process.exit(r.status ?? 1);
