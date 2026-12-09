# Technical Architecture

- **Monorepo (npm workspaces):** `apps/api`, `apps/web`, `packages/shared`.
- **API:** Fastify 5 (cors, helmet, rate-limit, jwt, multipart), Prisma 7 with `@prisma/adapter-pg`, Zod 4, Vitest. TypeScript ESM.
- **Web:** Astro 7 static output. Website pages are static; `/app` and `/admin` are client-only SolidJS islands with a hash router and separate sessions (`lits.app.session`, `lits.admin.session`). Tailwind v4, lucide-solid, Leaflet, hand-rolled SVG charts.
- **Mobile:** Capacitor wraps the `/app` bundle (`npm run build:mobile` → `dist-mobile`). Android origin `https://localhost`, iOS `capacitor://localhost`.
- **Frontend rule:** no React/Next in the app. React appears in `node_modules` only as a peer dependency of Prisma CLI tooling and is not bundled.
- **Services:** email, storage, notifications and audit are adapters in `apps/api/src/lib/services.ts`.
- **Config:** `.env.example` in each app; env validated with Zod at startup.
