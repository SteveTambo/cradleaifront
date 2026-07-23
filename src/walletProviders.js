// walletProviders.js
//
// Central registry for supported Solana wallet browser-extension providers.
// Both Navbar.jsx (connect/disconnect) and Cart.jsx (transaction signing)
// import from here so there's a single source of truth for "which wallet
// is the user currently using."
//
// To add another injected-provider wallet later (Backpack, Glow, etc.),
// add an entry here — no changes needed elsewhere.

export const WALLET_PROVIDERS = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    icon: "/phantom.png",
    downloadUrl: "https://phantom.app/",
    // Phantom injects at window.phantom.solana (preferred) and also
    // aliases window.solana when it's the only Solana wallet installed.
    getProvider: () => {
      if (window?.phantom?.solana?.isPhantom) return window.phantom.solana;
      if (window?.solana?.isPhantom) return window.solana;
      return null;
    },
  },
  solflare: {
    id: "solflare",
    name: "Solflare",
    icon: "/solflare.png",
    downloadUrl: "https://solflare.com/",
    // Solflare injects at window.solflare.
    getProvider: () => {
      if (window?.solflare?.isSolflare) return window.solflare;
      return null;
    },
  },
};

// Returns [{ ...providerConfig, installed: boolean }] for every registered
// wallet, so the UI can show "Connect" vs "Install" per wallet.
export function listWalletProviders() {
  return Object.values(WALLET_PROVIDERS).map((w) => ({
    ...w,
    installed: !!w.getProvider(),
  }));
}

// Persist which wallet the user picked, so a page refresh (or Cart.jsx,
// in a different component) knows which injected provider to talk to.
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

// The function Cart.jsx (and Navbar's reconnect-on-mount) should call
// instead of reading window.solana directly. Returns null if no
// previously-connected provider is available/installed.
export function getActiveProvider() {
  const id = getStoredWalletId();
  if (!id || !WALLET_PROVIDERS[id]) return null;
  return WALLET_PROVIDERS[id].getProvider();
}
