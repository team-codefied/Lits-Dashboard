import { defineConfig } from 'astro/config';
import solid from '@astrojs/solid-js';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4321'),
  output: 'static',
  integrations: [solid(), sitemap({ filter: (p) => !/\/(app|admin|contact)\/?$/.test(p) })],
  vite: {
    plugins: [tailwindcss()],
    // Compile the shared Zod schemas from source, so the build never depends on a prebuilt dist/ or workspace symlink.
    resolve: { alias: { '@lits/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) } },
  },
  build: { assets: 'assets' },
});
