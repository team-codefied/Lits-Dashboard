import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'uk.co.lits.app',
  appName: 'LITS',
  webDir: 'dist-mobile',
  server: {
    androidScheme: 'https', // origin becomes https://localhost (allow it in the API CORS_ORIGINS)
    // For a debug build against a local API over plain http, set cleartext: true.
    cleartext: process.env.CAP_CLEARTEXT === '1',
  },
  // A debug build that calls a plain-http local API must allow mixed content, or the https://localhost WebView blocks every request.
  android: { allowMixedContent: process.env.CAP_CLEARTEXT === '1' },
  ios: { contentInset: 'always' },
};
export default config;
