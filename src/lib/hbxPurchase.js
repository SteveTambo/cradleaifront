// hbxPurchase.js
//
// The buyer-paid payment orchestration used by profilePage.jsx's "Buy Tokens"
// flow and SinglePage.jsx's "Pay Deposit" flow, pulled out into pure(ish)
// functions so they can be unit tested with mocked HTTP/wallet dependencies
// instead of only ever being exercised by manually clicking through the UI.
// These are the flows in the app that move real money on mainnet, so
// regressions here are worth catching before a release, not after.
//
// The pages own all UI state (spinners, toasts, modals) and simply
// interpret the `status` these return; this module owns nothing but the
// network/wallet sequence and the invariants around it (e.g. never
// crediting rewards or recording a deposit before ivanaserver has verified
// the payment on-chain).

import defaultApiRequest from "./apiRequest";
import defaultPaymentsRequest from "./paymentsRequest";
import { ensureConnected as defaultEnsureConnected } from "../walletProviders";
import { Connection, Transaction as DefaultTransaction } from "@solana/web3.js";

// The buyer's own RPC endpoint, used to broadcast and confirm. Lazily
// constructed so importing this module (which the test suite does with
// every dependency mocked) never touches the network or requires
// VITE_SOLANA_RPC to be set.
let _connection = null;
function defaultGetConnection() {
  if (!_connection) {
    _connection = new Connection(import.meta.env.VITE_SOLANA_RPC, "confirmed");
  }
  return _connection;
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const defaultDeps = {
  apiRequest: defaultApiRequest,
  paymentsRequest: defaultPaymentsRequest,
  ensureConnected: defaultEnsureConnected,
  getConnection: defaultGetConnection,
  Transaction: DefaultTransaction,
  Buffer,
  sleep: defaultSleep,
};

// Expected wallet-session outcomes are returned as statuses. Payment-builder
// errors (including missing/insufficient payment tokens or SOL) are propagated
// so the UI can inspect the backend message and show a useful toast.
export const HBX_PURCHASE_STATUS = {
  SUCCESS: "success",
  WALLET_ERROR: "wallet_error",
};

// A built transaction's blockhash is only valid for ~150 slots (roughly
// 60-90s), and the gap between building it and broadcasting it is bounded
// by how long the buyer takes to approve in their wallet -- MWA/Phantom's
// activity round-trip is not instant, and a slow approval can outlive that
// window.
//
// Two retries (three attempts total) rather than one: on Android, the
// first attempt after a fresh app process also pays for MWA
// (re)authorization on top of the sign approval (see mwaBridge.js /
// MwaPlugin.kt), which can by itself eat a meaningful chunk of the ~60-90s
// window. One retry wasn't always enough margin for that case; by the
// second attempt the wallet session is already warm, so it isn't paying
// that cost again.
//
// What changed with the buyer-paid flow: recovery used to mean asking
// ivanaserver to rebuild the whole transaction, because its fee payer had
// signed the message and any edit invalidated that signature. The buyer is
// now the sole signer, so a stale blockhash is fixed entirely on-device --
// fresh blockhash into the same instructions, re-sign, re-broadcast. The
// buyer still approves again, but no server round trip is involved and
// there's no rebuild that can fail.
const MAX_BLOCKHASH_RETRIES = 2;

// web3.js surfaces an expired blockhash as a plain send error rather than a
// typed one, so this matches on the message. Kept deliberately narrow: a
// genuine on-chain rejection must NOT be retried, or the buyer is sent back
// to their wallet for a purchase that can never succeed.
function isBlockhashExpiredError(error) {
  return /blockhash not found|block height exceeded/i.test(error?.message || "");
}

// connection.confirmTransaction subscribes over the RPC's websocket
// (`signatureSubscribe`) by default. Alchemy's endpoint doesn't implement
// that method (-32601 "Method not found"), so the subscription errors
// immediately and web3.js's internal websocket client just retries it
// forever -- the confirm call never resolves and eventually times out
// looking like the transaction failed, even though it may have already
// landed. Polling `getSignatureStatuses` over plain HTTP sidesteps that
// entirely and works against any RPC provider regardless of websocket
// method support.
const CONFIRM_POLL_INTERVAL_MS = 2000;
const CONFIRM_POLL_TIMEOUT_MS = 45000;
const COMMITMENT_RANK = { processed: 0, confirmed: 1, finalized: 2 };

async function pollForSignatureConfirmation(connection, signature, commitment, sleep) {
  const deadline = Date.now() + CONFIRM_POLL_TIMEOUT_MS;
  for (;;) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const status = value[0];
    if (status?.err) {
      throw new Error(`Transaction ${signature} failed on-chain: ${JSON.stringify(status.err)}`);
    }
    if (status?.confirmationStatus && COMMITMENT_RANK[status.confirmationStatus] >= COMMITMENT_RANK[commitment]) {
      return status;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `Transaction was not confirmed in ${CONFIRM_POLL_TIMEOUT_MS / 1000}s. ` +
          `It is unknown if it succeeded or failed. Check signature ${signature} using the Solana Explorer or CLI tools.`,
      );
    }
    await sleep(CONFIRM_POLL_INTERVAL_MS);
  }
}

