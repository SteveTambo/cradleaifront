import { describe, expect, test, vi } from "vitest";
import { buyHbxTokens, HBX_PURCHASE_STATUS } from "./hbxPurchase.js";

// This flow moves real USDC on mainnet, so every branch is exercised here
// with fake network/wallet dependencies rather than only via manual QA:
// the happy path, the AML pre-check rejecting a wallet, a stale/mismatched
// wallet session, and the backend reporting a failed submit. Real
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
    get: vi.fn(async () => ({ data: { eligible: true } })),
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
  test("happy path: intent -> AML pass -> reconnect -> build -> sign -> submit -> confirm", async () => {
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

    // Payment intent created with the right amount/address before anything
    // else happens.
    expect(deps.apiRequest.post).toHaveBeenNthCalledWith(1, "/hbx/buy", {
      usdcAmount: USDC_AMOUNT,
      walletAddress: WALLET_ADDRESS,
    });

    // AML check runs against that intent, before any wallet prompt.
    expect(deps.paymentsRequest.get).toHaveBeenCalledWith(
      `/webthree/check-aml-eligibility?intentId=intent_1&wallet=${WALLET_ADDRESS}`,
    );

    // Wallet was (re)connected against the address the purchase is for.
    expect(deps.ensureConnected).toHaveBeenCalledWith(WALLET_ID, WALLET_ADDRESS);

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

  test("returns status 'ineligible' and stops before any wallet prompt when the AML pre-check fails", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.get = vi.fn(async () => ({ data: { eligible: false } }));

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result).toEqual({ status: HBX_PURCHASE_STATUS.INELIGIBLE });
    expect(deps.ensureConnected).not.toHaveBeenCalled();
    expect(deps.paymentsRequest.post).not.toHaveBeenCalled();
    expect(deps.apiRequest.post).toHaveBeenCalledTimes(1); // only /hbx/buy
  });

  test("treats a missing/undefined `eligible` field as ineligible (fails closed)", async () => {
    const deps = makeDeps();
    deps.paymentsRequest.get = vi.fn(async () => ({ data: {} }));

    const result = await buyHbxTokens(
      { usdcAmount: USDC_AMOUNT, walletAddress: WALLET_ADDRESS, walletId: WALLET_ID },
      deps,
    );

    expect(result).toEqual({ status: HBX_PURCHASE_STATUS.INELIGIBLE });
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

    expect(deps.paymentsRequest.get).not.toHaveBeenCalled();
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
