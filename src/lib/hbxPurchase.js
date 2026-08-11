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

// Every possible outcome, so callers can exhaustively switch on `status`
// instead of guessing which errors are "expected" (ineligible wallet,
// stale wallet session) vs. truly unexpected (build/submit/network
// failures, which are left to throw and are the caller's job to catch).
export const HBX_PURCHASE_STATUS = {
  SUCCESS: "success",
  INELIGIBLE: "ineligible",
  WALLET_ERROR: "wallet_error",
};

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
 *   | { status: "ineligible" }
 *   | { status: "wallet_error", reason: string }
 * >}
 */
export async function buyHbxTokens(
  { usdcAmount, walletAddress, walletId },
  deps = defaultDeps,
) {
  const { apiRequest, paymentsRequest, ensureConnected, Transaction, Buffer } =
    deps;

  // 1. Create the payment intent server-side (needs the tenant API key, so
  //    Cradle's own backend does this). No rewards are credited yet.
  const intentRes = await apiRequest.post("/hbx/buy", {
    usdcAmount,
    walletAddress,
  });
  const { intentId } = intentRes.data;

  // 2. Pre-flight AML check (UX nicety -- build/submit re-screen
  //    regardless, so this just avoids asking the user to sign a
  //    transaction that would be rejected anyway).
  const eligibility = await paymentsRequest.get(
    `/webthree/check-aml-eligibility?intentId=${intentId}&wallet=${walletAddress}`,
  );
  if (!eligibility.data?.eligible) {
    return { status: HBX_PURCHASE_STATUS.INELIGIBLE };
  }

  // This is the one point in the app where the user is required to have a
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

  // 3. Ask ivanaserver to build the transaction. It computes and splits the
  //    treasury/VAT/platform-fee legs itself, and its fee payer wallet
  //    covers the network fee, so the buyer only needs the USDC itself, no
  //    SOL.
  const buildRes = await paymentsRequest.post(
    "/webthree/build-payment-transaction",
    { intentId, walletAddress, paymentMethod: "USDC" },
  );
  const { orderId, transaction: serializedTransaction } = buildRes.data;

  // 4. Deserialize and have the buyer's wallet add its signature. The fee
  //    payer already signed server-side -- this must only ADD a signature,
  //    never signAndSend, or the message changes and both the fee payer's
  //    signature and ivanaserver's expected-message check invalidate.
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

  // 5. Submit the fully-signed transaction. ivanaserver broadcasts it,
  //    confirms on-chain, and marks the intent "completed" itself.
  const submitRes = await paymentsRequest.post(
    "/webthree/submit-payment-transaction",
    { orderId, signedTransaction: signedTransactionBase64 },
  );
  if (!submitRes.data?.success) {
    throw new Error(
      submitRes.data?.message || "Payment could not be submitted.",
    );
  }

  // ivanaserver broadcasts the transaction in this step, so the on-chain
  // signature is only known once submit resolves.
  const signature = submitRes.data?.signature ?? null;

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
