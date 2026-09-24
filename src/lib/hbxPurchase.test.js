import { describe, expect, test, vi } from "vitest";
import { buyHbxTokens, HBX_PURCHASE_STATUS } from "./hbxPurchase.js";

// This flow moves real USDC on mainnet, so every branch is exercised here
// with fake network/wallet dependencies rather than only via manual QA:
// the happy path, a stale/mismatched wallet session, a stale blockhash, and
// the backend reporting a failed verification. Real apiRequest/
// paymentsRequest/ensureConnected/Connection/Transaction/Buffer are never
// touched -- everything is injected.

const WALLET_ADDRESS = "BuyerWalletAddress111";
const WALLET_ID = "phantom";
const USDC_AMOUNT = 2.5;

// The error web3.js raises when a transaction is broadcast after its
// blockhash has aged out. Matched on message, not on a typed field, which
// is what hbxPurchase.js's isBlockhashExpiredError has to cope with.
function blockhashExpiredError() {
  return new Error("failed to send transaction: Blockhash not found");
}

function makeDeps(overrides = {}) {
  const signTransaction = vi.fn(async (tx) => tx);
  const fakeProvider = { signTransaction };

  const apiRequest = {
    post: vi.fn(async (path) => {
      if (path === "/hbx/buy") {
        return { data: { intentId: "intent_1" } };
      }
      if (path === "/hbx/buy/confirm") {
        return { data: { rewardBalance: 125 } };
      }
      throw new Error(`unexpected apiRequest.post(${path})`);
    }),
  };

  const paymentsRequest = {
    post: vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: { orderId: "order_1", transaction: "c2VyaWFsaXplZA==" },
        };
      }
      if (path === "/webthree/verify-payment") {
        return { data: { success: true } };
      }
      throw new Error(`unexpected paymentsRequest.post(${path})`);
    }),
  };

  const ensureConnected = vi.fn(async () => fakeProvider);

  // The buyer's own RPC connection. Broadcasting is now done on-device, so
  // this is where the on-chain signature comes from -- not from a backend
  // response, as it was under the sponsored flow.
  const sendRawTransaction = vi.fn(async () => "sig_abc123");
  const getSignatureStatuses = vi.fn(async () => ({
    value: [{ confirmationStatus: "confirmed", err: null }],
  }));
  const getLatestBlockhash = vi.fn(async () => ({
    blockhash: "FreshBlockhash111",
    lastValidBlockHeight: 1234,
  }));
  const connection = { sendRawTransaction, getSignatureStatuses, getLatestBlockhash };
  const getConnection = vi.fn(() => connection);

  const Transaction = {
    from: vi.fn((buf) => ({ __raw: buf, serialize: () => buf })),
  };

  const Buffer = {
    from: vi.fn((data) => ({ toString: () => `base64(${data})` })),
  };

  return {
    apiRequest,
    paymentsRequest,
    ensureConnected,
    getConnection,
    Transaction,
    Buffer,
    fakeProvider,
    signTransaction,
    connection,
    sendRawTransaction,
    getSignatureStatuses,
    getLatestBlockhash,
    ...overrides,
  };
}

