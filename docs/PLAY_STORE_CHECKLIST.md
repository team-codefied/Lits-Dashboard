# LITS – Play Store release checklist

Prepared 16 December 2026. Tick in order.

## 1. Already checked (on a local copy, not the live server)
- [x] 34 automated tests pass
- [x] Data cleanup script runs: keeps categories and the real admin, removes the rest
- [x] Empty app: sign-up, email code, home, products, suppliers, enquiries, saved, notifications
- [x] Empty admin dashboard loads
- [x] In-app account deletion exists, plus a web page at `/delete-account`
- [x] Android target API is 37 (Google currently requires at least 36)
- [x] Sample company logos and photos are left out of the mobile build

Not yet tested on an empty database: supplier and tradesperson screens (adding a business and products, sending and answering an enquiry, orders).

## 2. Blockers – fix before uploading
- [ ] **Support email.** Set `CONTACT_EMAIL` in `apps/web/src/site.ts`. It is empty, so the website has no contact route.
- [ ] **Privacy policy.** Have it reviewed, and check it names the company and the support email.
- [ ] **Play Console account** (one-off fee). A personal account created after 13 November 2023 needs a closed test with 12 testers for 14 days in a row before release. Organisation accounts do not.
- [ ] **Upload key and signed bundle.** Google needs an `.aab`, not the debug `.apk`. In Android Studio: Build > Generate Signed App Bundle. Keep the key file and its passwords safe and out of Git.

## 3. Clean the live data (after the new code is deployed)
1. In the app, sign up with the email that will be the real admin, and verify it.
2. On the server, preview. Nothing changes:
   `cd /var/www/litsbackend`
   `pnpm exec tsx scripts/reset-data.ts --admin YOUR_EMAIL`
3. Check the database name and the counts. Every account except the admin will be deleted, including any real person who has signed up.
4. Run it for real by adding `--yes`.

A copy of the data is saved first in `backups/` on the server. It holds personal data, so delete it once you are sure.
Website pre-registrations are kept, apart from `@lits.test` ones.

- [ ] Cleanup done
- [ ] Sign in to the admin dashboard with the real admin

## 4. After the cleanup
- [ ] Create a **reviewer account** for Google (App content > App access). Use a password used nowhere else.
- [ ] Add a few **real** suppliers and products, with their permission. An empty marketplace risks rejection for having too little to do.
- [ ] Test on a real phone: all three roles, enquiry to order, password reset, location allow and deny, delete account.
- [ ] Do not use other companies' names or logos without written permission. The website's phone pictures show "Rexel UK", so do not reuse them in the store listing.

## 5. Store listing
- [ ] App name, short description (80 characters), full description
- [ ] Icon 512 x 512, feature graphic 1024 x 500, at least 2 phone screenshots
- [ ] Privacy policy URL: `https://<your-site>/legal/privacy`
- [ ] Account deletion URL: `https://<your-site>/delete-account`

## 6. Play Console forms
- [ ] Data safety. The app collects: name, email, phone, city, location, photos and documents, messages. Data is encrypted in transit and users can delete it. Check the answers against the privacy policy.
- [ ] Content rating, target audience (adults), ads (none), app category (Business)

## 7. Release
- [ ] Build the signed bundle against the live API (`PUBLIC_API_URL=https://lits-backend.codefied.online`)
- [ ] Raise `versionCode` for every new upload
- [ ] Internal test, then closed test, then production
- [ ] Turn on regular database backups on the server
