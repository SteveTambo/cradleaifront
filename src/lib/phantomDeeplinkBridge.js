// phantomDeeplinkBridge.js
//
// Mobile-web Phantom bridge using Phantom's encrypted deeplink protocol.
// This is deliberately shaped like the injected providers and MWA bridge:
// { publicKey, connect(), disconnect(), signTransaction() }.
//
// Important mobile-web behavior:
// - connect()/signTransaction() navigate away to Phantom, so the current JS
//   execution context may be destroyed.
// - The ephemeral X25519 keypair, Phantom session and shared secret therefore
//   live in sessionStorage.
// - On the return navigation, this module processes Phantom's response before
//   the rest of the app needs the provider. The wallet id/address are restored
//   to localStorage so Navbar.jsx needs no mobile-specific callback code.
//
// Phantom deeplink protocol:
// https://docs.phantom.com/phantom-deeplinks/encryption

import nacl from "tweetnacl";
import bs58 from "bs58";
import { PublicKey } from "@solana/web3.js";

const STORAGE_KEY = "phantomDeeplinkState";
const WALLET_ID = "phantom-deeplink";
const PHANTOM_BASE_URL = "https://phantom.app/ul/v1";

function encodeUtf8(value) {
  // Uint8Array.from(...) normalizes to the current realm's Uint8Array.
  // Cheap no-op in real browsers (single realm), but necessary under
  // jsdom in tests, where TextEncoder().encode() returns a Uint8Array
  // from a different realm than the ambient one -- which fails
  // tweetnacl's strict `instanceof Uint8Array` check in nacl.box.after().
  return Uint8Array.from(new TextEncoder().encode(value));
}

function decodeUtf8(value) {
  return new TextDecoder().decode(value);
}

function loadState() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveState(state) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function clearState() {
  sessionStorage.removeItem(STORAGE_KEY);
}

function encodeKeyPair(keyPair) {
  return {
    publicKey: bs58.encode(keyPair.publicKey),
    secretKey: bs58.encode(keyPair.secretKey),
  };
}

function decodeKeyPair(value) {
  return {
    publicKey: bs58.decode(value.publicKey),
    secretKey: bs58.decode(value.secretKey),
  };
}

function getRedirectLink(method) {
  // Phantom appends its response parameters to this URL. Keep the user on
  // the exact route they started from; the bridge consumes and removes the
  // callback parameters on the next page load.
  return `${window.location.origin}${window.location.pathname}?phantom_callback=${encodeURIComponent(method)}`;
}

