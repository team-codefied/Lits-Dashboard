// Packages the SolidJS app (src/pages/app) as the root of a Capacitor web bundle.
import { cpSync, rmSync, copyFileSync, existsSync } from 'node:fs';
if (!existsSync('dist/app/index.html')) throw new Error('Run `astro build` first');
rmSync('dist-mobile', { recursive: true, force: true });
cpSync('dist', 'dist-mobile', { recursive: true });
copyFileSync('dist/app/index.html', 'dist-mobile/index.html');
console.log('dist-mobile ready (entry = /app)');
