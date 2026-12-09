// Turns what the USDC payment flow (lib/hbxPurchase.js) returns or rejects
// with into the inline message shown in the payment dialog. Shared by Buy
// Tokens (profilePage) and Pay Deposit (SinglePage).

export function describeWalletError(reason) {
  if (reason === "wallet_account_mismatch") {
    return "Your wallet account changed. Reconnect it and try again.";
  }
  if (reason === "wallet_not_installed") {
    return "Please reconnect your wallet.";
  }
  return "Could not connect your wallet. Please try again.";
}

export function describePaymentError(err, fallback) {
  // No `err.response` means the request never got an HTTP response at
  // all -- a network-level failure (timeout, refused connection, DNS),
  // as opposed to the server responding with a 4xx/5xx. This is the
  // shape a sleeping/unreachable Render instance produces, so surface
  // exactly which host it was reaching out to (read straight off the
  // failed request's own config, not hardcoded, so this can't drift
  // out of sync with whatever VITE_PAYMENTS_API_URL/VITE_API_URL is
  // actually set to) rather than a generic "try again".
  if (!err?.response) {
    const failedUrl = err?.config?.baseURL
      ? `${err.config.baseURL}${err.config.url || ""}`
      : err?.request?.responseURL;
    let host = "the payment server";
    try {
      host = failedUrl ? new URL(failedUrl).host : host;
    } catch {
      // failedUrl wasn't a valid absolute URL -- fall back to the
      // generic label above rather than showing "undefined".
    }
    return `Couldn't reach ${host} — it may still be waking up from being idle. Please try again in a moment.`;
  }

  const message = String(
    err?.response?.data?.message ||
      err?.response?.data?.error?.message ||
      err?.response?.data?.error ||
      err?.message ||
      "",
  );

  if (/no (USDC|HBX|USDT) token account|no (USDC|HBX|USDT) account|token account/i.test(message)) {
    const token = /HBX/i.test(message) ? "HBX" : /USDT/i.test(message) ? "USDT" : "USDC";
    return `Your wallet does not have a ${token} token account. Create one and try again.`;
  }
  if (/insufficient (USDC|HBX|USDT) balance|wallet holds|insufficient funds/i.test(message)) {
    return message || "You do not have enough USDC to complete this payment.";
  }
  return message || fallback;
}
