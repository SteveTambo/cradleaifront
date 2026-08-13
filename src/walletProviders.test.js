import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  WALLET_PROVIDERS,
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
// false outside a native WebView, so these tests exercise the
// browser-extension paths -- what the app actually uses on desktop/mobile
// web, as opposed to the native Android build.)

beforeEach(() => {
  localStorage.clear();
  delete window.phantom;
  delete window.solflare;
  delete window.solana;
  window.innerWidth = 1024;
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/151 Safari/537.36",
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listWalletProviders (installed-state detection)", () => {
  test("reports Phantom as not installed when window.phantom is absent", () => {
    const phantom = listWalletProviders().find((p) => p.id === "phantom");
    expect(phantom.installed).toBe(false);
  });

  test("reports Phantom as installed once window.phantom.solana.isPhantom is set", () => {
    window.phantom = { solana: { isPhantom: true } };
    const phantom = listWalletProviders().find((p) => p.id === "phantom");
    expect(phantom.installed).toBe(true);
  });

  test("falls back to the window.solana alias when Phantom is the only wallet installed", () => {
    window.solana = { isPhantom: true };
    const phantom = listWalletProviders().find((p) => p.id === "phantom");
    expect(phantom.installed).toBe(true);
  });

  test("reports Solflare as installed once window.solflare.isSolflare is set", () => {
    window.solflare = { isSolflare: true };
    const solflare = listWalletProviders().find((p) => p.id === "solflare");
    expect(solflare.installed).toBe(true);
  });
});

describe("mobile-web provider selection", () => {
  test("uses Phantom deeplink instead of extension providers on mobile web", () => {
    window.innerWidth = 390;
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
    });

    const providers = listWalletProviders();

    expect(providers.map((p) => p.id)).toEqual(["phantom-deeplink"]);
    expect(providers[0].installed).toBe(true);
  });

  test("keeps the Android MWA provider selection isolated from mobile web", () => {
    // Capacitor.isNativePlatform() is false in the browser test environment,
    // so even an Android-looking UA remains the mobile-web deeplink branch.
    window.innerWidth = 390;
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/151 Mobile Safari/537.36",
    });

    const providers = listWalletProviders();

    expect(providers.map((p) => p.id)).toEqual(["phantom-deeplink"]);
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
