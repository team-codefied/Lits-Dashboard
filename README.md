# LITS — Local Intelligent Trade Search (Beta)

Monorepo: `apps/api` (Fastify, Sequelize, PostgreSQL), `apps/web` (Astro + SolidJS + Tailwind: website, `/app` mobile app, `/admin` console, Capacitor), `packages/shared` (Zod schemas).

## Run locally
```powershell
npm install
npm run build -w @lits/shared
npm run db:start      # embedded PostgreSQL on port 5433 (keep running)
npm run db:migrate
npm run db:seed
npm run dev:api       # http://localhost:4000  (health: /health)
npm run dev:web       # http://localhost:4321  (/app, /admin)
```
Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example` to `apps/web/.env`.

## Test
```powershell
npm test              # API integration tests against the lits_test database
```

## Build
```powershell
npm run build
npm run build:mobile -w @lits/web   # bundle for Capacitor
```
Android: install JDK and Android SDK, then `npx cap sync android` and `npx cap open android` from `apps/web`. iOS needs macOS (`npx cap sync ios`). Add `https://localhost` and `capacitor://localhost` to `CORS_ORIGINS`.

## Accounts
Seeded accounts use password `Password123` (see PROGRESS.md). The seed refuses to run in production.

## Status
See [PROGRESS.md](PROGRESS.md) for what is verified, what is missing and known limitations. Email is console-only, and push, payments and social login are not implemented.
