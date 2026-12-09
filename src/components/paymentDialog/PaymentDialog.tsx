import { useRef, useState } from "react";
import "./paymentDialog.scss";
import {
  formatUsdc,
  getPriceBreakdown,
  PROCESSING_FEE_RATE,
  VAT_RATE,
  formatHbx,
  USDC_TO_HBX_RATE,
} from "../../lib/paymentPricing";

// The USDC payment dialog shared by Buy Tokens (profilePage) and Pay
// Deposit (SinglePage), so both flows look, price and confirm the same way.

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function PaymentDialog({
  title,
  icon = "$",
  alert,
  onDismissAlert,
  onClose,
  onSubmit,
  submitLabel,
  submitDisabled,
  submitTitle,
  children,
}) {
  // Ignores taps while a submit is still running. Disabling the button
  // alone isn't enough: on a slow Android WebView a second tap can land
  // before the disabled state has rendered, starting a second payment.
  const submittingRef = useRef(false);
  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await onSubmit();
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div className="buyModalOverlay" onClick={onClose}>
      <div className="buyModal" onClick={(e) => e.stopPropagation()}>
        <div className="buyModalHeader">
          <div className="buyModalTitle">
            <span className="buyModalIcon">{icon}</span>
            <h3>{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {alert && (
          <p
            className={`buyModalAlert buyModalAlert--${alert.type}`}
            role="alert"
          >
            <span aria-hidden="true">
              {alert.type === "error" ? "⚠️" : "ℹ️"}
            </span>{" "}
            {alert.message}
            <button
              type="button"
              className="buyModalAlertClose"
              onClick={onDismissAlert}
              aria-label="Dismiss"
            >
              ×
            </button>
          </p>
        )}
        {children}
        <button
          type="button"
          className="buyModalSubmit"
          onClick={handleSubmit}
          disabled={submitDisabled}
          title={submitTitle}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

export function PriceBreakdown({
  baseLabel,
  baseUsdc,
  paymentMethod = "USDC",
  usdcToHbxRate = USDC_TO_HBX_RATE,
}) {
  const { base, vat, fee, total } = getPriceBreakdown(baseUsdc);
  const totalLabel =
    paymentMethod === "HBX"
      ? usdcToHbxRate > 0
        ? `${formatHbx(total * usdcToHbxRate)} HBX`
        : "See wallet amount"
      : `${formatUsdc(total)} USDC`;
  return (
    <div className="purchasePriceBreakdown" aria-live="polite">
      <div className="purchasePriceBreakdown__item">
        <span>{baseLabel}</span>
        <strong>${formatUsdc(base)} USDC</strong>
      </div>
      <div className="purchasePriceBreakdown__item">
        <span>VAT <small>{VAT_RATE * 100}%</small></span>
        <strong>${formatUsdc(vat)} USDC</strong>
      </div>
      <div className="purchasePriceBreakdown__item">
        <span>Processing <small>{PROCESSING_FEE_RATE * 100}%</small></span>
        <strong>${formatUsdc(fee)} USDC</strong>
      </div>
      <div className="purchasePriceBreakdown__total">
        <span>Total payable</span>
        <strong>{totalLabel}</strong>
      </div>
      {paymentMethod === "HBX" && (
        <small className="purchasePriceBreakdown__estimate">
          {usdcToHbxRate > 0
            ? `Estimate at ${formatHbx(usdcToHbxRate)} HBX per USDC. The payment server sets the final amount.`
            : "The payment server calculates the final HBX amount, shown in your wallet before approval."}
        </small>
      )}
    </div>
  );
}

export function PaymentSuccessDialog({
  title = "Payment Successful!",
  message,
  txSignature,
  onClose,
  onDownloadReceipt,
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadError("");
    try {
      await onDownloadReceipt();
    } catch (err) {
      console.error("Receipt download failed:", err);
      setDownloadError("Couldn't generate the receipt. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="buyModalOverlay" onClick={onClose}>
      <div
        className="buyModal successModal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="successModalIcon">
          <CheckIcon />
        </div>
        <h3>{title}</h3>
        <p>
          {message}
          {txSignature && (
            <>
              {" "}
              Tx:{" "}
              <a
                className="successModalTxLink"
                href={`https://solscan.io/tx/${txSignature}`}
                target="_blank"
                rel="noopener noreferrer"
                title={txSignature}
              >
                {txSignature.slice(0, 16)}…
              </a>
            </>
          )}
        </p>
        {onDownloadReceipt && (
          <button
            type="button"
            className="buyModalSecondary"
            onClick={handleDownload}
            disabled={isDownloading}
          >
            <DownloadIcon />
            {isDownloading ? "Preparing PDF..." : "Download Proof of Payment (PDF)"}
          </button>
        )}
        {downloadError && (
          <p className="buyModalAlert buyModalAlert--error" role="alert">
            {downloadError}
          </p>
        )}
        <button type="button" className="buyModalSubmit" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
