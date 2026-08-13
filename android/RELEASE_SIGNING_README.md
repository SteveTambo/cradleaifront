# Cradle — Release Signing & Solana dApp Store Publishing

## What's already done (in this package)

1. **Release keystore generated**: `android/keystore/cradle-release.jks`
   - Alias: `cradle-release`
   - Passwords: stored locally in `android/keystore.properties` (git-ignored) — back this up in a password manager immediately, it is not reproducible.
   - SHA-256 fingerprint: `53:A7:3A:C1:CE:75:1B:C6:7A:6D:BC:F2:7E:E7:A0:D8:93:CF:F8:49:2C:54:36:C4:C5:C7:17:AA:F2:89:2C:1C`
   - **Rotated on 13 Aug 2026** at the user's request — see `SECURITY_REMEDIATION.md`. This replaces a prior key that had been exposed in a shared ZIP. This assumes the old key was never used for a live dApp Store publication; if it turns out it was, don't roll this new key out as an update to that existing listing without first reading the "already published" guidance in `SECURITY_REMEDIATION.md`.
   - This is a **brand-new key, never used for Google Play** — required by the dApp Store's rules.
2. **`android/app/build.gradle`** now has a `signingConfigs.release` block that reads from `keystore.properties`, and `buildTypes.release` is wired to use it automatically.
3. **`android/keystore.properties`** holds the store/key passwords locally (already filled in for you) and is git-ignored.
4. **`.gitignore`** fixed so `*.jks`, `keystore.properties`, and the credentials file can never be committed.

## ⚠️ Do this immediately

- Move `android/keystore/cradle-release.jks` and `CREDENTIALS_DO_NOT_COMMIT.txt` out of this folder into a real backup (password manager, encrypted drive, etc.) — at least two places.
- If this key is ever lost, you cannot ship an update to this app under the same identity again, on Play Store or the dApp Store.
- Delete `CREDENTIALS_DO_NOT_COMMIT.txt` from disk once the passwords are safely stored elsewhere.

## Why I couldn't finish the build myself

Producing the actual signed `.apk` requires the Android SDK + Google's Maven repositories (`dl.google.com`) to resolve the Android Gradle Plugin and AndroidX. My sandbox has no Android SDK installed and no network access to Google's servers, so I can't run the final Gradle build here. Everything else (signing config, keystore, gitignore) is done — you just need to run the build on a machine with Android Studio / the SDK installed (yours, going by `local.properties`, already has it at `C:\Users\JacklineTambo\AppData\Local\Android\Sdk`).

## Steps to finish, on your machine

```bash
# 1. Build the web app and sync into the Android project
npm install
npm run cap:sync

# 2. Build the signed release APK
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

Since `keystore.properties` already points at the keystore and has the passwords filled in, this APK comes out **already signed** — no extra flags needed. Verify it if you want:

```bash
jarsigner -verify -verbose -certs app/build/outputs/apk/release/app-release.apk
```

## Publishing to the Solana dApp Store

The publishing CLI recently moved to a Publisher-Portal-backed flow (older `dapp-store init/create/validate/publish` tutorials are outdated).

```bash
mkdir cradle-publishing && cd cradle-publishing
npm init -y
npm install --save-dev @solana-mobile/dapp-store-cli
```

1. Go to https://publish.solanamobile.com and create your app listing there (this is where the App NFT gets minted, and where you'll fill in icon, screenshots, banner, description, privacy policy URL, etc. — the dApp Store's asset requirements: 512×512 icon, 1200×600 banner, ≥4 screenshots at 1080p+).
2. Generate a portal API key: https://publish.solanamobile.com/dashboard/settings/api-keys
3. Publish the signed APK:

```bash
export DAPP_STORE_API_KEY=<your-portal-api-key>
npx dapp-store \
  --apk-file ../android/app/build/outputs/apk/release/app-release.apk \
  --keypair ./publisher-keypair.json \
  --whats-new "Initial release"
```

`--keypair` needs a Solana CLI keypair (`solana-keygen new -o publisher-keypair.json` if you don't have one) funded with a small amount of SOL — it signs the on-chain release transaction. The portal reads the package name (`com.creadletechafrica.app`) from the APK and matches it to the app you created in step 1, so you don't pass an app ID.

## Before you submit — checklist

- [ ] Increment `versionCode`/`versionName` in `android/app/build.gradle` for every new release (currently `1` / `"1.0"`)
- [ ] Confirm you're submitting `assembleRelease` output, not a debug build
- [ ] App icon in the APK matches the icon uploaded to the portal (mismatches are a common rejection reason)
- [ ] Privacy policy URL, license URL populated in the portal listing
- [ ] Backed up the keystore in 2+ secure places
