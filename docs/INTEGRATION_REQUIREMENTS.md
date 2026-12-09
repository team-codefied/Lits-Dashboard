# Integration Requirements

| Integration | Needed? | Status | Notes |
|---|---|---|---|
| PostgreSQL | Yes | Working | embedded-postgres for dev (port 5433); any Postgres via `DATABASE_URL` in production |
| Auth | Yes | Working | JWT access + rotating refresh tokens, bcrypt |
| File storage | Yes | Local disk only | Adapter in `services.ts`; S3 adapter not implemented |
| Email | Yes | Console provider only | `EMAIL_PROVIDER=resend` adapter exists but is untested; needs `RESEND_API_KEY` and a verified sender domain. Nothing is delivered with the console provider; dev OTP is returned as `devCode` outside production |
| Push notifications | Yes for mobile | Not implemented | Needs FCM/APNs credentials and a Capacitor push plugin |
| Maps | Yes | Working | Leaflet + CARTO/OSM tiles, no key. Check tile provider terms before launch |
| Geolocation | Yes | Browser API; `@capacitor/geolocation` installed | |
| Payments | No | Out of scope | No payment screens in the designs |
| Social login | Shown in design | Disabled | Needs Google/Apple/Microsoft credentials |

Missing credentials are documented, never faked.
