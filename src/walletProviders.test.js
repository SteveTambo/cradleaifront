import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  WALLET_PROVIDERS,
  isMobileBrowser,
  phantomBrowseUrl,
  solflareBrowseUrl,
  listWalletProviders,
  setStoredWalletId,
  getStoredWalletId,
  clearStoredWallet,
  getActiveProvider,
  ensureConnected,
} from "./walletProviders.js";

// walletProviders.js reads `window.phantom` / `window.solflare` / `localStorage`
// as bare globals rather than importing them, so the whole connect /
// disconnect / reconnect flow can be driven by stubbing those globals per
// test. (mwaBridge.js, the other getProvider() path, resolves
// isMwaAvailable() to false here since Capacitor.isNativePlatform() is
// false outside a native WebView, so these tests exercise the browser
// paths -- what the app actually uses on desktop and mobile web, as
// opposed to the native Android build.)

const UA = {
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/151 Safari/537.36",
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/151 Mobile Safari/537.36",
  // iPadOS 13+ presents itself as desktop Safari on a Mac.
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15",
};

function setDevice({ userAgent, platform = "Win32", maxTouchPoints = 0 }) {
  Object.defineProperty(navigator, "userAgent", { configurable: true, value: userAgent });
  Object.defineProperty(navigator, "platform", { configurable: true, value: platform });
  Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: maxTouchPoints });
}

const iphone = () => setDevice({ userAgent: UA.iphone, platform: "iPhone", maxTouchPoints: 5 });
const row = (id) => listWalletProviders().find((p) => p.id === id);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete window.phantom;
  delete window.solflare;
  delete window.solana;
  window.innerWidth = 1024;
  setDevice({ userAgent: UA.desktop });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listWalletProviders (installed-state detection)", () => {
  test("reports Phantom as not installed when window.phantom is absent", () => {
    expect(row("phantom").installed).toBe(false);
  });

  test("reports Phantom as installed once window.phantom.solana.isPhantom is set", () => {
    window.phantom = { solana: { isPhantom: true } };
    expect(row("phantom").installed).toBe(true);
  });

  test("falls back to the window.solana alias when Phantom is the only wallet installed", () => {
    window.solana = { isPhantom: true };
    expect(row("phantom").installed).toBe(true);
  });

  test("reports Solflare as installed once window.solflare.isSolflare is set", () => {
    window.solflare = { isSolflare: true };
    expect(row("solflare").installed).toBe(true);
  });
});

describe("browse links (reopen the page inside the wallet's own browser)", () => {
  const PAGE = "https://cradlebeta.habixgroup.top/profile?tab=hbx";
  const ENC_PAGE = "https%3A%2F%2Fcradlebeta.habixgroup.top%2Fprofile%3Ftab%3Dhbx";
  const ENC_ORIGIN = "https%3A%2F%2Fcradlebeta.habixgroup.top";

  test("Phantom: URL-encodes the page and passes its origin as ref", () => {
    expect(phantomBrowseUrl(PAGE)).toBe(`https://phantom.app/ul/browse/${ENC_PAGE}?ref=${ENC_ORIGIN}`);
  });

  test("Solflare: same encoding, under Solflare's /ul/v1/ path", () => {
    expect(solflareBrowseUrl(PAGE)).toBe(`https://solflare.com/ul/v1/browse/${ENC_PAGE}?ref=${ENC_ORIGIN}`);
  });

  test("both default to the current page", () => {
    const enc = encodeURIComponent(window.location.href);
    expect(phantomBrowseUrl()).toContain(enc);
    expect(solflareBrowseUrl()).toContain(enc);
  });
});