// By the confirm step the buyer has already paid on-chain, so a confirm
// lost to a network drop (or a 5xx / a 409 "not yet completed" while
// ivanaserver catches up) is retried here rather than surfaced as a failure
// the buyer might "fix" by paying again. Safe because both confirm
// endpoints are idempotent server-side. A 4xx rejection is final.
const CONFIRM_MAX_ATTEMPTS = 3;
const CONFIRM_RETRY_DELAY_MS = 2000;

function isRetryableConfirmError(error) {
  const status = error?.response?.status;
  return !error?.response || status >= 500 || status === 409;
}

/**
 * Runs the wallet/on-chain part of one USDC-denominated payment. The chosen
 * token (USDC or HBX) is passed through to ivanaserver. What the payment is
 * for is decided by the two Cradle-backend callbacks:
 *
 * @param {object} params
 * @param {string} params.walletAddress
 * @param {string} params.walletId
 * @param {"USDC"|"HBX"} [params.paymentMethod="USDC"]
 * @param {Function} params.onRetry
 * @param {(apiRequest) => Promise<{ intentId: string } | { settled: object }>} params.createIntent
 *   Creates the payment intent on Cradle's backend. Resolves to
 *   `{ settled }` instead when the backend reports this payment was already
 *   made (see payPropertyDeposit), in which case nothing is charged.
 * @param {(apiRequest, { intentId, signature }) => Promise<object>} params.confirm
 *   Settles on Cradle's backend once ivanaserver has verified the payment.
 * @returns {Promise<
 *   | { status: "success", signature: string|null, confirmation: object, recovered?: true }
 *   | { status: "wallet_error", reason: string }
 * >}
 */
