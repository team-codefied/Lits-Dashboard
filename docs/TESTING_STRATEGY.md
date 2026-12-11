# Testing Strategy

**Automated (28 tests, `pnpm test`):** Vitest via `app.inject` against the real `lits_test` PostgreSQL (migrations + seed run in global setup). Covers registration/OTP/refresh rotation, password reset, product approval, discovery and distance, enquiry → quote → order → notifications, ID-tampering (404), role 403s, forged JWT, admin stats, block/unblock, verification approval, uploads and private documents, pre-registration.

**Manual browser verification (done):** customer and supplier journeys in the mobile app, all admin modules, admin approval of a verification, non-admin rejection on admin login, horizontal-overflow checks at 360/390/768 px on website pages (and 1366 px admin).

**Not yet done:** Playwright E2E suite, visual review at 1024/1366 px for every page, UI registration flows for new users/tradespeople, device testing of the Capacitor build, load testing.
