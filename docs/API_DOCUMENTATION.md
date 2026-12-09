# API Documentation

Base: `/api/v1` (health: `/health`). JSON; errors `{ error: { code, message, fields? } }`. Auth: `Authorization: Bearer <accessToken>`. Lists are paginated (`page`, `pageSize`).

**Auth:** POST `/auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`, `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/logout`.

**Public:** GET `/categories`, `/businesses`, `/businesses/:id`, `/businesses/:id/reviews`, `/products`, `/products/brands`, `/products/:id`; POST `/pre-register`.

**Me:** GET/PATCH `/me`; POST `/me/password`; GET `/notifications`, POST `/notifications/read-all`, `/notifications/:id/read`; GET `/me/saved`, `/me/saved/ids`, POST `/me/saved`; GET/POST `/me/verification`; POST `/businesses/:id/reviews`.

**Enquiries:** POST `/enquiries`; GET `/enquiries?as=buyer|business`, `/enquiries/:id`; POST `/enquiries/:id/messages`, `/enquiries/:id/quotations`; PATCH `/enquiries/:id/status`; POST `/quotations/:id/respond`.

**Business:** GET/PATCH `/business/me`; `/business/products` CRUD; GET `/orders`; PATCH `/orders/:id/status`; GET `/business/analytics?days=`.

**Uploads:** POST `/uploads?purpose=image|document` (JPEG/PNG/WebP/PDF, 5MB, magic-byte checked); GET `/files/:id` (documents: owner/admin only).

**Admin (ADMIN only):** `/admin/stats`, `/admin/users`, `/admin/verifications` (+ `/:id/decision`), `/admin/businesses`, `/admin/products` (+ `/:id/status`), `/admin/enquiries`, `/admin/orders`, `/admin/categories` (POST/PATCH/DELETE), `/admin/reviews`, POST `/admin/notifications`, `/admin/audit`, `/admin/pre-registrations`.

Request schemas live in `packages/shared/src/index.ts` (Zod), shared by API and clients.
