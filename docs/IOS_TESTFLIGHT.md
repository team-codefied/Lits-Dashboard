# iPhone app: TestFlight

## Needed
- A Mac with the latest Xcode and Node 22 or newer.
- An Apple Developer account with access to App Store Connect.

## Get the code and open Xcode
```bash
git clone git@github.com:team-codefied/Lits-website.git
cd Lits-website
npm install -g pnpm@12.23.0
pnpm install
pnpm --filter @lits/web ios
```
The last command builds the app against `https://lits-backend.codefied.online`, syncs the Xcode project and opens it.

## Upload
1. In App Store Connect create the app with bundle ID `com.litsapp.app` (first time only).
2. In Xcode, select the **App** target, then **Signing & Capabilities**, and pick your team.
3. Choose **Any iOS Device** as the destination.
4. **Product → Archive**, then **Distribute App → App Store Connect**.
5. In App Store Connect open **TestFlight** and add testers.

For each later upload, raise **Build** (General tab) by one.

## Check on a real iPhone
- Headers clear the notch or Dynamic Island, and the bottom menu clears the home indicator.
- The clock and battery are readable on dark and light screens.
- "Use my location" and photo upload ask for permission and work.

## Account deletion
Apple requires apps with sign-up to let users delete their account in the app. It is under **Profile → Delete account** and asks for the password. Mention this in the App Review notes and give the reviewer a test account.
