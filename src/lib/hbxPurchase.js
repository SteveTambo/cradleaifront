// hbxPurchase.js
//
// The token-purchase orchestration used by profilePage.jsx's "Buy Tokens"
// flow, pulled out into its own pure(ish) function so it can be unit
// tested with mocked HTTP/wallet dependencies instead of only ever being
// exercised by manually clicking through the UI. This is the one flow in
// the app that moves real money on mainnet (USDC in, reward points out),
// so regressions here are worth catching before a release, not after.
//
// profilePage.jsx owns all UI state (spinners, toasts, modals) and simply
// interprets the `status` this returns; this module owns nothing but the
// network/wallet sequence and the invariants around it (e.g. never
// crediting rewards before ivanaserver confirms the on-chain submit).

import defaultApiRequest from "./apiRequest";
import defaultPaymentsRequest from "./paymentsRequest";
import { ensureConnected as defaultEnsureConnected } from "../walletProviders";
import { Transaction as DefaultTransaction } from "@solana/web3.js";

const defaultDeps = {
  apiRequest: defaultApiRequest,
  paymentsRequest: defaultPaymentsRequest,
  ensureConnected: defaultEnsureConnected,
  Transaction: DefaultTransaction,
  Buffer,
};

// Expected wallet-session outcomes are returned as statuses. Payment-builder
// errors (including missing/insufficient USDC) are intentionally propagated
// so the UI can inspect the backend message and show a useful toast.
export const HBX_PURCHASE_STATUS = {
  SUCCESS: "success",
  WALLET_ERROR: "wallet_error",
};

// A built transaction's blockhash is only valid for ~150 slots (roughly
// 60-90s). The gap between build (blockhash baked in, fee payer signs) and
// submit is bounded by how long the buyer takes to approve in their wallet
// -- MWA/Phantom's activity round-trip is not instant, and a slow approval
// can outlive that window. ivanaserver detects this specifically and
// responds with `error.details.code === "BLOCKHASH_EXPIRED"` (a 400)
// rather than the generic broadcast-failure 500, so it can be told apart
// from a real on-chain rejection and retried automatically here.
//
// Two retries (three attempts total) rather than one: on Android, the
// first attempt after a fresh app process also pays for MWA
// (re)authorization on top of the sign approval (see mwaBridge.js /
// MwaPlugin.kt), which can by itself eat a meaningful chunk of the ~60-90s
// window. One retry wasn't always enough margin for that case; by the
// second attempt the wallet session is already warm, so it isn't paying
// that cost again.
const MAX_BLOCKHASH_RETRIES = 2;

function isBlockhashExpiredError(error) {
  return error?.response?.data?.error?.details?.code === "BLOCKHASH_EXPIRED";
}

/**
 * Runs the full buy-tokens flow for one purchase.
 *
 * @param {object} params
 * @param {number} params.usdcAmount
 * @param {string} params.walletAddress
 * @param {string} params.walletId
 * @param {object} [deps] Injected dependencies; defaults to the real
 *   apiRequest/paymentsRequest/ensureConnected/Transaction/Buffer used in
 *   production. Tests override these to avoid real network/wallet calls.
 * @returns {Promise<
 *   | { status: "success", signature: string|null, rewardBalance: number }
 * *   | { status: "wallet_error", reason: string }
 * >}
 */
