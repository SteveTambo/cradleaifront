// walletProviders.js
//
// Central registry for supported Solana wallet providers. Navbar.jsx
// (connect/disconnect) and the HBX purchase flow (lib/hbxPurchase.js,
// transaction signing) import from here so there's a single source of
// truth for "which wallet is the user currently using."
//
// To add another injected-provider wallet later (Backpack, Glow, etc.),
// add an entry here — no changes needed elsewhere.
//
// How each platform reaches a wallet:
//   - Desktop browser: the wallet's extension injects a provider.
//   - Native Android build: MWA (lib/mwaBridge.js). Nothing injects into
//     the Capacitor WebView.
//   - Mobile browser / installed PWA: nothing injects either -- there is no
//     Phantom or Solflare extension for iOS Safari or Android Chrome, and
//     none reaches a home-screen app. The one mobile place a wallet IS
//     injected is its own in-app browser, so the picker offers to reopen
//     the current page there ("Open in Phantom"), after which the ordinary
//     injected path below runs unchanged, purchase signing included.
//
// This replaced a Phantom connect-deeplink bridge (lib/phantomDeeplinkBridge.js,
// removed), which round-tripped through a redirect back to this site. It
// could not work here:
//   - It could never finish a purchase. signTransaction's signed result
//     came back through the redirect after the purchase flow had already
//     been torn down, so it was decrypted and discarded and the payment
//     intent was left to expire.
//   - In an installed iOS PWA the redirect lands in Safari, whose storage
//     is separate from the PWA's, so the keypair the PWA saved wasn't there
//     and the callback failed outright.
//   - It was chosen on every mobile browser, including Phantom's own, where
//     the injected provider was sitting right there.
// Inside a wallet's browser there is no round trip to lose.

import { isMwaAvailable, getMwaProvider } from "./lib/mwaBridge";

// True for a phone or tablet browser, including an installed home-screen
// PWA -- NOT the native Android build, which uses MWA.
//
// Deliberately user-agent based rather than getPlatformInfo().isMobileWeb
// (lib/usePlatform.js): that one also treats any window narrower than
// 768px as mobile, which would offer a desktop user with no extension
// "Open in Phantom" instead of "Install" just because the window was narrow.
export function isMobileBrowser() {
  if (typeof navigator === "undefined") return false;
  if (isMwaAvailable()) return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent; touch support gives it away.
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

// Browse universal links: reopen `href` inside the wallet's in-app browser.
// Both parts URL-encoded; `ref` identifies this site to the wallet. Formats
// per each wallet's docs -- Solflare's path carries a /v1/ segment that
// Phantom's doesn't, so the two can't share a template.
export function phantomBrowseUrl(href = window.location.href) {
  const { origin } = new URL(href);
  return `https://phantom.app/ul/browse/${encodeURIComponent(href)}?ref=${encodeURIComponent(origin)}`;
}

export function solflareBrowseUrl(href = window.location.href) {
  const { origin } = new URL(href);
  return `https://solflare.com/ul/v1/browse/${encodeURIComponent(href)}?ref=${encodeURIComponent(origin)}`;
}

export const WALLET_PROVIDERS = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    icon: "/phantom.png",
    downloadUrl: "https://phantom.app/",
    // Phantom injects at window.phantom.solana (preferred) and also
    // aliases window.solana when it's the only Solana wallet installed.
    // This only ever exists in a real browser — never inside the native
    // Android WebView — so it's naturally a no-op there.
    getProvider: () => {
      if (window?.phantom?.solana?.isPhantom) return window.phantom.solana;
      if (window?.solana?.isPhantom) return window.solana;
      return null;
    },
    // On a mobile browser, where there is nothing to install, reopen the
    // current page inside Phantom rather than sending the user to a
    // download page for an app they very likely already have.
    openInAppUrl: () => (isMobileBrowser() ? phantomBrowseUrl() : null),
  },
  solflare: {
    id: "solflare",
    name: "Solflare",
    icon: "/solflare.png",
    downloadUrl: "https://solflare.com/",
    // Solflare injects at window.solflare. Same story as Phantom above.
    getProvider: () => {
      if (window?.solflare?.isSolflare) return window.solflare;
      return null;
    },
    openInAppUrl: () => (isMobileBrowser() ? solflareBrowseUrl() : null),
  },
  mwa: {
    id: "mwa",
    name: "Mobile Wallet",
    icon: "/phantom.png",
    // Nothing to download/redirect to — connecting is what surfaces the
    // OS's installed-wallet picker (Phantom, Solflare, etc. on-device).
    downloadUrl: null,
    // Only ever "available" on the native Android build — see mwaBridge.js.
    getProvider: () => (isMwaAvailable() ? getMwaProvider() : null),
  },
};