function buildDeepLink(method, params) {
  const url = new URL(`${PHANTOM_BASE_URL}/${method}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}

export function encryptPayload(payload, sharedSecret) {
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const message = encodeUtf8(JSON.stringify(payload));
  const encrypted = nacl.box.after(message, nonce, sharedSecret);
  return {
    nonce: bs58.encode(nonce),
    payload: bs58.encode(encrypted),
  };
}

export function decryptPayload(data, nonce, sharedSecret) {
  // Uint8Array.from(...) normalizes to the current realm's Uint8Array --
  // see the comment on encodeUtf8() above; bs58.decode() has the same
  // cross-realm quirk under jsdom that TextEncoder does.
  const decrypted = nacl.box.open.after(
    Uint8Array.from(bs58.decode(data)),
    Uint8Array.from(bs58.decode(nonce)),
    sharedSecret,
  );

  if (!decrypted) {
    throw new Error("phantom_deeplink_decryption_failed");
  }

  return JSON.parse(decodeUtf8(decrypted));
}

function cleanCallbackUrl() {
  const url = new URL(window.location.href);
  [
    "phantom_encryption_public_key",
    "nonce",
    "data",
    "errorCode",
    "errorMessage",
    "phantom_callback",
  ].forEach((key) => url.searchParams.delete(key));

  // These are not part of our app state and should not remain in browser
  // history after Phantom has handed control back.
  window.history.replaceState(
    window.history.state,
    document.title,
    `${url.pathname}${url.search}${url.hash}`,
  );
}

function clearWalletStorage() {
  localStorage.removeItem("walletProviderId");
  localStorage.removeItem("walletAddress");
}

function restoreConnectedWallet(connectData) {
  const publicKey = new PublicKey(connectData.public_key);

  localStorage.setItem("walletProviderId", WALLET_ID);
  localStorage.setItem("walletAddress", publicKey.toString());

  return publicKey;
}

function processPhantomCallback() {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);
  const callbackMethod = params.get("phantom_callback");
  const data = params.get("data");
  const nonce = params.get("nonce");
  const phantomEncryptionPublicKey = params.get(
    "phantom_encryption_public_key",
  );
  const errorCode = params.get("errorCode");
  const errorMessage = params.get("errorMessage");

  const hasPhantomResponse =
    !!callbackMethod ||
    !!data ||
    !!nonce ||
    !!phantomEncryptionPublicKey ||
    !!errorCode ||
    !!errorMessage;

  if (!hasPhantomResponse) return;

  const state = loadState();

  try {
    if (errorCode || errorMessage) {
      // A cancelled/rejected request should not leave an unusable session
      // hanging around. A successful existing connection is preserved unless
      // the failed operation was the initial connect.
      if (state?.pendingMethod === "connect") {
        clearState();
        clearWalletStorage();
      }
      return;
    }

    if (!state?.keyPair || !data || !nonce) {
      throw new Error("phantom_deeplink_missing_callback_state");
    }

    const keyPair = decodeKeyPair(state.keyPair);

    if (state.pendingMethod === "connect") {
      if (!phantomEncryptionPublicKey) {
        throw new Error("phantom_deeplink_missing_encryption_key");
      }

      const sharedSecret = nacl.box.before(
        bs58.decode(phantomEncryptionPublicKey),
        keyPair.secretKey,
      );
      const connectData = decryptPayload(data, nonce, sharedSecret);

      if (!connectData?.public_key || !connectData?.session) {
        throw new Error("phantom_deeplink_invalid_connect_response");
      }

      const publicKey = restoreConnectedWallet(connectData);

      saveState({
        keyPair: state.keyPair,
        sharedSecret: bs58.encode(sharedSecret),
        session: connectData.session,
        publicKey: publicKey.toString(),
        pendingMethod: null,
      });
      return;
    }

    if (!state.sharedSecret) {
      throw new Error("phantom_deeplink_missing_shared_secret");
    }

    const sharedSecret = bs58.decode(state.sharedSecret);

    if (state.pendingMethod === "disconnect") {
      clearState();
      clearWalletStorage();
      return;
    }

    if (state.pendingMethod === "signTransaction") {
      // The current purchase flow deliberately does not resume after a
      // mobile-web deep-link round trip. We still decrypt the response to
      // authenticate it, then leave the existing Phantom session warm so the
      // user can start a fresh purchase immediately after returning.
      const signData = decryptPayload(data, nonce, sharedSecret);
      if (!signData?.transaction) {
        throw new Error("phantom_deeplink_invalid_sign_response");
      }
      saveState({ ...state, pendingMethod: null });
    }
  } catch (error) {
    console.error("Phantom deeplink callback failed:", error);
    if (state?.pendingMethod === "connect") {
      clearState();
      clearWalletStorage();
    }
  } finally {
    cleanCallbackUrl();
  }
}

function createInitialState() {
  const keyPair = nacl.box.keyPair();
  return {
    keyPair: encodeKeyPair(keyPair),
    pendingMethod: null,
    sharedSecret: null,
    session: null,
    publicKey: null,
  };
}

const stateAtLoad = loadState();
const phantomProvider = {
  publicKey: stateAtLoad?.publicKey
    ? new PublicKey(stateAtLoad.publicKey)
    : null,

  async connect() {
    if (this.publicKey) {
      return { publicKey: this.publicKey };
    }

    const state = createInitialState();
    state.pendingMethod = "connect";
    saveState(state);

    const keyPair = decodeKeyPair(state.keyPair);
    const params = {
      dapp_encryption_public_key: bs58.encode(keyPair.publicKey),
      app_url: window.location.origin,
      redirect_link: getRedirectLink("connect"),
      cluster: import.meta.env.VITE_SOLANA_CLUSTER || "mainnet-beta",
    };

    window.location.assign(buildDeepLink("connect", params));

    // A mobile browser will normally navigate away before this promise can
    // resolve. Returning a never-resolving promise prevents callers from
    // treating the outbound leg as a successful connection.
    return new Promise(() => {});
  },

  async disconnect() {
    const state = loadState();

    if (!state?.session || !state?.sharedSecret) {
      clearState();
      clearWalletStorage();
      this.publicKey = null;
      return;
    }

    const keyPair = decodeKeyPair(state.keyPair);
    const sharedSecret = bs58.decode(state.sharedSecret);
    const { nonce, payload } = encryptPayload(
      { session: state.session },
      sharedSecret,
    );

    saveState({ ...state, pendingMethod: "disconnect" });

    const url = buildDeepLink("disconnect", {
      dapp_encryption_public_key: bs58.encode(keyPair.publicKey),
      nonce,
      redirect_link: getRedirectLink("disconnect"),
      payload,
    });

    window.location.assign(url);
    return new Promise(() => {});
  },

  async signTransaction(transaction) {
    const state = loadState();

    if (!state?.session || !state?.sharedSecret || !state?.keyPair) {
      throw new Error("phantom_deeplink_not_connected");
    }

    const keyPair = decodeKeyPair(state.keyPair);
    const sharedSecret = bs58.decode(state.sharedSecret);
    const serialized = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });

    const { nonce, payload } = encryptPayload(
      {
        session: state.session,
        transaction: bs58.encode(serialized),
      },
      sharedSecret,
    );

    saveState({ ...state, pendingMethod: "signTransaction" });

    const url = buildDeepLink("signTransaction", {
      dapp_encryption_public_key: bs58.encode(keyPair.publicKey),
      nonce,
      redirect_link: getRedirectLink("signTransaction"),
      payload,
    });

    window.location.assign(url);

    // The current purchase flow intentionally does not resume after a
    // mobile-web deep-link round trip. The purchase intent is allowed to
    // expire and the user can start a fresh purchase after returning.
    return new Promise(() => {});
  },
};

// Handle a response before exporting the provider so a browser reload after
// Phantom can immediately expose the restored public key to the app.
processPhantomCallback();

const restoredState = loadState();
if (restoredState?.publicKey) {
  phantomProvider.publicKey = new PublicKey(restoredState.publicKey);
}

export function isPhantomDeeplinkAvailable() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext !== false &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}

export function getPhantomDeeplinkProvider() {
  return phantomProvider;
}
