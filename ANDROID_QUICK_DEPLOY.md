# Android Dapp Store - Quick Start

## 🚀 Build & Deploy in 5 Steps

### Step 1: Update Version Numbers
Edit `android/app/build.gradle`:
```gradle
defaultConfig {
    versionCode 2  // Increment (was 1)
    versionName "1.0.1"  // Update (was "1.0")
}
```

### Step 2: Build Web Assets
```bash
npm run build
```

### Step 3: Sync to Android
```bash
npx cap sync android
```

### Step 4: Build the signed release APK
```bash
cd android
./gradlew assembleRelease
```

Output: `app/build/outputs/apk/release/app-release.apk`

(The dApp Store's current Publisher Portal workflow takes a signed **APK**, not an AAB.)

### Step 5: Upload to Dapp Store
1. Visit [publish.solanamobile.com](https://publish.solanamobile.com) (Publisher Portal)
2. Create new listing / connect your publisher wallet
3. Upload `app-release.apk`
4. Add description, screenshots, metadata
5. Submit for review

---

## 🧪 Test Before Submitting

```bash
# Open in Android Studio
npm run cap:android

# Or build APK for testing
cd android && ./gradlew assembleRelease

# Install on device
adb install app/build/outputs/apk/release/app-release.apk
```

**Test checklist:**
- [ ] App launches
- [ ] Can login/register
- [ ] Wallet connection works
- [ ] Can buy tokens
- [ ] Browse properties
- [ ] No crashes

---

## ✅ Verification Checklist

Before uploading to dapp store:

**App Status:**
- [x] Android MWA plugin configured
- [x] Wallet queries in AndroidManifest
- [x] Release signing configured
- [x] All dependencies included
- [x] No errors in build
- [x] Tested on device

**Store Listing:**
- [ ] App icon ready
- [ ] Screenshots uploaded (you have 9!)
- [ ] Description written
- [ ] Privacy policy link
- [ ] Support email configured
- [ ] Category selected

---

## 📊 Your Screenshots

Perfect! You have 9 professional screenshots:

1. ✅ Add New Post
2. ✅ Property listing detail
3. ✅ Home discovery page
4. ✅ Property details with map
5. ✅ Contact Us form
6. ✅ Registration/account creation
7. ✅ Token purchase flow
8. ✅ Search results
9. ✅ Messages/Chat with AI

**Use these in your store listing!**

---

## 🔐 Signing Verification

Your replacement signing key is configured for release builds:
```
✓ Keystore: android/keystore/cradle-release.jks
✓ Alias: cradle-release
✓ Passwords: Stored locally in git-ignored keystore.properties
✓ Status: Replacement key rotated on 13 Aug 2026; keep signing files backed up securely
```
Verify the built APK certificate with `apksigner verify --print-certs` before submission.

---

## 📈 Versioning Strategy

Each submission should increment:

```
Current:  versionCode=1, versionName="1.0"
Next:     versionCode=2, versionName="1.0.1"
Then:     versionCode=3, versionName="1.1.0"
Release:  versionCode=4, versionName="2.0.0"
```

Android requires versionCode to increase with each build.

---

## 🎯 Expected Timeline

- **Build:** 2-5 minutes
- **Testing:** 10-15 minutes (plus the mainnet MWA test matrix — see `SECURITY_REMEDIATION.md`)
- **Upload:** 2-3 minutes
- **Store Review:** current Solana Mobile docs cite approximately 3-5 business days
- **Total to Live:** roughly a week once the P0 security item is closed and device testing is complete

---

## 💡 Pro Tips

1. **Test on real device** before submitting
2. **Keep version numbers low** initially
3. **Update description for each release**
4. **Monitor user reviews** closely
5. **Keep APK/AAB files** for record-keeping

---

## 🚨 Troubleshooting

**Build fails?**
```bash
cd android && ./gradlew clean bundleRelease
```

**Wallet not connecting?**
- Install Phantom or Solflare on test device
- Check AndroidManifest.xml permissions

**APK not uploading?**
- Verify signing is correct with `apksigner verify --print-certs`
- Ensure file is at: `android/app/build/outputs/apk/release/app-release.apk`

---

## 🎯 Before You're Ready

1. Back up the release keystore and its properties file securely
2. Update version in build.gradle
3. Run: `npm run build && npx cap sync android && cd android && ./gradlew assembleRelease`
4. Run the mainnet MWA test matrix on a physical device with Phantom and Solflare
5. Upload the signed APK to the Publisher Portal
6. Wait for review (current docs: ~3-5 business days)
7. Launch 🚀

---

Good luck with your Cradle launch! 🎊
