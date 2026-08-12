import { describe, expect, test, vi } from "vitest";
import { buyHbxTokens, HBX_PURCHASE_STATUS } from "./hbxPurchase.js";

// This flow moves real USDC on mainnet, so every branch is exercised here
// with fake network/wallet dependencies rather than only via manual QA:
// the happy path, a stale/mismatched wallet session, and the backend reporting a failed submit. Real
// apiRequest/paymentsRequest/ensureConnected/Transaction/Buffer are never
// touched -- everything is injected.

const WALLET_ADDRESS = "BuyerWalletAddress111";
const WALLET_ID = "phantom";
const USDC_AMOUNT = 2.5;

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
      if (path === "/webthree/submit-payment-transaction") {
        return { data: { success: true, signature: "sig_abc123" } };
      }
      throw new Error(`unexpected paymentsRequest.post(${path})`);
    }),
  };

  const ensureConnected = vi.fn(async () => fakeProvider);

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
    Transaction,
    Buffer,
    fakeProvider,
    signTransaction,
    ...overrides,
  };
}

describe("buyHbxTokens", () => {
  test("happy path: reconnect -> intent -> build -> sign -> submit -> confirm", async () => {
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
    });
    expect(deps.ensureConnected.mock.invocationCallOrder[0]).toBeLessThan(
      deps.apiRequest.post.mock.invocationCallOrder[0],
    );
    // The wallet signs -- never signAndSend -- and only afterwards is the
    // signed tx submitted for broadcast.
    expect(deps.signTransaction).toHaveBeenCalledOnce();
    expect(deps.paymentsRequest.post).toHaveBeenCalledWith(
      "/webthree/submit-payment-transaction",
      expect.objectContaining({ orderId: "order_1" }),
    );

    // Reward points are only ever credited via the confirm step, after
    // submit reported success -- never inferred client-side.
    expect(deps.apiRequest.post).toHaveBeenNthCalledWith(2, "/hbx/buy/confirm", {
      intentId: "intent_1",
      walletAddress: WALLET_ADDRESS,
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

  test("throws when the backend reports the submit as unsuccessful, and never calls confirm", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: { orderId: "order_1", transaction: "c2VyaWFsaXplZA==" },
        };
      }
      if (path === "/webthree/submit-payment-transaction") {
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

  test("throws a generic message when a failed submit has no message from the backend", async () => {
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
    ).rejects.toThrow("Payment could not be submitted.");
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

  test("retries once, with a fresh intent/build/sign, when submit reports BLOCKHASH_EXPIRED", async () => {
    const deps = makeDeps();
    let submitAttempts = 0;
    let intentAttempts = 0;

    deps.apiRequest.post = vi.fn(async (path) => {
      if (path === "/hbx/buy") {
        intentAttempts += 1;
        return { data: { intentId: `intent_${intentAttempts}` } };
      }
      if (path === "/hbx/buy/confirm") {
        return { data: { rewardBalance: 125 } };
      }
      throw new Error(`unexpected apiRequest.post(${path})`);
    });

    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: {
            orderId: `order_${intentAttempts}`,
            transaction: "c2VyaWFsaXplZA==",
          },
        };
      }
      if (path === "/webthree/submit-payment-transaction") {
        submitAttempts += 1;
        if (submitAttempts === 1) {
          const error = new Error("Request failed with status code 400");
          error.response = {
            status: 400,
            data: { error: { details: { code: "BLOCKHASH_EXPIRED" } } },
          };
          throw error;
        }
        return { data: { success: true, signature: "sig_after_retry" } };
      }
      throw new Error(`unexpected paymentsRequest.post(${path})`);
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
    // Wallet only reconnects once -- the retry is a fresh intent/build/sign,
    // not a fresh wallet session.
    expect(deps.ensureConnected).toHaveBeenCalledTimes(1);
    // A fresh intent (and therefore a second wallet approval) was needed --
    // the stale blockhash's intent can't be reused.
    expect(intentAttempts).toBe(2);
    expect(deps.signTransaction).toHaveBeenCalledTimes(2);
    // Confirm only fires once, against the intent that actually succeeded.
    expect(deps.apiRequest.post).toHaveBeenCalledWith("/hbx/buy/confirm", {
      intentId: "intent_2",
      walletAddress: WALLET_ADDRESS,
    });
  });

  test("retries a second time (three attempts total) when BLOCKHASH_EXPIRED persists, calling onRetry before each retry", async () => {
    const deps = makeDeps();
    let submitAttempts = 0;
    let intentAttempts = 0;

    deps.apiRequest.post = vi.fn(async (path) => {
      if (path === "/hbx/buy") {
        intentAttempts += 1;
        return { data: { intentId: `intent_${intentAttempts}` } };
      }
      if (path === "/hbx/buy/confirm") {
        return { data: { rewardBalance: 125 } };
      }
      throw new Error(`unexpected apiRequest.post(${path})`);
    });

    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: {
            orderId: `order_${intentAttempts}`,
            transaction: "c2VyaWFsaXplZA==",
          },
        };
      }
      if (path === "/webthree/submit-payment-transaction") {
        submitAttempts += 1;
        if (submitAttempts < 3) {
          const error = new Error("Request failed with status code 400");
          error.response = {
            status: 400,
            data: { error: { details: { code: "BLOCKHASH_EXPIRED" } } },
          };
          throw error;
        }
        return { data: { success: true, signature: "sig_after_retries" } };
      }
      throw new Error(`unexpected paymentsRequest.post(${path})`);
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
    expect(intentAttempts).toBe(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenNthCalledWith(1, { attempt: 1 });
    expect(onRetry).toHaveBeenNthCalledWith(2, { attempt: 2 });
  });

  test("does not retry, and propagates the error, when submit fails for a reason other than BLOCKHASH_EXPIRED", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: { orderId: "order_1", transaction: "c2VyaWFsaXplZA==" },
        };
      }
      if (path === "/webthree/submit-payment-transaction") {
        const error = new Error("Request failed with status code 400");
        error.response = {
          status: 400,
          data: { error: { details: { code: "WALLET_BLOCKED" } } },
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

    expect(deps.apiRequest.post).toHaveBeenCalledTimes(1); // only /hbx/buy, never a retry or confirm
  });

  test("signature is null when the backend reports success without one, rather than throwing", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.post = vi.fn(async (path) => {
      if (path === "/webthree/build-payment-transaction") {
        return {
          data: { orderId: "order_1", transaction: "c2VyaWFsaXplZA==" },
        };
      }
      return { data: { success: true } }; // no signature field
    });

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result.status).toBe(HBX_PURCHASE_STATUS.SUCCESS);
    expect(result.signature).toBeNull();
  });
});
