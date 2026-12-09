# Roles & Permissions

Enforced server-side by `app.auth(roles)`, which reloads the user from the database on every request (the token role is never trusted). Blocked/suspended users are rejected and their refresh tokens revoked.

| Capability | Customer | Tradesperson | Supplier/Retailer | Admin |
|---|---|---|---|---|
| Browse public data | ✔ | ✔ | ✔ | ✔ |
| Send enquiries, accept quotes, review | ✔ | ✔ | – | – |
| Receive enquiries, quote, manage products/orders | – | – | ✔ (own only) | – |
| Upload verification documents | – | ✔ | ✔ | – |
| View private documents | owner | owner | owner | ✔ |
| `/admin/*` | – | – | – | ✔ |

Ownership checks return 404 for other users' enquiries, products, orders and files (tested). Admins cannot block themselves or other admins. Owners cannot self-approve products.
