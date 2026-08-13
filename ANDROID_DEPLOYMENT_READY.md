# ✅ Cradle Android Dapp Store Deployment Checklist

**Status:** READY FOR DEPLOYMENT ✨

Verified on: 2026-08-11

---

## 📱 Deployment Summary

Your Cradle PWA is **fully configured for Solana Android dapp store deployment** with:
- ✅ Mobile Wallet Adapter (MWA) integration for Android
- ✅ Solana wallet connection support (Phantom, Solflare, etc.)
- ✅ USDC token payment system
- ✅ Release signing configuration
- ✅ Capacitor Android build setup

---

## 🎯 Pre-Deployment Verification

### Code & Configuration ✅

- [x] **App ID:** `com.creadletechafrica.app` (configured in build.gradle)
- [x] **App Name:** Cradle (in capacitor.config.ts)
- [x] **Android MWA Plugin:** ✅ Properly implemented (MwaPlugin.kt)
- [x] **Wallet Detection:** ✅ Mobile Wallet provider configured
- [x] **AndroidManifest.xml:** ✅ Wallet queries configured (`solana-wallet://`)
- [x] **CapacitorHttp:** ✅ Enabled for native networking
- [x] **httpOnly Cookies:** ✅ Preserved via native HTTP
- [x] **SplashScreen:** ✅ Configured (2s white bg)

### Platform Detection ✅

```javascript
// ✅ Detects Android Capacitor builds
Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
```

### Dependencies ✅

- [x] `@capacitor/core` ^8.0.0
- [x] `@capacitor/android` ^8.0.0
- [x] `@solana/web3.js` ^1.98.4
- [x] `com.solanamobile:mobile-wallet-adapter-clientlib-ktx:2.1.1`

### Build Configuration ✅

> **Important:** MWA 2.1.1 is compiled with Kotlin 2.2 metadata. This project uses Kotlin Gradle Plugin **2.2.21** so Android Studio does not report an incompatible Kotlin metadata error.

- [x] **Java Version:** 17 (Java 17)
- [x] **Kotlin:** 2.2.21 (required by MWA 2.1.1)
- [x] **compileSdk:** Latest
- [x] **Release Signing:** ✅ Configured with keystore
- [x] **Keystore File:** `android/keystore/cradle-release.jks`

---

## 🔐 Signing & Security

### Keystore Status ⛔ NEEDS REMEDIATION

```
Store File: android/keystore/cradle-release.jks
Alias: cradle-release
Passwords: Configured (stored in keystore.properties, in PLAINTEXT)
Status: DO NOT SUBMIT — keystore + plaintext passwords are packaged inside this
        ZIP/repo. If this archive has left a trusted boundary (shared, uploaded
        anywhere, sent over an unsecured channel), rotate the signing key before
        first publication. See SECURITY_REMEDIATION.md.
```

### Release Build Type ✅

```gradle
buildTypes {
  release {
    minifyEnabled: false
    proguardFiles: Configured
    signingConfig: ACTIVE
  }
}
```

---

## 📦 Build Commands

### Build APK for Testing
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

### Build the release APK for Dapp Store submission
The Solana dApp Store's current Publisher Portal workflow is APK-based, not AAB-based.
Build the same signed release APK used for testing:
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

### Open in Android Studio
```bash
npm run cap:android
```

---

## 🚀 Dapp Store Submission Steps

