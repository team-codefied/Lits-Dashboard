import { defineConfig } from 'astro/config';
import solid from '@astrojs/solid-js';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL ?? 'http://localhost:4321',
  output: 'static',
  integrations: [solid(), sitemap({ filter: (p) => !/\/(app|admin)\/?$/.test(p) })],
  vite: { plugins: [tailwindcss()] },
  build: { assets: 'assets' },
});
