import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
// Same card/form/danger-zone layout as Update Profile.
import "../profileUpdatePage/profileUpdatePage.scss";
import "./paymentSetupPage.scss";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";

function PaymentSetupPage() {
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    apiRequest
      .get("/users/payment-settings")
      .then((res) => {
        if (!cancelled) setSettings(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err.response?.data?.message || "Couldn't load your payment setup.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const tenantApiKey = apiKey.trim();
    if (!tenantApiKey) {
      setError("Enter your tenant API key.");
      return;
    }
    setError("");
    setIsSubmitting(true);

    try {
      const res = await apiRequest.put("/users/payment-settings", {
        tenantApiKey,
      });
      setSettings(res.data);
      setApiKey("");
      showToast("Payment setup saved!");
      navigate("/profile");
    } catch (err) {
      console.log(err);
      const message =
        err.response?.data?.message || "Unable to save payment setup.";
      setError(message);
      showToast(message, "error");
      setIsSubmitting(false);
    }
  };

  const closeRemoveModal = () => {
    if (!isRemoving) setShowRemoveModal(false);
  };

  const handleRemove = async () => {
    if (isRemoving) return;
    setIsRemoving(true);
    try {
      const res = await apiRequest.delete("/users/payment-settings");
      setSettings(res.data);
      setShowRemoveModal(false);
      showToast("Payment setup removed.");
    } catch (err) {
      console.log(err);
      showToast(
        err.response?.data?.message || "Unable to remove payment setup.",
        "error",
      );
    } finally {
      setIsRemoving(false);
    }
  };

  const configured = Boolean(settings?.configured);

  let status;
  if (loadError) {
    status = loadError;
  } else if (!settings) {
    status = "Checking your payment setup...";
  } else if (configured) {
    status = (
      <>
        Connected — key ending in <strong>••••{settings.keyHint}</strong>
        {settings.updatedAt &&
          ` (updated ${new Date(settings.updatedAt).toLocaleDateString()})`}
      </>
    );
  } else {
    status =
      "Not set up yet. Tenants can't pay deposits on your listings until you add a key.";
  }

  return (
    <div className="profileUpdatePage paymentSetupPage">
      <div className="updateCard">
        <h1>Setup Payments</h1>

        <div className="updateBody">
          <form onSubmit={handleSubmit}>
            <p className="setupIntro">
              Add the tenant API key from your payment account so tenants can
              pay deposits on your listings. Deposits settle straight to the
              wallets configured for that account.
            </p>

            <div
              className={`setupStatus${configured ? " setupStatus--active" : ""}`}
              role="status"
            >
              {status}
            </div>

            <div className="item">
              <label htmlFor="tenantApiKey">Tenant API key</label>
              <input
                id="tenantApiKey"
                name="tenantApiKey"
                type={showKey ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  configured
                    ? "Enter a new key to replace the current one"
                    : "Paste your tenant API key"
                }
                required
              />
            </div>
            <label className="showKeyToggle">
              <input
                type="checkbox"
                checked={showKey}
                onChange={(e) => setShowKey(e.target.checked)}
              />
              Show key
            </label>

            {error && <span className="error">{error}</span>}

            <button type="submit" disabled={isSubmitting || !apiKey.trim()}>
              {isSubmitting
                ? "Verifying key..."
                : configured
                  ? "Update Key"
                  : "Save Key"}
            </button>
          </form>

          <div className="setupAside">
            <span className="setupAsideIcon" aria-hidden="true">
              🔐
            </span>
            <ul>
              <li>Your key is encrypted before it's stored.</li>
              <li>It's never shown again — only its last 4 characters.</li>
              <li>Tenants pay in USDC and can download a PDF proof of payment.</li>
            </ul>
          </div>
        </div>

        {configured && (
          <div className="dangerZone">
            <div className="dangerText">
              <h2>Remove Payment Setup</h2>
              <p>
                Tenants won't be able to pay deposits on your listings until
                you add a key again.
              </p>
            </div>
            <button
              type="button"
              className="deleteAccountButton"
              onClick={() => setShowRemoveModal(true)}
            >
              Remove Key
            </button>
          </div>
        )}
      </div>

      {showRemoveModal && (
        <div
          className="deleteModalOverlay"
          onClick={closeRemoveModal}
          role="presentation"
        >
          <div
            className="deleteModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="removeKeyModalTitle"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="removeKeyModalTitle">Remove payment setup?</h2>
            <p>
              Your tenant API key will be deleted and the Pay Deposit button
              will disappear from your listings.
            </p>
            <div className="modalActions">
              <button
                type="button"
                className="cancelButton"
                onClick={closeRemoveModal}
                disabled={isRemoving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirmDeleteButton"
                onClick={handleRemove}
                disabled={isRemoving}
              >
                {isRemoving ? "Removing..." : "Remove Key"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PaymentSetupPage;