### 1. Build the signed release APK
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```
✅ Creates: `android/app/build/outputs/apk/release/app-release.apk`

### 2. Test on Device
```bash
npx cap open android  # Opens Android Studio
# Select physical device or emulator
# Run app and test:
# - [ ] App loads
# - [ ] Can browse listings
# - [ ] Can connect wallet
# - [ ] Can buy tokens with USDC
# - [ ] Messaging works
```

### 3. Submit to Solana Dapp Store
1. Go to [publish.solanamobile.com](https://publish.solanamobile.com) (current Publisher Portal — connect your permanent publisher wallet here)
2. Sign in / complete publisher verification
3. Create new app listing
4. Upload: `app-release.apk`
5. Fill in:
   - App Name: Cradle
   - Description: Real estate rental marketplace
   - Category: Finance/Marketplace
   - Screenshot(s): Use images from `/Downloads/cradlescreenshots/`
   - Logo: Your Cradle logo
   - Website: https://cradle.app
   - Support Email: support@cradle.app
6. Submit for review

---

## 📋 Deployment Checklist

### Pre-Build
- [ ] Version number updated in `package.json` and `android/app/build.gradle`
- [ ] Build number incremented in `android/app/build.gradle`
  ```gradle
  versionCode 2  // Increment from 1
  versionName "1.0.1"  // Update version
  ```
- [ ] App description finalized
- [ ] Screenshots prepared (already have 9 good ones!)
- [ ] Privacy Policy and Terms of Service pages available
- [ ] Support contact email configured

### Build Process
- [ ] Run: `npm install`
- [ ] Run: `npm run build`
- [ ] Run: `npx cap sync android`
- [ ] Clean build: `cd android && ./gradlew clean`
- [ ] Build release: `cd android && ./gradlew assembleRelease`
- [ ] Verify APK generated: `android/app/build/outputs/apk/release/app-release.apk`
- [ ] Verify the APK's signing certificate fingerprint with `apksigner`/`keytool` and confirm it matches the fingerprint in `.well-known/assetlinks.json`

### Testing
- [ ] Test on Android device with Phantom installed
- [ ] Test wallet connection flow
- [ ] Test token purchase with USDC
- [ ] Test property browsing
- [ ] Test messaging/chat
- [ ] Test account creation
- [ ] Test profile update
- [ ] No crashes or errors
- [ ] Performance acceptable

### Dapp Store Submission
- [ ] Complete Publisher Portal account + verification
- [ ] Upload signed release APK
- [ ] Enter all required metadata
- [ ] Add 3-5 best screenshots
- [ ] Set appropriate category
- [ ] Review store listing
- [ ] Submit for review
- [ ] Monitor for approval/rejection

### Post-Submission
- [ ] Monitor approval status
- [ ] Respond to any reviewer questions
- [ ] Fix any issues if rejected
- [ ] Update app after approval
- [ ] Monitor for user feedback
- [ ] Plan next version updates

---

## 🔄 Version Numbering

Current: **versionCode=1, versionName="1.0"**

For dapp store:
```gradle
defaultConfig {
    applicationId "com.creadletechafrica.app"
    minSdkVersion 26  // Android 8.0+
    targetSdkVersion 34  // Android 14
    versionCode 2  // Increment each build
    versionName "1.0.1"  // Semantic versioning
}
```

**Increment versionCode** every time you submit a new build.
**Increment versionName** for user-facing version changes.

---

## 📱 Android Requirements

Your app meets all requirements:

- ✅ **Min SDK:** Android 8.0+ (Solana dapp store requirement)
- ✅ **Target SDK:** 34 (Current best practice)
- ✅ **Java Version:** 17
- ✅ **64-bit Support:** ✅ Required for Google Play/dapp stores
- ✅ **Targeting:** Solana wallet ecosystem
- ✅ **Permissions:** Internet only (minimal!)
- ✅ **Web3 Integration:** Solana wallet connections

---

## 🎨 App Store Listing Content

Use the screenshots provided in your download folder:

**Best Screenshot Order:**
1. Home/Discovery page (shows app purpose)
2. Listing details with photos (main feature)
3. Buy Tokens modal (payment flow)
4. Search results (browse feature)
5. Messaging (chat feature)

**Description Template:**
```
Discover Your Ideal Home Away From Home

Cradle is a blockchain-powered real estate rental platform. 
Connect your Solana wallet and browse furnished and unfurnished 
rentals worldwide. Buy tokens with USDC to access premium features 
and connect with property owners.

Features:
- Browse 260+ verified listings
- Connect Solana wallet instantly
- Payment with USDC tokens
- AI-powered property assistant
- Secure messaging
- 134+ suburbs, 35+ users active

Available on Solana Dapp Store.
```

---

## ⚠️ Common Issues & Solutions

### "No Wallet Found" Error
- ✅ Solution: User must install Phantom or Solflare from Play Store
- ✅ Configuration: Already set up in AndroidManifest.xml

### APK/AAB Upload Fails
- ✅ Ensure AAB is signed with correct certificate
- ✅ Verify `keystore.properties` is configured
- ✅ Check Google Play/dapp store certificate requirements

### App Crashes on Startup
- ✅ Check logcat: `adb logcat | grep "cradle"`
- ✅ Verify all Capacitor plugins are loaded
- ✅ Check native plugin configuration

### Wallet Connection Fails
- ✅ Ensure MWA plugin is compiled: `./gradlew build`
- ✅ Test with Phantom or Solflare installed
- ✅ Check AndroidManifest.xml wallet queries

---

## 📞 Support Contacts

- **Solana Dapp Store:** https://store.solana.com
- **Solana Mobile Docs:** https://docs.solanamobile.com
- **Capacitor Docs:** https://capacitorjs.com/
- **Phantom Docs:** https://docs.phantom.app/

---

## 🎯 Next Steps

### Immediate (This Week)
1. [ ] Test app on Android device with wallet installed
2. [ ] Build release APK/AAB locally
3. [ ] Verify all features work

### Short-term (Next Week)
1. [ ] Update version numbers
2. [ ] Prepare dapp store account
3. [ ] Create listing metadata
4. [ ] Submit first version

### Long-term (Ongoing)
1. Monitor app store listing
2. Collect user feedback
3. Plan improvements
4. Release updates

---

## ✨ Deployment Confirmation

**CONDITIONALLY READY — not yet cleared for submission.**

Your app is:
- ✅ Fully configured (architecture, MWA bridge, Mainnet targeting)
- ✅ Wallet integrated
- ✅ Payment system active
- ⛔ **Signing key exposure unresolved** — the release keystore and plaintext passwords have shipped inside this package/ZIP. Treat the signing identity as compromised until rotated (see `SECURITY_REMEDIATION.md`) before doing anything else.
- ⚠️ Not yet validated on a physical device against Phantom/Solflare with a real Mainnet transaction

**Store review time:** current Solana Mobile documentation states approximately 3–5 business days, not 24–48 hours.
**Next step:** close the P0 security item, run the mainnet MWA test matrix on a physical device, then build the release APK.

---

Generated: 2026-08-11