export async function buyHbxTokens(
  { usdcAmount, walletAddress, walletId, onRetry = () => {} },
  deps = defaultDeps,
) {
  const { apiRequest, paymentsRequest, ensureConnected, Transaction, Buffer } =
    deps;

  // 1. This is the one point in the app where the user is required to have a
  // live, connected wallet -- buying tokens. If the in-memory provider
  // session doesn't already hold the matching public key (e.g. a fresh app
  // launch on Android, where the native Mobile Wallet Adapter session
  // isn't restored automatically), this is what surfaces the wallet's
  // approval screen. The address saved when the wallet was connected can
  // also go stale if the user changes accounts in Phantom/Solflare --
  // never construct a transaction for one account and ask another to sign
  // it.
  let provider;
  try {
    provider = await ensureConnected(walletId, walletAddress);
  } catch (error) {
    return { status: HBX_PURCHASE_STATUS.WALLET_ERROR, reason: error.message };
  }

  // 2-5. Create the intent, build the transaction, sign it, submit it.
  // Retried at most once, in full, if ivanaserver reports the blockhash
  // expired while the buyer was approving -- a fresh intent means a fresh
  // blockhash, but also means the buyer's wallet has to approve a second
  // time (this is not silent; it's just automatic instead of leaving the
  // purchase dead in the water on a slow approval).
  let intentId;
  let submitData;
  for (let attempt = 0; ; attempt++) {
    // Create the payment intent server-side only after wallet authorization
    // succeeded. On Android, returning from Phantom resumes this function;
    // starting the network work earlier could race that resume and surface a
    // generic Axios "Network Error" immediately after the user approved.
    // This ordering also avoids creating an orphaned pending intent when the
    // user cancels the wallet prompt.
    const intentRes = await apiRequest.post("/hbx/buy", {
      usdcAmount,
      walletAddress,
    });
    intentId = intentRes.data.intentId;

    // Ask ivanaserver to build the transaction. It computes and splits the
    // treasury/VAT/platform-fee legs itself, and its fee payer wallet
    // covers the network fee, so the buyer only needs the USDC itself, no
    // SOL.
    const buildRes = await paymentsRequest.post(
      "/webthree/build-payment-transaction",
      { intentId, walletAddress, paymentMethod: "USDC" },
    );
    const { orderId, transaction: serializedTransaction } = buildRes.data;

    // Deserialize and have the buyer's wallet add its signature. The fee
    // payer already signed server-side -- this must only ADD a signature,
    // never signAndSend, or the message changes and both the fee payer's
    // signature and ivanaserver's expected-message check invalidate.
    const transaction = Transaction.from(
      Buffer.from(serializedTransaction, "base64"),
    );
    const signedTransaction = await provider.signTransaction(transaction);
    const signedTransactionBase64 = Buffer.from(
      signedTransaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      }),
    ).toString("base64");

    // Submit the fully-signed transaction. ivanaserver broadcasts it,
    // confirms on-chain, and marks the intent "completed" itself.
    try {
      const submitRes = await paymentsRequest.post(
        "/webthree/submit-payment-transaction",
        { orderId, signedTransaction: signedTransactionBase64 },
      );
      submitData = submitRes.data;
      break;
    } catch (error) {
      if (isBlockhashExpiredError(error) && attempt < MAX_BLOCKHASH_RETRIES) {
        // The buyer already left the app once to approve, and is about to
        // be sent back to the wallet app a second time for the same
        // purchase -- without this, that looks indistinguishable from a
        // bug (see profilePage.jsx, which turns this into a toast before
        // the wallet reopens).
        onRetry({ attempt: attempt + 1 });
        continue;
      }
      throw error;
    }
  }

  if (!submitData?.success) {
    throw new Error(submitData?.message || "Payment could not be submitted.");
  }

  // ivanaserver broadcasts the transaction in this step, so the on-chain
  // signature is only known once submit resolves.
  const signature = submitData?.signature ?? null;

  // 6. Only now does Cradle's backend credit reward points -- and it
  //    independently re-checks the intent's status with ivanaserver rather
  //    than trusting this client's word that step 5 succeeded. Nothing is
  //    bought or transferred on-chain beyond the USDC payment itself;
  //    there is no $HBX involved at any point.
  const confirmRes = await apiRequest.post("/hbx/buy/confirm", {
    intentId,
    walletAddress,
  });

  return {
    status: HBX_PURCHASE_STATUS.SUCCESS,
    signature,
    rewardBalance: confirmRes.data.rewardBalance,
  };
}
