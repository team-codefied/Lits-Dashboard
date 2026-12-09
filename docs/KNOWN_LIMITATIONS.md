# Known Limitations

- Email is console-only; nothing is delivered. OTP is returned as `devCode` outside production (UI shows a "Development mode" notice). Resend adapter untested.
- Push notifications, S3 storage, payments, social login, 2FA not implemented.
- No APK/AAB built (no JDK/Android SDK in the dev environment). iOS requires macOS; `cap sync ios` fails on Windows.
- Legal pages and contact email are placeholders. Product images are placeholders. Website photography and phone mockups are CSS stand-ins.
- Learn/Community hub, gallery, offers, events, inventory, support, admin settings deferred.
- Admin dashboard "Users by role" excludes admins. Verification buttons remain visible after a decision.
- No Playwright E2E suite; responsive checks partial at 1024/1366 px.
- Embedded PostgreSQL is for development; use managed Postgres in production.
