// mwaBridge.js
//
// Bridges the native Android "Mwa" Capacitor plugin (which wraps Solana
// Mobile's mobile-wallet-adapter-clientlib-ktx) into the same shape as the
// injected-provider objects in walletProviders.js: { publicKey, connect(),
// disconnect(), signTransaction() }.
//
// Why this exists: window.phantom / window.solflare are browser-extension
// globals. They never exist inside a Capacitor WebView, so on a real Android
// device the only way to talk to an installed wallet app (Phantom, Solflare,
// etc.) is the Mobile Wallet Adapter protocol, which requires launching an
// Android Activity — something plain JS in a WebView can't do on its own.
// The native plugin (android/app/.../MwaPlugin.kt) does that part; this file
// is the thin client for it.

import { registerPlugin, Capacitor } from "@capacitor/core";
import { PublicKey, Transaction } from "@solana/web3.js";
import { Buffer } from "buffer";

const Mwa = registerPlugin("Mwa");

const AUTH_TOKEN_KEY = "mwaAuthToken";
const AUTH_CLUSTER_KEY = "mwaAuthCluster";
// Must match the rpcCluster the native MwaPlugin.kt passes to authorize().
// reauthorize() has no cluster parameter of its own — it silently reuses
// whatever cluster the token was originally authorized under. So any token
// stored before this constant existed (or under a different value) has to
// be treated as stale and discarded, or reauthorize() would keep resurrecting
// an old testnet/devnet session even though the code now requests mainnet.
const EXPECTED_CLUSTER = "mainnet-beta";

function getStoredAuthToken() {
  if (localStorage.getItem(AUTH_CLUSTER_KEY) !== EXPECTED_CLUSTER) {
    clearAuthToken();
    return undefined;
  }
  return localStorage.getItem(AUTH_TOKEN_KEY) || undefined;
}

function storeAuthToken(token) {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_CLUSTER_KEY, EXPECTED_CLUSTER);
  }
}

function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_CLUSTER_KEY);
}

// True only on an actual Android device/emulator running the Capacitor
// build — never in a regular browser tab, even on an Android phone's Chrome.
export function isMwaAvailable() {
  return (
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
  );
}

// A singleton object shaped like the Phantom/Solflare provider so it can
// drop straight into WALLET_PROVIDERS.mwa.getProvider().
const mwaProvider = {
  publicKey: null,

  async connect() {
    const result = await Mwa.connect({ authToken: getStoredAuthToken() });
    // result: { publicKey: "<base58>", authToken: "<string>" }
    storeAuthToken(result.authToken);
    this.publicKey = new PublicKey(result.publicKey);
    return { publicKey: this.publicKey };
  },

  async disconnect() {
    try {
      await Mwa.disconnect({ authToken: getStoredAuthToken() });
    } finally {
      clearAuthToken();
      this.publicKey = null;
    }
  },

  // Mirrors Phantom/Solflare's signTransaction(tx) -> tx contract: takes a
  // web3.js Transaction (already containing the server's fee-payer
  // signature, per profilePage.jsx's buy-rewards flow) and returns one with
  // this wallet's signature added — never signs-and-sends, so the caller's
  // "submit ourselves" flow keeps working unchanged.
  async signTransaction(transaction) {
    const serialized = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });
    const base64Tx = Buffer.from(serialized).toString("base64");

    const result = await Mwa.signTransaction({
      transaction: base64Tx,
      authToken: getStoredAuthToken(),
    });

    if (result.authToken) storeAuthToken(result.authToken);

    const signedBytes = Buffer.from(result.signedTransaction, "base64");
    return Transaction.from(signedBytes);
  },
};

export function getMwaProvider() {
  return mwaProvider;
}
