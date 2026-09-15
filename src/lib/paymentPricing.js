// Checkout pricing shown in both payment dialogs (Buy Tokens, Pay Deposit).
// VAT is 16% of the base amount and the payment processing charge is 1% of
// the same base; both are disclosed before the customer confirms.
export const VAT_RATE = 0.16;
export const PROCESSING_FEE_RATE = 0.01;

export const formatUsdc = (amount) =>
  (Math.round((amount + Number.EPSILON) * 100) / 100).toFixed(2);

export function getPriceBreakdown(baseUsdc) {
  const base = Number(baseUsdc) || 0;
  const vat = base * VAT_RATE;
  const fee = base * PROCESSING_FEE_RATE;
  return { base, vat, fee, total: base + vat + fee };
}
