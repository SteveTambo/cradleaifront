import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.creadletechafrica.app",
  appName: "Cradle",
  webDir: "dist",
  server: {
    // Use https as the local WebView scheme on Android (instead of the
    // default http) so it matches the "secure" cookie flag your API sets
    // in production. iOS always uses capacitor://localhost regardless.
    androidScheme: "https",
  },
  plugins: {
    // CapacitorHttp routes fetch/XHR (including axios) through native
    // networking instead of the WebView's own network stack. This matters
    // here specifically because your API uses httpOnly cookies for auth
    // (see controllers/auth.controller.js) — WebViews on iOS/Android
    // increasingly block or drop third-party cookies for cross-origin
    // requests (your app runs from capacitor://localhost / https://localhost,
    // your API is on a different domain). Native networking doesn't have
    // that restriction, so login/session cookies keep working.
    CapacitorHttp: {
      enabled: true,
    },
    SplashScreen: {
      launchShowDuration: 2000, // ms shown on launch
      backgroundColor: "#ffffff", // match your splash.png background
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
  },
};

export default config;
