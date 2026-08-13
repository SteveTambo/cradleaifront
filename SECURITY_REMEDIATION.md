# Cradle — Remediation Notes (from technical readiness review)

This file tracks what was fixed directly in this package vs. what still needs
action on your side, based on the Solana dApp Store Technical Readiness
Assessment (12 Aug 2026) and a direct review of the uploaded ZIP.

## P0 — Critical, do these first

### 1. Release signing key — ✅ ROTATED 13 Aug 2026
The original key (`18:1F:7F:1A:...:20:2B`) was exposed in a shared ZIP and has
been replaced. The new key is in `android/keystore/cradle-release.jks`,
`android/keystore.properties` now points to it, and both copies of
`assetlinks.json` (`public/` and `android/app/src/main/assets/public/`) have
been updated to the new fingerprint only — the old fingerprint has been
removed, not left as a fallback.

**New SHA-256 fingerprint:** `53:A7:3A:C1:CE:75:1B:C6:7A:6D:BC:F2:7E:E7:A0:D8:93:CF:F8:49:2C:54:36:C4:C5:C7:17:AA:F2:89:2C:1C`

**Do this now, before anything else:**
1. Back up `android/keystore/cradle-release.jks` and `android/keystore.properties` to a password manager or encrypted drive — 2+ locations. Neither file is reproducible; losing them means you can never ship an update under this identity again.
2. Delete both files from any other location they've been copied to (old ZIPs, chat uploads, downloads folders) once backed up.
3. If the *old* key was ever used to actually publish a live dApp Store release (not just build/test locally), stop and don't roll this new key out as an "update" — that breaks update continuity for existing installs. Contact Solana Mobile support instead. If it was never used for a live publish, this rotation is safe to proceed with as your first-ever signing key.
4. Rebuild the release APK with this keystore (`cd android && ./gradlew assembleRelease`) — the previous APK in this package was signed with the *old* key and has been removed since it's no longer valid for this identity.
5. Verify the new APK's fingerprint matches `assetlinks.json` with `apksigner verify --print-certs` or `keytool -list -v -keystore android/keystore/cradle-release.jks`.
6. Re-check live `https://cradlebeta.habixgroup.top/.well-known/assetlinks.json` still needs to be updated on your actual web server to this new fingerprint — this repo copy alone doesn't update what's hosted there.

### 2. `.env`
Per your instruction this pass, the `.env` in this package was left untouched
— it's a non-production file. The missing-newline bug noted previously
(`VITE_TREASURY_WALLET` swallowing `VITE_USDC_MINT_ADDRESS`) is still present
in it; worth fixing whenever you do touch it, even though it's not urgent
right now.

### 3. Live identity domain — still needs a manual check
`https://cradlebeta.habixgroup.top/.well-known/assetlinks.json` and
`/favicon.ico` could not be verified from either the original assessment's
sandbox or from this session's tools (the domain isn't reachable via
web fetch from here). The source-level config is internally consistent
(package name + both listed SHA-256 fingerprints match what's in the JKS
files), but you should still `curl` both URLs from an unrestricted network
before submission to confirm the live server matches.

## P1 — High, before/around submission

- **Deprecated MWA signing call.** `MwaPlugin.kt` uses `signTransactions()`,
  which the MWA 2.0 spec marks deprecated in favor of
  `signAndSendTransactions()`. This is architecturally deliberate here (the
  backend is the broadcaster/fee-payer), so it's been left in place with an
  explicit code comment explaining why and what to check — see the
  `signTransaction` method in `MwaPlugin.kt`. Action item: test this call
  path against current production Phantom/Solflare builds before
  submission; it's a compatibility risk, not a code defect.
- **Physical-device MWA test matrix** (Phantom + Solflare, real Mainnet USDC
  purchase, account-switch protection, cancellation/no-wallet paths,
  blockhash-expiry retry, backgrounding) — this needs real hardware and a
  funded test wallet, so it isn't something a source review can close. The
  full 15-item matrix is in the assessment doc, section 9.
- **Verify production RPC/API endpoints** are Mainnet, not devnet, at
  runtime.
- **Verify release APK certificate** with `apksigner`/`keytool` before
  upload and confirm it matches `assetlinks.json`.

## Documentation corrections made in this package

The assessment flagged several inaccuracies in the deployment docs; these
have been corrected in `ANDROID_DEPLOYMENT_READY.md` and
`ANDROID_QUICK_DEPLOY.md`:
- "Build AAB for dApp Store" → dApp Store submission is **APK**-based via
  the Publisher Portal, not AAB/Play-Store-style.
- "Store review 24-48 hours" → current Solana Mobile docs cite ~3-5
  business days.
- "All systems GO / fully ready" → downgraded to conditional, pending the
  P0 items above.
- `store.solana.com` references → corrected to the actual current
  Publisher Portal, `publish.solanamobile.com`.

## CI — Tests workflow failure (fixed 13 Aug 2026)

The `Tests` GitHub Actions workflow was failing on `npm test` with:
```
Error: Cannot find native binding.
cause: Error: Cannot find module '@rolldown/binding-wasm32-wasi'
```

**Root cause:** `vitest@4.1.10` pulls in a nested `vite@8.2.1` (the new
rolldown/Rust-bundler default), and `rolldown` declares
`engines: "^20.19.0 || >=22.12.0"`. The workflow (and the Dockerfile) were
pinned to Node **20.15.0**, which satisfies neither range, so npm's
optional-dependency install for the platform-specific native binding didn't
resolve correctly and fell back to a broken wasm reference. Separately,
Node 20 itself reached end-of-life on 2026-04-30, so this pin was already
due for a bump.

**Fix applied:**
- `.github/workflows/test.yml` — `node-version` bumped from `20.15.0` to `22`
- `Dockerfile` — base image bumped from `node:20.15.0-alpine` to `node:22-alpine`
- `package.json` — added an `engines.node` field (`^20.19.0 || >=22.12.0`) so a future Node downgrade fails fast and visibly instead of surfacing as a cryptic native-binding error

Verified locally with a clean `rm -rf node_modules && npm ci && npm test && npm run build` — 48/48 tests pass, build succeeds.

## What's already solid (no action needed)
Per the assessment: the React/Vite + Capacitor architecture, the native
MWA bridge's platform detection and separation from browser wallet
providers, explicit `Solana.Mainnet` selection before `transact()`,
wallet account-mismatch protection (`ensureConnected()`), blockhash-expiry
retry handling, minimal `INTERNET`-only permissions, disabled cleartext
traffic, and the five existing automated test suites are all rated
GREEN/strong and don't need rework.

## What changed in the package returned to you (this pass)
- Rotated the release signing key — new keystore + `keystore.properties`, both `assetlinks.json` copies updated to the new fingerprint, old fingerprint removed entirely.
- `.env` left untouched (non-production, per instruction).
- Fixed the CI/Docker Node version mismatch: workflow and Dockerfile bumped to Node 22, `engines` field added to `package.json`.
- Removed the stale release APK (was signed with the retired key).
