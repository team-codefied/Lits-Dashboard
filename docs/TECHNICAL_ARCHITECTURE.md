# Technical Architecture

- **Monorepo (pnpm workspaces):** `apps/api`, `apps/web`, `packages/shared`.
- **API:** Fastify 5 (cors, helmet, rate-limit, jwt, multipart), Sequelize 6 (PostgreSQL via `pg`, SQL migrations in `apps/api/db/migrations`), Zod 4, Vitest. TypeScript ESM.
- **Web:** Astro 7 static output. Website pages are static; `/app` and `/admin` are client-only SolidJS islands with a hash router and separate sessions (`lits.app.session`, `lits.admin.session`). Tailwind v4, lucide-solid, Leaflet, hand-rolled SVG charts.
- **Mobile:** Capacitor wraps the `/app` bundle (`pnpm --filter @lits/web build:mobile` → `dist-mobile`). Android origin `https://localhost`, iOS `capacitor://localhost`.
- **Frontend rule:** no React/Next anywhere in the project.
- **Services:** email, storage, notifications and audit are adapters in `apps/api/src/lib/services.ts`.
- **Config:** `.env.example` in each app; env validated with Zod at startup.