// Returns [{ ...providerConfig, installed, canOpenInApp }] for every wallet
// registered for the CURRENT platform. The native Android build exposes
// only MWA; every browser -- desktop and mobile alike -- exposes the
// injected providers. canOpenInApp is set only when nothing is injected:
// inside a wallet's own browser the provider is present, and the normal
// "Detected" path takes over.
export function listWalletProviders() {
  const ids = isMwaAvailable() ? ["mwa"] : ["phantom", "solflare"];
  return ids.map((id) => {
    const w = WALLET_PROVIDERS[id];
    const installed = !!w.getProvider();
    const canOpenInApp = !installed && !!w.openInAppUrl?.();
    return { ...w, installed, canOpenInApp };
  });
}

// Persist which wallet the user picked, so a page refresh (or the purchase
// flow, in a different component) knows which injected provider to talk to.
export function setStoredWalletId(id) {
  localStorage.setItem("walletProviderId", id);
}

export function getStoredWalletId() {
  return localStorage.getItem("walletProviderId");
}

export function clearStoredWallet() {
  localStorage.removeItem("walletProviderId");
  localStorage.removeItem("walletAddress");
}

// Anyone who connected through the removed deeplink bridge still has its id
// saved. It no longer names a provider, so without this their saved address
// would keep showing as connected with nothing able to sign for it. Dropped
// once on load, together with the bridge's session keys, so they simply see
// "Connect Wallet" again.
const LEGACY_WALLET_IDS = ["phantom-deeplink"];

function clearLegacyWallet() {
  try {
    if (LEGACY_WALLET_IDS.includes(localStorage.getItem("walletProviderId"))) {
      clearStoredWallet();
    }
    sessionStorage.removeItem("phantomDeeplinkState");
  } catch {
    // Storage can be unavailable (private mode, blocked site data) -- then
    // there is nothing saved to clear.
  }
}

clearLegacyWallet();

// The function the purchase flow (and Navbar's reconnect-on-mount) should
// call instead of reading window.solana directly. Returns null if no
// previously-connected provider is available/installed.
export function getActiveProvider() {
  const id = getStoredWalletId();
  if (!id || !WALLET_PROVIDERS[id]) return null;
  return WALLET_PROVIDERS[id].getProvider();
}

// The ONLY place a wallet-connect prompt should ever be triggered on behalf
// of the user rather than in direct response to them tapping "Connect
// Wallet" — i.e. right before an action (buying tokens) that actually
// requires a signature. Returns the live provider with a matching
// publicKey, or throws if the user needs to pick a wallet from scratch.
//
// Note: provider.connect() is NOT silent for every provider. Browser
// extensions (Phantom/Solflare) respect { onlyIfTrusted: true } and fail
// quietly if not previously approved. The native Mobile Wallet Adapter
// (mwa) has no silent mode at all — calling connect() always surfaces the
// OS wallet picker/approval screen. That's fine here, because this helper
// is only called at the moment a wallet is actually needed (buy flow), not
// on every page load.
export async function ensureConnected(walletId, expectedAddress) {
  const walletConfig = WALLET_PROVIDERS[walletId];
  const provider = walletConfig?.getProvider();
  if (!provider) {
    throw new Error("wallet_not_installed");
  }

  if (
    provider.publicKey &&
    provider.publicKey.toString() === expectedAddress
  ) {
    return provider;
  }

  const response = await provider.connect();
  const publicKey = response?.publicKey ?? provider.publicKey;
  if (!publicKey) {
    throw new Error("wallet_connect_failed");
  }

  if (publicKey.toString() !== expectedAddress) {
    throw new Error("wallet_account_mismatch");
  }

  return provider;
}
