# Database Schema

Source of truth: `apps/api/prisma/schema.prisma`; migration `20261209194909_init`. UTF-8 cluster.

**Enums:** Role, UserStatus, VerificationStatus, ProductStatus, EnquiryStatus, QuotationStatus, OrderStatus.

**Models:** User, OtpCode, RefreshToken, Category, Business, Product, Enquiry, EnquiryItem, EnquiryMessage, Quotation, Order, Review, SavedItem, Notification, MediaAsset, Verification, VerificationDocument, AuditLog, PreRegistration.

Key relations: User 1–1 Business (owner); Business 1–N Product; Enquiry links customer User, Business, items, messages, quotations; accepted Quotation creates an Order; Verification 1–N VerificationDocument → MediaAsset.

Commands: `npm run db:migrate`, `npm run db:seed` (refuses in production).