async function runBuyerPaidPayment(
  { walletAddress, walletId, paymentMethod = "USDC", onRetry, createIntent, confirm },
  deps,
) {
  const {
    apiRequest,
    paymentsRequest,
    ensureConnected,
    getConnection,
    Transaction,
    Buffer,
  } = deps;
  const sleep = deps.sleep || defaultSleep;

  // 1. This is the one point in the app where the user is required to have a
  // live, connected wallet -- paying. If the in-memory provider session
  // doesn't already hold the matching public key (e.g. a fresh app launch
  // on Android, where the native Mobile Wallet Adapter session isn't
  // restored automatically), this is what surfaces the wallet's approval
  // screen. The address saved when the wallet was connected can also go
  // stale if the user changes accounts in Phantom/Solflare -- never
  // construct a transaction for one account and ask another to sign it.
  let provider;
  try {
    provider = await ensureConnected(walletId, walletAddress);
  } catch (error) {
    return { status: HBX_PURCHASE_STATUS.WALLET_ERROR, reason: error.message };
  }

  // 2. Create the payment intent server-side only after wallet authorization
  // succeeded. On Android, returning from Phantom resumes this function;
  // starting the network work earlier could race that resume and surface a
  // generic Axios "Network Error" immediately after the user approved.
  // This ordering also avoids creating an orphaned pending intent when the
  // user cancels the wallet prompt.
  const created = await createIntent(apiRequest);
  if (created.settled) {
    return {
      status: HBX_PURCHASE_STATUS.SUCCESS,
      signature: null,
      confirmation: created.settled,
      recovered: true,
    };
  }
  const { intentId } = created;

  // 3. Ask ivanaserver to build the transaction. It computes and splits the
  // treasury/VAT/platform-fee legs itself, using the intent's tenant's own
  // configured wallets -- that part stays server-side so those addresses
  // and rates never have to ship in this bundle. feeMode "buyer" is the
  // only difference from the old sponsored call: the transaction comes back
  // unsigned with the buyer as its feePayer, so no platform SOL is spent
  // and there's no submit step. The buyer needs a little SOL of their own;
  // the build call checks that and fails with INSUFFICIENT_SOL if not.
  //
  // Built ONCE, outside the retry loop -- only the blockhash may change
  // between attempts, so the amounts and destinations ivanaserver authored
  // are identical on a retry to what they were on the first pass.
  const buildRes = await paymentsRequest.post(
    "/webthree/build-payment-transaction",
    { intentId, walletAddress, paymentMethod, feeMode: "buyer" },
  );
  const { transaction: serializedTransaction } = buildRes.data;

  // 4. Sign and broadcast from the device. `signTransaction` (not
  // signAndSend) is deliberate and unchanged: it's the only method the MWA
  // bridge implements, and broadcasting here rather than in the wallet lets
  // this recover a stale blockhash without a server round trip.
  const connection = getConnection();
  let signature;
  for (let attempt = 0; ; attempt++) {
    // Rehydrated from the original bytes each pass rather than mutating the
    // previous attempt's object, so a stale signature from a failed attempt
    // can't ride along on the next one.
    const transaction = Transaction.from(
      Buffer.from(serializedTransaction, "base64"),
    );

    if (attempt > 0) {
      const { blockhash } = await connection.getLatestBlockhash("confirmed");
      transaction.recentBlockhash = blockhash;
    }

    const signedTransaction = await provider.signTransaction(transaction);

    try {
      signature = await connection.sendRawTransaction(
        signedTransaction.serialize(),
        { skipPreflight: false, maxRetries: 3 },
      );
      await pollForSignatureConfirmation(connection, signature, "confirmed", sleep);
      break;
    } catch (error) {
      if (isBlockhashExpiredError(error) && attempt < MAX_BLOCKHASH_RETRIES) {
        // The buyer already left the app once to approve, and is about to
        // be sent back to the wallet app a second time for the same
        // payment -- without this, that looks indistinguishable from a
        // bug (the pages turn this into an inline notice before the
        // wallet reopens).
        onRetry({ attempt: attempt + 1 });
        continue;
      }
      throw error;
    }
  }

  // 5. Settle server-side. ivanaserver re-reads the confirmed transaction
  // and checks the real on-chain balance delta for every leg against the
  // intent before recording anything -- a strictly stronger check than the
  // sponsored submit step it replaces, which trusted the expected values
  // its own fee payer had signed for.
  const verifyRes = await paymentsRequest.post("/webthree/verify-payment", {
    intentId,
    signature,
    walletAddress,
    paymentMethod,
  });

  if (!verifyRes.data?.success) {
    throw new Error(verifyRes.data?.message || "Payment could not be verified.");
  }

  // 6. Only now does Cradle's backend act on the payment -- and it
  //    independently re-checks the intent's status with ivanaserver rather
  //    than trusting this client's word that step 5 succeeded.
  let confirmation;
  for (let attempt = 1; ; attempt++) {
    try {
      confirmation = await confirm(apiRequest, { intentId, signature });
      break;
    } catch (error) {
      if (attempt >= CONFIRM_MAX_ATTEMPTS || !isRetryableConfirmError(error)) {
        throw error;
      }
      await sleep(CONFIRM_RETRY_DELAY_MS * attempt);
    }
  }

  return { status: HBX_PURCHASE_STATUS.SUCCESS, signature, confirmation };
}

