import { describe, expect, test, vi } from "vitest";
import { payPropertyDeposit, HBX_PURCHASE_STATUS } from "./hbxPurchase.js";

// The deposit flow shares its wallet/on-chain sequence with buyHbxTokens
// (covered in hbxPurchase.test.js); these cover what's deposit-specific
// and the guards against charging a tenant twice.

const PARAMS = {
  postId: "post_1",
  usdcAmount: 250,
  walletAddress: "TenantWallet111",
  walletId: "phantom",
};

const DEPOSIT = {
  id: "dep_1",
  intentId: "intent_1",
  usdcAmount: 250,
  walletAddress: "TenantWallet111",
  signature: "sig_dep",
  status: "completed",
};

function makeDeps(apiPost) {
  const connection = {
    sendRawTransaction: vi.fn(async () => "sig_dep"),
    getSignatureStatuses: vi.fn(async () => ({
      value: [{ confirmationStatus: "confirmed", err: null }],
    })),
    getLatestBlockhash: vi.fn(),
  };
  return {
    apiRequest: { post: vi.fn(apiPost) },
    paymentsRequest: {
      post: vi.fn(async (path) =>
        path === "/webthree/build-payment-transaction"
          ? { data: { transaction: "c2VyaWFsaXplZA==" } }
          : { data: { success: true } },
      ),
    },
    ensureConnected: vi.fn(async () => ({ signTransaction: vi.fn(async (tx) => tx) })),
    getConnection: () => connection,
    connection,
    Transaction: { from: vi.fn((buf) => ({ serialize: () => buf })) },
    Buffer: { from: vi.fn((data) => data) },
    sleep: vi.fn(async () => {}),
  };
}

// Axios's shape for a request that never got a response.
const networkError = () => Object.assign(new Error("Network Error"), { request: {} });

describe("payPropertyDeposit", () => {
  test("creates the intent, pays, and confirms with the on-chain signature", async () => {
    const deps = makeDeps(async (path) =>
      path === "/deposits" ? { data: { intentId: "intent_1" } } : { data: { deposit: DEPOSIT } },
    );

    const result = await payPropertyDeposit(PARAMS, deps);

    expect(result).toEqual({
      status: HBX_PURCHASE_STATUS.SUCCESS,
      signature: "sig_dep",
      deposit: DEPOSIT,
      recovered: false,
    });
    expect(deps.apiRequest.post).toHaveBeenCalledWith("/deposits", {
      postId: "post_1",
      usdcAmount: 250,
      walletAddress: "TenantWallet111",
    });
    expect(deps.apiRequest.post).toHaveBeenCalledWith("/deposits/confirm", {
      intentId: "intent_1",
      walletAddress: "TenantWallet111",
      signature: "sig_dep",
    });
  });

  test("an earlier paid-but-unconfirmed deposit is settled instead of charging again", async () => {
    const deps = makeDeps(async () => ({ data: { alreadyPaid: DEPOSIT } }));

    const result = await payPropertyDeposit(PARAMS, deps);

    expect(result).toEqual({
      status: HBX_PURCHASE_STATUS.SUCCESS,
      signature: "sig_dep",
      deposit: DEPOSIT,
      recovered: true,
    });
    expect(deps.paymentsRequest.post).not.toHaveBeenCalled();
    expect(deps.connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(deps.apiRequest.post).toHaveBeenCalledTimes(1);
  });

  test("a confirm lost to a network error is retried, not paid again", async () => {
    let confirmCalls = 0;
    const deps = makeDeps(async (path) => {
      if (path === "/deposits") return { data: { intentId: "intent_1" } };
      confirmCalls++;
      if (confirmCalls === 1) throw networkError();
      return { data: { deposit: DEPOSIT } };
    });

    const result = await payPropertyDeposit(PARAMS, deps);

    expect(result.status).toBe(HBX_PURCHASE_STATUS.SUCCESS);
    expect(confirmCalls).toBe(2);
    expect(deps.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(deps.sleep).toHaveBeenCalledTimes(1);
  });

  test("a confirm the backend rejects outright is not retried", async () => {
    const rejected = Object.assign(new Error("Request failed"), {
      response: { status: 400, data: { message: "Wallet address does not match this deposit" } },
    });
    let confirmCalls = 0;
    const deps = makeDeps(async (path) => {
      if (path === "/deposits") return { data: { intentId: "intent_1" } };
      confirmCalls++;
      throw rejected;
    });

    await expect(payPropertyDeposit(PARAMS, deps)).rejects.toBe(rejected);
    expect(confirmCalls).toBe(1);
    expect(deps.sleep).not.toHaveBeenCalled();
  });

  test("gives up after three confirm attempts", async () => {
    let confirmCalls = 0;
    const deps = makeDeps(async (path) => {
      if (path === "/deposits") return { data: { intentId: "intent_1" } };
      confirmCalls++;
      throw networkError();
    });

    await expect(payPropertyDeposit(PARAMS, deps)).rejects.toThrow("Network Error");
    expect(confirmCalls).toBe(3);
  });
});
