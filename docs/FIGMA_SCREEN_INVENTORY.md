# Figma Screen Inventory

Source: exported screens in `Design/` (the Figma link could not be opened directly; the exported images were used).

## Mobile (14 screens) → `apps/web/src/app`
| Screen | Implemented as | Status |
|---|---|---|
| Industrial Warehouse Splash | `auth.tsx` Splash | Built |
| Role Selection | `auth.tsx` RoleSelect | Built |
| Authentication Flow | Register, Verify (OTP), Login, Forgot | Built; social buttons disabled "Coming soon" |
| Local Supplier Marketplace (home) | `buyer.tsx` Home | Built |
| Industrial Supplies Marketplace (products) | `buyer.tsx` Products | Built |
| Twin & Earth Cable Product Detail | `buyer.tsx` ProductDetail | Built |
| London Supplier Map | `map.tsx` + Suppliers | Built (Leaflet/OSM) |
| Rexel UK Supplier Profile | `buyer.tsx` SupplierProfile | Built |
| Enquiry List | `shared.tsx` Enquiries / EnquiryDetail | Built |
| Supplier Enquiries Dashboard | same, Received tab | Built |
| Supplier Dashboard | `business.tsx` Dashboard | Built |
| Mobile Analytics Dashboard | `business.tsx` Analytics | Built |
| Marketplace Profile | `shared.tsx` Profile | Built |
| Community Learn Supplier Hub | none | Deferred |

## Website (6 screens) → `apps/web/src/pages`
About, Features, For Customers, How It Works, For Tradespeople (2 variants) → all built. Home page and legal/contact pages added.

## Admin dashboard (1 design) → `apps/web/src/admin`
The single dashboard design informed the layout. Implemented modules: Dashboard, Users, Verification, Businesses, Listings, Enquiries, Orders, Categories, Reviews, Broadcast, Pre-registrations, Audit log.