describe("isMobileBrowser", () => {
  test("is true on iPhone", () => {
    iphone();
    expect(isMobileBrowser()).toBe(true);
  });

  test("is true on Android Chrome", () => {
    setDevice({ userAgent: UA.android, platform: "Linux armv8l", maxTouchPoints: 5 });
    expect(isMobileBrowser()).toBe(true);
  });

  test("is true on an iPad presenting a desktop Mac user agent", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 5 });
    expect(isMobileBrowser()).toBe(true);
  });

  test("is false on a real Mac (no touch)", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 0 });
    expect(isMobileBrowser()).toBe(false);
  });

  test("is false on a desktop browser in a narrow window", () => {
    // The width-based isMobileWeb would say mobile here; a desktop user
    // with no extension still needs "Install", not "Open in Phantom".
    window.innerWidth = 390;
    expect(isMobileBrowser()).toBe(false);
  });
});

describe("mobile-web provider selection", () => {
  test("offers both wallets, each to open in its own browser, when nothing is injected", () => {
    iphone();
    const providers = listWalletProviders();

    expect(providers.map((p) => p.id)).toEqual(["phantom", "solflare"]);
    expect(row("phantom")).toMatchObject({ installed: false, canOpenInApp: true });
    expect(row("solflare")).toMatchObject({ installed: false, canOpenInApp: true });
    expect(WALLET_PROVIDERS.phantom.openInAppUrl()).toMatch(/^https:\/\/phantom\.app\/ul\/browse\//);
    expect(WALLET_PROVIDERS.solflare.openInAppUrl()).toMatch(/^https:\/\/solflare\.com\/ul\/v1\/browse\//);
  });

  test("uses Phantom's injected provider once inside Phantom's own browser", () => {
    // Regression guard: the removed deeplink bridge was chosen on every
    // mobile browser, including this one, bouncing out to Phantom and back
    // while the injected provider sat unused.
    iphone();
    window.phantom = { solana: { isPhantom: true } };
    expect(row("phantom")).toMatchObject({ installed: true, canOpenInApp: false });
  });

  test("still offers the other wallet while inside one wallet's browser", () => {
    iphone();
    window.phantom = { solana: { isPhantom: true } };
    expect(row("solflare")).toMatchObject({ installed: false, canOpenInApp: true });
  });

  test("an Android browser (not the native app) gets the same wallets", () => {
    // Capacitor.isNativePlatform() is false in the browser test environment,
    // so an Android UA here is Android Chrome, not the MWA build.
    setDevice({ userAgent: UA.android, platform: "Linux armv8l", maxTouchPoints: 5 });
    expect(listWalletProviders().map((p) => p.id)).toEqual(["phantom", "solflare"]);
    expect(row("phantom").canOpenInApp).toBe(true);
  });

  test("desktop keeps the install path for both when the extensions are missing", () => {
    for (const id of ["phantom", "solflare"]) {
      expect(row(id)).toMatchObject({ installed: false, canOpenInApp: false });
      expect(WALLET_PROVIDERS[id].openInAppUrl()).toBeNull();
    }
  });

  test("no provider is registered under the removed deeplink id", () => {
    expect(WALLET_PROVIDERS["phantom-deeplink"]).toBeUndefined();
  });
});

describe("clearing a connection saved by the removed deeplink bridge", () => {
  test("drops a stale phantom-deeplink connection and the bridge's session keys on load", async () => {
    localStorage.setItem("walletProviderId", "phantom-deeplink");
    localStorage.setItem("walletAddress", "SomeAddress111");
    sessionStorage.setItem("phantomDeeplinkState", "{}");

    vi.resetModules();
    await import("./walletProviders.js");

    expect(localStorage.getItem("walletProviderId")).toBeNull();
    expect(localStorage.getItem("walletAddress")).toBeNull();
    expect(sessionStorage.getItem("phantomDeeplinkState")).toBeNull();
  });

  test("leaves a current wallet's saved connection alone", async () => {
    localStorage.setItem("walletProviderId", "phantom");
    localStorage.setItem("walletAddress", "SomeAddress111");

    vi.resetModules();
    await import("./walletProviders.js");

    expect(localStorage.getItem("walletProviderId")).toBe("phantom");
    expect(localStorage.getItem("walletAddress")).toBe("SomeAddress111");
  });
});

describe("stored wallet id / disconnect", () => {
  test("setStoredWalletId / getStoredWalletId round-trip through localStorage", () => {
    expect(getStoredWalletId()).toBeNull();
    setStoredWalletId("phantom");
    expect(getStoredWalletId()).toBe("phantom");
  });

  test("clearStoredWallet (disconnect) removes both the wallet id and the saved address", () => {
    setStoredWalletId("solflare");
    localStorage.setItem("walletAddress", "SomeAddress111");

    clearStoredWallet();

    expect(getStoredWalletId()).toBeNull();
    expect(localStorage.getItem("walletAddress")).toBeNull();
  });
});

describe("getActiveProvider", () => {
  test("returns null when no wallet id has been stored yet", () => {
    expect(getActiveProvider()).toBeNull();
  });

  test("returns null for a stored id that isn't a known provider", () => {
    setStoredWalletId("some-future-wallet");
    expect(getActiveProvider()).toBeNull();
  });

  test("resolves the live provider object for the stored wallet id", () => {
    const fakeProvider = { isPhantom: true, publicKey: null };
    window.phantom = { solana: fakeProvider };
    setStoredWalletId("phantom");

    expect(getActiveProvider()).toBe(fakeProvider);
  });
});

describe("ensureConnected (reconnect-before-a-real-money-action)", () => {
  test("throws wallet_not_installed when the provider is no longer injected", async () => {
    await expect(
      ensureConnected("phantom", "SomeAddress111"),
    ).rejects.toThrow("wallet_not_installed");
  });

  test("throws wallet_not_installed for an unregistered wallet id", async () => {
    await expect(
      ensureConnected("not-a-real-wallet", "SomeAddress111"),
    ).rejects.toThrow("wallet_not_installed");
  });

  test("skips calling connect() when already connected to the expected address", async () => {
    const connect = vi.fn();
    const fakeProvider = {
      isPhantom: true,
      publicKey: { toString: () => "SomeAddress111" },
      connect,
    };
    window.phantom = { solana: fakeProvider };

    const provider = await ensureConnected("phantom", "SomeAddress111");

    expect(provider).toBe(fakeProvider);
    expect(connect).not.toHaveBeenCalled();
  });

  test("calls connect() and succeeds when the freshly-connected publicKey matches (e.g. fresh app launch)", async () => {
    const fakeProvider = {
      isPhantom: true,
      publicKey: null, // in-memory session not restored yet
      connect: vi.fn(async () => {
        fakeProvider.publicKey = { toString: () => "SomeAddress111" };
        return { publicKey: fakeProvider.publicKey };
      }),
    };
    window.phantom = { solana: fakeProvider };

    const provider = await ensureConnected("phantom", "SomeAddress111");

    expect(provider).toBe(fakeProvider);
    expect(fakeProvider.connect).toHaveBeenCalledOnce();
  });

  test("throws wallet_account_mismatch when the connected account differs from the saved address", async () => {
    // Regression case: the user switched accounts in the Phantom extension
    // after the address was saved to localStorage. Must never let a
    // transaction built for the old address get signed by the new one.
    const fakeProvider = {
      isPhantom: true,
      publicKey: null,
      connect: vi.fn(async () => ({
        publicKey: { toString: () => "ADifferentAddress222" },
      })),
    };
    window.phantom = { solana: fakeProvider };

    await expect(
      ensureConnected("phantom", "SomeAddress111"),
    ).rejects.toThrow("wallet_account_mismatch");
  });

  test("throws wallet_connect_failed when connect() resolves without a publicKey (e.g. user closed the approval popup)", async () => {
    const fakeProvider = {
      isPhantom: true,
      publicKey: null,
      connect: vi.fn(async () => ({})),
    };
    window.phantom = { solana: fakeProvider };

    await expect(
      ensureConnected("phantom", "SomeAddress111"),
    ).rejects.toThrow("wallet_connect_failed");
  });

  test("WALLET_PROVIDERS stays keyed exactly by id (guards against a copy/paste key/id mismatch when adding a wallet)", () => {
    for (const [key, config] of Object.entries(WALLET_PROVIDERS)) {
      expect(config.id).toBe(key);
    }
  });
});