describe("buyHbxTokens", () => {
  test("happy path: reconnect -> intent -> build -> sign -> broadcast -> verify -> confirm", async () => {
    const deps = makeDeps();

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result).toEqual({
      status: HBX_PURCHASE_STATUS.SUCCESS,
      signature: "sig_abc123",
      rewardBalance: 125,
    });

    // The wallet must be reconnected before starting any remote payment
    // request. This is important when Android resumes from Phantom.
    expect(deps.ensureConnected).toHaveBeenCalledWith(WALLET_ID, WALLET_ADDRESS);

    // Payment intent is then created with the right amount/address.
    expect(deps.apiRequest.post).toHaveBeenNthCalledWith(1, "/hbx/buy", {
      usdcAmount: USDC_AMOUNT,
      walletAddress: WALLET_ADDRESS,
      paymentMethod: "USDC",
    });
    expect(deps.ensureConnected.mock.invocationCallOrder[0]).toBeLessThan(
      deps.apiRequest.post.mock.invocationCallOrder[0],
    );

    // The transaction is built server-side, in buyer-paid mode -- the buyer
    // is the fee payer and nothing comes back pre-signed. Building it here
    // instead would mean shipping this tenant's treasury/VAT/platform-fee
    // wallets in the bundle.
    expect(deps.paymentsRequest.post).toHaveBeenCalledWith(
      "/webthree/build-payment-transaction",
      {
        intentId: "intent_1",
        walletAddress: WALLET_ADDRESS,
        paymentMethod: "USDC",
        feeMode: "buyer",
      },
    );

    // The wallet signs -- never signAndSend, which the MWA bridge doesn't
    // implement -- and this app broadcasts and confirms it itself.
    expect(deps.signTransaction).toHaveBeenCalledOnce();
    expect(deps.sendRawTransaction).toHaveBeenCalledOnce();
    expect(deps.getSignatureStatuses).toHaveBeenCalledWith(["sig_abc123"]);
    expect(deps.signTransaction.mock.invocationCallOrder[0]).toBeLessThan(
      deps.sendRawTransaction.mock.invocationCallOrder[0],
    );

    // Only once it's confirmed on-chain is the backend asked to verify and
    // settle it, against the signature the cluster actually returned.
    expect(deps.paymentsRequest.post).toHaveBeenCalledWith("/webthree/verify-payment", {
      intentId: "intent_1",
      signature: "sig_abc123",
      walletAddress: WALLET_ADDRESS,
      paymentMethod: "USDC",
    });

    // Reward points are only ever credited via the confirm step, after
    // verification reported success -- never inferred client-side.
    expect(deps.apiRequest.post).toHaveBeenNthCalledWith(2, "/hbx/buy/confirm", {
      intentId: "intent_1",
      walletAddress: WALLET_ADDRESS,
      paymentMethod: "USDC",
    });
  });

  test("HBX selection is used for intent tracking, buyer-paid build, verification, and confirmation", async () => {
    const deps = makeDeps();

    const result = await buyHbxTokens(
      {
        usdcAmount: USDC_AMOUNT,
        walletAddress: WALLET_ADDRESS,
        walletId: WALLET_ID,
        paymentMethod: "HBX",
      },
      deps,
    );

    expect(result.status).toBe(HBX_PURCHASE_STATUS.SUCCESS);
    expect(deps.apiRequest.post).toHaveBeenNthCalledWith(1, "/hbx/buy", {
      usdcAmount: USDC_AMOUNT,
      walletAddress: WALLET_ADDRESS,
      paymentMethod: "HBX",
    });
    expect(deps.paymentsRequest.post).toHaveBeenCalledWith(
      "/webthree/build-payment-transaction",
      {
        intentId: "intent_1",
        walletAddress: WALLET_ADDRESS,
        paymentMethod: "HBX",
        feeMode: "buyer",
      },
    );
    expect(deps.paymentsRequest.post).toHaveBeenCalledWith(
      "/webthree/verify-payment",
      {
        intentId: "intent_1",
        signature: "sig_abc123",
        walletAddress: WALLET_ADDRESS,
        paymentMethod: "HBX",
      },
    );
    expect(deps.apiRequest.post).toHaveBeenNthCalledWith(2, "/hbx/buy/confirm", {
      intentId: "intent_1",
      walletAddress: WALLET_ADDRESS,
      paymentMethod: "HBX",
    });
  });

  test("returns status 'wallet_error' with reason 'wallet_account_mismatch' and never builds a transaction", async () => {
    const deps = makeDeps();
    deps.ensureConnected = vi.fn(async () => {
      throw new Error("wallet_account_mismatch");
    });

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result).toEqual({
      status: HBX_PURCHASE_STATUS.WALLET_ERROR,
      reason: "wallet_account_mismatch",
    });
    expect(deps.apiRequest.post).not.toHaveBeenCalled();
    expect(deps.paymentsRequest.post).not.toHaveBeenCalled();
    expect(deps.sendRawTransaction).not.toHaveBeenCalled();
  });

  test("returns status 'wallet_error' with reason 'wallet_not_installed' when the extension disappeared mid-flow", async () => {
    const deps = makeDeps();
    deps.ensureConnected = vi.fn(async () => {
      throw new Error("wallet_not_installed");
    });

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result.status).toBe(HBX_PURCHASE_STATUS.WALLET_ERROR);
    expect(result.reason).toBe("wallet_not_installed");
    expect(deps.apiRequest.post).not.toHaveBeenCalled();
  });

  test("throws when the backend reports verification as unsuccessful, and never calls confirm", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: { orderId: "order_1", transaction: "c2VyaWFsaXplZA==" },
        };
      }
      if (path === "/webthree/verify-payment") {
        return { data: { success: false, message: "Slippage exceeded." } };
      }
      throw new Error(`unexpected paymentsRequest.post(${path})`);
    });

    await expect(
      buyHbxTokens(
        { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
        deps,
      ),
    ).rejects.toThrow("Slippage exceeded.");

    expect(deps.apiRequest.post).toHaveBeenCalledTimes(1); // only /hbx/buy, never /hbx/buy/confirm
  });

  test("throws a generic message when a failed verification has no message from the backend", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: { orderId: "order_1", transaction: "c2VyaWFsaXplZA==" },
        };
      }
      return { data: { success: false } };
    });

    await expect(
      buyHbxTokens(
        { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
        deps,
      ),
    ).rejects.toThrow("Payment could not be verified.");
  });

  test("propagates a network/API failure (e.g. creating the payment intent fails) without swallowing it", async () => {
    const deps = makeDeps();
    deps.apiRequest.post = vi.fn(async () => {
      throw new Error("network error");
    });

    await expect(
      buyHbxTokens(
        { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
        deps,
      ),
    ).rejects.toThrow("network error");

    expect(deps.paymentsRequest.post).not.toHaveBeenCalled();
  });

  test("retries locally on a stale blockhash: fresh blockhash and re-sign, WITHOUT a new intent or rebuild", async () => {
    const deps = makeDeps();
    let sendAttempts = 0;
    deps.sendRawTransaction.mockImplementation(async () => {
      sendAttempts += 1;
      if (sendAttempts === 1) throw blockhashExpiredError();
      return "sig_after_retry";
    });

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result).toEqual({
      status: HBX_PURCHASE_STATUS.SUCCESS,
      signature: "sig_after_retry",
      rewardBalance: 125,
    });

    // The whole point of the buyer-paid flow: recovering a stale blockhash
    // costs NO server round trip. Exactly one intent, one build -- the
    // retry refreshes the blockhash on-device and re-signs the same
    // instructions.
    const buildCalls = deps.paymentsRequest.post.mock.calls.filter(
      ([path]) => path === "/webthree/build-payment-transaction",
    );
    expect(buildCalls).toHaveLength(1);
    expect(
      deps.apiRequest.post.mock.calls.filter(([path]) => path === "/hbx/buy"),
    ).toHaveLength(1);
    expect(deps.getLatestBlockhash).toHaveBeenCalledTimes(1);

    // The buyer does approve a second time, and the wallet session is
    // reused rather than renegotiated.
    expect(deps.signTransaction).toHaveBeenCalledTimes(2);
    expect(deps.ensureConnected).toHaveBeenCalledTimes(1);

    // Confirm fires once, against the signature that actually landed.
    expect(deps.apiRequest.post).toHaveBeenCalledWith("/hbx/buy/confirm", {
      intentId: "intent_1",
      walletAddress: WALLET_ADDRESS,
      paymentMethod: "USDC",
    });
  });

  test("retries a second time (three attempts total) when the blockhash keeps going stale, calling onRetry before each", async () => {
    const deps = makeDeps();
    let sendAttempts = 0;
    deps.sendRawTransaction.mockImplementation(async () => {
      sendAttempts += 1;
      if (sendAttempts < 3) throw blockhashExpiredError();
      return "sig_after_retries";
    });

    const onRetry = vi.fn();
    const result = await buyHbxTokens(
      {
        usdcAmount: USDC_AMOUNT,
        walletAddress: WALLET_ADDRESS,
        walletId: WALLET_ID,
        onRetry,
      },
      deps,
    );

    expect(result).toEqual({
      status: HBX_PURCHASE_STATUS.SUCCESS,
      signature: "sig_after_retries",
      rewardBalance: 125,
    });
    expect(deps.ensureConnected).toHaveBeenCalledTimes(1);
    expect(deps.signTransaction).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenNthCalledWith(1, { attempt: 1 });
    expect(onRetry).toHaveBeenNthCalledWith(2, { attempt: 2 });
  });

  test("gives up after MAX_BLOCKHASH_RETRIES rather than looping forever", async () => {
    const deps = makeDeps();
    deps.sendRawTransaction.mockImplementation(async () => {
      throw blockhashExpiredError();
    });

    await expect(
      buyHbxTokens(
        { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
        deps,
      ),
    ).rejects.toThrow(/blockhash not found/i);

    // Three attempts total, then the error propagates -- and nothing is
    // verified or credited.
    expect(deps.signTransaction).toHaveBeenCalledTimes(3);
    expect(deps.paymentsRequest.post).not.toHaveBeenCalledWith(
      "/webthree/verify-payment",
      expect.anything(),
    );
    expect(deps.apiRequest.post).toHaveBeenCalledTimes(1);
  });

  test("does not retry, and propagates the error, when the broadcast fails for a reason other than a stale blockhash", async () => {
    const deps = makeDeps();
    deps.sendRawTransaction.mockImplementation(async () => {
      // A genuine on-chain rejection. Retrying this would send the buyer
      // back to their wallet for a payment that can never succeed.
      throw new Error("Transaction simulation failed: insufficient funds");
    });

    await expect(
      buyHbxTokens(
        { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
        deps,
      ),
    ).rejects.toThrow("insufficient funds");

    expect(deps.signTransaction).toHaveBeenCalledTimes(1);
    expect(deps.apiRequest.post).toHaveBeenCalledTimes(1); // only /hbx/buy, never a retry or confirm
  });

  test("propagates INSUFFICIENT_SOL from the build step without asking the buyer to sign anything", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        const error = new Error("Request failed with status code 400");
        error.response = {
          status: 400,
          data: {
            error: {
              message: "This wallet needs a small amount of SOL...",
              details: { code: "INSUFFICIENT_SOL" },
            },
          },
        };
        throw error;
      }
      throw new Error(`unexpected paymentsRequest.post(${path})`);
    });

    await expect(
      buyHbxTokens(
        { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
        deps,
      ),
    ).rejects.toThrow("Request failed with status code 400");

    // The buyer-paid flow's one new failure mode. It's caught before the
    // wallet is ever opened, so the buyer isn't asked to approve a payment
    // that would fail at broadcast.
    expect(deps.signTransaction).not.toHaveBeenCalled();
    expect(deps.sendRawTransaction).not.toHaveBeenCalled();
  });
});
