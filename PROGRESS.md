# LITS Beta — Progress (honest status)

Last updated: 2026-12-10. Usage limit was reached mid-build, so documentation is incomplete.

## Done and verified
- **API** (Fastify + Prisma + PostgreSQL via embedded-postgres): auth with email OTP, refresh rotation, password reset, RBAC checked against the DB role, enquiries → quotations → orders, products with approval, uploads (magic-byte checked, private documents), notifications, saved items, reviews, analytics, full admin API with audit log. `tsc` clean; 28/28 integration tests pass against the real `lits_test` database.
- **Public website** (Astro): 12 pages build, SEO metadata and sitemap, working pre-registration form (stored in DB). No horizontal overflow at 360/390/768 px (checked).
- **Mobile app** (SolidJS SPA at `/app`): customer and supplier journeys exercised in a browser with seeded accounts (login, home, products, suppliers, enquiries, saved, orders, profile, dashboard, analytics, my products, business profile). No console errors.
- **Admin dashboard** (`/admin`): admin-only login (non-admin rejected, tested), dashboard with real stats and charts, users (block/unblock), verification queue (approval tested end to end), businesses, listings, enquiries, orders, categories CRUD, reviews, broadcast, audit log, pre-registrations. All modules render with real data.
- **Capacitor**: config, Android platform added, `npm run build:mobile` works.

## Not done / not verified
- **Debug APK built** (`LITS-debug.apk`, Android, JDK 21 + Android SDK). Not installed or run on a device/emulator yet. It talks to the API at `http://192.168.100.20:4000` (cleartext), so the phone must be on the same Wi-Fi and the API running. No release AAB/signing.
- **iOS**: platform folder created but `cap sync ios` fails on Windows (symlink EPERM). Needs macOS. No iOS build or TestFlight claimed.
- Responsive checks at 1024 and 1366 px were only partly run (admin overflow 0 at 1366; app/admin pages not visually reviewed at every width).
- No browser E2E suite (Playwright); only API integration tests plus manual browser walk-throughs.
- Tradesperson and new-user registration flows in the UI were not walked through in a browser (covered by API tests only).
- ESLint/Prettier and Dockerfile not added.

## Docs
All required files are now in `docs/` (including `HANDOVER_AND_ACCEPTANCE.md`).

## Known limitations (to carry into docs/KNOWN_LIMITATIONS.md)
- Email uses a console provider; nothing is delivered. In non-production the OTP is returned as `devCode`. Resend adapter exists but is untested (needs a key).
- Push notifications, S3 storage, payments and social login are not implemented.
- Local-disk file storage only.
- Legal pages, contact email, product images, website photography and phone mockups are placeholders.
- Offers, events, inventory, content hub, support, 2FA, shipping/payment methods are deferred.
- React exists in `node_modules` only as a peer dependency of Prisma CLI tooling; it is not used or bundled.
- Verification approval button stays visible after a decision (cosmetic).

## Test accounts (password `Password123`)
admin@lits.test, rexel@lits.test, cityelectrical@lits.test, cef@lits.test, edmundson@lits.test, toolstation@lits.test, wolseley@lits.test, trade@lits.test, customer@lits.test, sarah@lits.test, pending@lits.test

