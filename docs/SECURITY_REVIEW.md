# Security Review

**Implemented:** bcrypt password hashing; short-lived JWT + rotating hashed refresh tokens; role re-checked from DB each request; blocked users' tokens revoked; hashed OTPs (10 min, 5 attempts); rate limits (stricter on auth); helmet; CORS allow-list; Zod validation on all inputs; ownership checks (404 on foreign IDs); upload magic-byte validation and size limit; private verification documents; audit log of admin actions; seed refuses in production.

**Gaps / to do before production:** no CSRF concerns (bearer tokens) but tokens are in localStorage (XSS exposure; consider httpOnly cookies); no 2FA; local-disk file storage; no malware scanning of uploads; no external security audit or dependency audit run; email delivery unverified, so password reset is not proven in production; set strong `JWT_SECRET` and HTTPS.
