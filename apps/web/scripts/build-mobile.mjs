// Packages the SolidJS app (src/pages/app) as the root of a Capacitor web bundle.
import { cpSync, rmSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
if (!existsSync('dist/app/index.html')) throw new Error('Run `astro build` first');
rmSync('dist-mobile', { recursive: true, force: true });
cpSync('dist', 'dist-mobile', { recursive: true });
copyFileSync('dist/app/index.html', 'dist-mobile/index.html');
// Demo imagery carrying other companies' names is for local seed data only; never ship it in the store build.
for (const f of readdirSync('dist-mobile/img/app')) if (/^(logo-|store-|avatar-john)/.test(f)) rmSync('dist-mobile/img/app/' + f);
console.log('dist-mobile ready (entry = /app)');