/**
 * Runs the full buy-tokens flow for one purchase. The price is denominated
 * in USDC, but the buyer may settle it in USDC or $HBX. In either case,
 * the buyer signs and pays their own network fee; the confirm step credits
 * reward points only after ivanaserver verifies settlement.
 *
 * @param {object} params
 * @param {number} params.usdcAmount
 * @param {"USDC"|"HBX"} [params.paymentMethod="USDC"]
 * @param {string} params.walletAddress
 * @param {string} params.walletId
 * @param {object} [deps] Injected dependencies; defaults to the real
 *   apiRequest/paymentsRequest/ensureConnected/Transaction/Buffer used in
 *   production. Tests override these to avoid real network/wallet calls.
 * @returns {Promise<
 *   | { status: "success", signature: string|null, rewardBalance: number }
 *   | { status: "wallet_error", reason: string }
 * >}
 */
export async function buyHbxTokens(
  { usdcAmount, walletAddress, walletId, paymentMethod = "USDC", onRetry = () => {} },
  deps = defaultDeps,
) {
  const result = await runBuyerPaidPayment(
    {
      walletAddress,
      walletId,
      paymentMethod,
      onRetry,
      createIntent: async (apiRequest) => {
        const res = await apiRequest.post("/hbx/buy", {
          usdcAmount,
          walletAddress,
          paymentMethod,
        });
        return { intentId: res.data.intentId };
      },
      confirm: async (apiRequest, { intentId }) => {
        const res = await apiRequest.post("/hbx/buy/confirm", {
          intentId,
          walletAddress,
          paymentMethod,
        });
        return res.data;
      },
    },
    deps,
  );

  if (result.status !== HBX_PURCHASE_STATUS.SUCCESS) return result;
  return {
    status: HBX_PURCHASE_STATUS.SUCCESS,
    signature: result.signature,
    rewardBalance: result.confirmation.rewardBalance,
  };
}

/**
 * Pays a deposit to a listing's owner. The backend creates the intent with
 * the owner's own ivanaserver tenant API key, so the funds settle to the
 * owner's tenant wallets.
 *
 * @returns {Promise<
 *   | { status: "success", signature: string|null, deposit: object }
 *   | { status: "wallet_error", reason: string }
 * >}
 */
export async function payPropertyDeposit(
  { postId, usdcAmount, walletAddress, walletId, stayStart, stayEnd, onRetry = () => {} },
  deps = defaultDeps,
) {
  const result = await runBuyerPaidPayment(
    {
      walletAddress,
      walletId,
      onRetry,
      createIntent: async (apiRequest) => {
        const res = await apiRequest.post("/deposits", {
          postId,
          usdcAmount,
          walletAddress,
          stayStart,
          stayEnd,
        });
        // An earlier deposit on this listing was paid on-chain but never
        // confirmed (e.g. the app closed mid-way); the backend settled it
        // instead of starting a second charge.
        if (res.data.alreadyPaid) {
          return { settled: { deposit: res.data.alreadyPaid } };
        }
        return { intentId: res.data.intentId };
      },
      confirm: async (apiRequest, { intentId, signature }) => {
        const res = await apiRequest.post("/deposits/confirm", {
          intentId,
          walletAddress,
          ...(signature && { signature }),
        });
        return res.data;
      },
    },
    deps,
  );

  if (result.status !== HBX_PURCHASE_STATUS.SUCCESS) return result;
  return {
    status: HBX_PURCHASE_STATUS.SUCCESS,
    signature: result.signature || result.confirmation.deposit?.signature || null,
    deposit: result.confirmation.deposit,
    recovered: Boolean(result.recovered),
  };
}
