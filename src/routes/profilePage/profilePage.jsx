import Chat from "../../components/chat/Chat";
import List from "../../components/list/List";
import "./profilePage.scss";
import apiRequest from "../../lib/apiRequest";
import { Await, Link, useLoaderData, useNavigate } from "react-router-dom";
import { Suspense, useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { useToastStore } from "../../lib/toastStore";
import { usePlatform } from "../../lib/usePlatform";
import InfoTooltip from "../../components/infoTooltip/InfoTooltip";
import { getStoredWalletId, WALLET_PROVIDERS } from "../../walletProviders";
import ErrorState from "../../components/errorState/ErrorState";
import { buyHbxTokens, HBX_PURCHASE_STATUS } from "../../lib/hbxPurchase";
import VerifiedBadge from "../../components/verifiedBadge/VerifiedBadge";

// Cap used purely to render the token balance as a progress bar. It does not
// represent an account limit — values above it simply render as a full bar.
const TOKEN_BALANCE_MAX = 1000;

// Fallback only — used if /hbx/rate can't be reached (offline, backend
// hiccup). The real rate always comes from the backend below, so this
// number never has to be kept in sync with REWARDS_PER_USDC by hand; see
// that constant in hbxPurchase.controller.js for why that matters.
const FALLBACK_REWARDS_PER_USDC = 10;

// The storefront-side minimum purchase, in tokens — independent of the
// current rate. Today rewardsPerUsdc happens to also be 10, so the two
// numbers match, but they mean different things: rewardsPerUsdc is a
// price (tokens per USDC), MIN_TOKEN_PURCHASE is a policy (smallest order
// we'll accept). Keeping this as its own constant means the minimum stays
// at 10 tokens even if the rate is ever tuned to something else — without
// this, a rate change would silently change the minimum too, since the
// stepper's floor used to just be "one step" (see effectiveMinTokens
// below, which is whichever of the two is larger). The backend's own
// /hbx/buy validation is the actual source of truth on what it will
// accept; this is purely to set correct customer expectations up front
// and avoid a round trip to discover the amount is too small.
const MIN_TOKEN_PURCHASE = 10;

function LogoutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg
      className="spin"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}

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

function CoinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 15.5c0 1 1 1.5 2.5 1.5s2.5-.6 2.5-1.6c0-2.2-5-1-5-3.2 0-1 1-1.6 2.5-1.6s2.5.5 2.5 1.5" />
      <path d="M12 7.5v1" />
      <path d="M12 15.5v1" />
    </svg>
  );
}

// Loading placeholders shown while the profile page's post/chat lists are
// still fetching (see the Suspense fallbacks below). Mirrors the shimmer
// treatment used for the post-edit skeleton on NewPostPage, just shaped to
// match a row of listing Cards / chat rows instead of a form.
function PostListSkeleton({ count = 2 }) {
  return (
    <div className="listSkeleton">
      {Array.from({ length: count }).map((_, i) => (
        <div className="skeletonCard" key={i}>
          <div className="skeletonThumb" />
          <div className="skeletonCardBody">
            <div className="skeletonLine short" />
            <div className="skeletonLine tiny" />
            <div className="skeletonLine price" />
            <div className="skeletonLine wide" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatListSkeleton({ count = 3 }) {
  return (
    <div className="chatSkeleton">
      {Array.from({ length: count }).map((_, i) => (
        <div className="skeletonChatRow" key={i}>
          <div className="skeletonAvatar" />
          <div className="skeletonChatBody">
            <div className="skeletonLine short" />
            <div className="skeletonLine wide" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProfilePage() {
  const data = useLoaderData();
  const { isMobile, isMobileWeb, isPWA } = usePlatform();

  const { updateUser, currentUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isBuyingRewards, setIsBuyingRewards] = useState(false);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  // Inline replacement for what used to be showToast(..., "error") calls
  // inside the buy-tokens flow. Those toasts render in the corner of the
  // screen while the user's attention is on this centered modal (often
  // mid-approval in their wallet app), so wallet/purchase errors were easy
  // to miss entirely. { type: 'error' | 'info', message } — null when
  // there's nothing to show. Cleared whenever the modal (re)opens or the
  // token amount changes, so a stale error doesn't linger after the thing
  // that caused it has changed.
  const [buyModalAlert, setBuyModalAlert] = useState(null);
  const [txSignature, setTxSignature] = useState(null);
  const [rewardsPerUsdc, setRewardsPerUsdc] = useState(
    FALLBACK_REWARDS_PER_USDC,
  );
  // Primary input is now the token amount itself (stepped by the current
  // rewardsPerUsdc rate, so every step moves the USDC price by a clean
  // whole number). The USDC price is derived from this, not the other way
  // around — see tokenAmount/usdcAmount below.
  const [tokenAmount, setTokenAmount] = useState(
    25 * FALLBACK_REWARDS_PER_USDC,
  );
  const [deletedPostIds, setDeletedPostIds] = useState([]);
  const [unsavedPostIds, setUnsavedPostIds] = useState([]);
  const [referral, setReferral] = useState(null);
  const [referralCopied, setReferralCopied] = useState(false);

  const handlePostDeleted = (postId) => {
    setDeletedPostIds((prev) => [...prev, postId]);
  };

  // Pulls the current reward rate from the backend so the "you'll receive
  // X" estimate below always matches what confirmHbxPurchase will actually
  // credit — see REWARDS_PER_USDC in hbxPurchase.controller.js. Falls back
  // to FALLBACK_REWARDS_PER_USDC (silently — this is a display estimate,
  // not the purchase itself) if the request fails.
  useEffect(() => {
    let cancelled = false;
    apiRequest
      .get("/hbx/rate")
      .then((res) => {
        if (!cancelled && typeof res.data?.rewardsPerUsdc === "number") {
          setRewardsPerUsdc(res.data.rewardsPerUsdc);
        }
      })
      .catch(() => {
        // Keep the fallback value — nothing to show the user here.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Referral code is generated lazily server-side on first request (see
  // getOrCreateReferralCode) rather than shipped with currentUser, so it's
  // fetched here instead of read off the auth context.
  useEffect(() => {
    let cancelled = false;
    apiRequest
      .get("/users/referral")
      .then((res) => {
        if (!cancelled) setReferral(res.data);
      })
      .catch(() => {
        // Nothing to show if this fails — the share card just stays hidden.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCopyReferral = async () => {
    if (!referral) return;
    const shareText = `Join Cradle and get bonus reward points! Use my referral code ${referral.referralCode} when you sign up${referral.referralUrl ? `: ${referral.referralUrl}` : "."}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Join Cradle", text: shareText });
        return;
      }
    } catch (err) {
      // AbortError specifically means the user saw the share sheet and
      // dismissed it -- that's a deliberate "no thanks", not a failure,
      // so respect it instead of silently copying to their clipboard
      // anyway and telling them "Copied!" for something they just
      // declined to share. Any OTHER error (share API present but
      // genuinely failed) still falls through to the clipboard fallback
      // below so the button does something rather than nothing.
      if (err?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setReferralCopied(true);
      setTimeout(() => setReferralCopied(false), 2000);
    } catch {
      // Clipboard API unavailable — nothing more we can do silently.
    }
  };

  const handlePostUnsaved = (postId) => {
    setUnsavedPostIds((prev) => [...prev, postId]);
  };

  // One "step" is worth exactly 1 USDC at the current rate, so the price
  // label always shows a clean number as the user taps +/-.
  const tokenStep = rewardsPerUsdc > 0 ? rewardsPerUsdc : FALLBACK_REWARDS_PER_USDC;
  // The floor a customer can actually reach via the stepper/input. Usually
  // equal to MIN_TOKEN_PURCHASE (10), but if the rate ever meant one step
  // was worth *more* than 10 tokens, the floor rises to match — you can
  // never buy a partial step anyway, so the real minimum is whichever of
  // the two is larger.
  const effectiveMinTokens = Math.max(tokenStep, MIN_TOKEN_PURCHASE);
  const numericTokenAmount = Number(tokenAmount) || 0;
  const usdcAmount =
    numericTokenAmount > 0 ? numericTokenAmount / tokenStep : 0;
  // The checkout total is disclosed before the customer confirms payment.
  // VAT is calculated at 16% of the base token price and the 1% payment
  // processing charge is calculated on the same base amount.
  const vatAmount = usdcAmount * 0.16;
  const processingFeeAmount = usdcAmount * 0.01;
  const totalPayableUsdc = usdcAmount + vatAmount + processingFeeAmount;
  const formatUsdc = (amount) =>
    (Math.round((amount + Number.EPSILON) * 100) / 100).toFixed(2);
  const usdcDisplay = formatUsdc(usdcAmount);
  const vatDisplay = formatUsdc(vatAmount);
  const processingFeeDisplay = formatUsdc(processingFeeAmount);
  const totalPayableDisplay = formatUsdc(totalPayableUsdc);
  const minPurchaseUsdcDisplay = (
    Math.round((effectiveMinTokens / tokenStep) * 100) / 100
  ).toString();
  // Live, as-you-type check — true the moment a customer has typed
  // *something* below the floor, before they've even blurred the field.
  // Excludes 0/empty so clearing the input to retype a new value doesn't
  // flash the warning for a field that's simply mid-edit.
  const isBelowMinimum =
    numericTokenAmount > 0 && numericTokenAmount < effectiveMinTokens;

  const handleIncrementTokens = () => {
    setBuyModalAlert(null);
    setTokenAmount((prev) => Math.max(effectiveMinTokens, Number(prev) || 0) + tokenStep);
  };

  const handleDecrementTokens = () => {
    setBuyModalAlert(null);
    setTokenAmount((prev) =>
      Math.max(effectiveMinTokens, (Number(prev) || 0) - tokenStep),
    );
  };

  // Below-minimum values are already communicated live by
  // .minPurchaseNotice switching to its warning state as the customer
  // types (see isBelowMinimum) — a toast here on top of that was telling
  // them the same thing twice, once inline and once in the corner of the
  // screen. Snapping the value back up is enough; the notice already
  // explained why before they even got here.
  const handleTokenAmountBlur = () => {
    setTokenAmount((prev) => {
      const n = Number(prev);
      if (!n || n < effectiveMinTokens) {
        return effectiveMinTokens;
      }
      return Math.round(n);
    });
  };

  const tokenBalance = currentUser.rewardPoints ?? 0;
  const tokenProgressPercent = Math.min(
    100,
    Math.max(0, (tokenBalance / TOKEN_BALANCE_MAX) * 100),
  );

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await Promise.all([
        apiRequest.post("/auth/logout"),
        new Promise((resolve) => setTimeout(resolve, 220)),
      ]);
      updateUser(null);
      showToast("Signed out successfully!");
      navigate("/");
    } catch (err) {
      console.log(err);
      showToast("Unable to sign out. Please try again.", "error");
      setIsLoggingOut(false);
    }
  };

  const handleBuyRewards = async () => {
    const walletId = getStoredWalletId();
    const walletAddress = localStorage.getItem("walletAddress");

    if (!walletAddress || !walletId || !WALLET_PROVIDERS[walletId]) {
      setBuyModalAlert({ type: "error", message: "Connect a wallet first to buy tokens." });
      return;
    }

    if (!numericTokenAmount || numericTokenAmount <= 0 || usdcAmount <= 0) {
      setBuyModalAlert({ type: "error", message: "Enter a valid token amount." });
      return;
    }

    if (numericTokenAmount < effectiveMinTokens) {
      setBuyModalAlert({
        type: "error",
        message: `Minimum purchase is ${effectiveMinTokens} tokens.`,
      });
      return;
    }

    setBuyModalAlert(null);
    setIsBuyingRewards(true);
    try {
      // The payment-intent / AML-check / wallet-reconnect / build / sign /
      // submit / confirm sequence lives in hbxPurchase.js so it can be unit
      // tested independently of this component — see that file for the
      // step-by-step breakdown.
      const result = await buyHbxTokens({
        usdcAmount,
        walletAddress,
        walletId,
        // The approval took too long and its blockhash expired, so
        // hbxPurchase.js is about to send the buyer back to the wallet app
        // to approve again for a fresh transaction -- tell them why before
        // that happens instead of letting the wallet reopen unexplained.
        // Inline (not a toast) because the modal is still open and about
        // to hand off to the wallet app again — the explanation needs to
        // still be visible when they come back to it.
        onRetry: () =>
          setBuyModalAlert({
            type: "info",
            message: "That approval took too long. Please approve again in your wallet.",
          }),
      });

      if (result.status === HBX_PURCHASE_STATUS.WALLET_ERROR) {
        if (result.reason === "wallet_account_mismatch") {
          setBuyModalAlert({
            type: "error",
            message: "Your wallet account changed. Reconnect it and try again.",
          });
        } else if (result.reason === "wallet_not_installed") {
          setBuyModalAlert({ type: "error", message: "Please reconnect your wallet." });
        } else {
          setBuyModalAlert({
            type: "error",
            message: "Could not connect your wallet. Please try again.",
          });
        }
        setIsBuyingRewards(false);
        return;
      }

      setTxSignature(result.signature);

      updateUser({
        ...currentUser,
        rewardPoints: result.rewardBalance,
      });

      setShowBuyModal(false);
      setShowSuccessModal(true);
    } catch (err) {
      console.error("Token purchase failed:", err);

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
        setBuyModalAlert({
          type: "error",
          message: `Couldn't reach ${host} — it may still be waking up from being idle. Please try again in a moment.`,
        });
        return;
      }

      const rawMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "";

      const message = String(rawMessage);

      if (/no (USDC|HBX|USDT) token account|no (USDC|HBX|USDT) account|token account/i.test(message)) {
        setBuyModalAlert({
          type: "error",
          message: "Your wallet does not have a USDC account. Create a USDC token account and try again.",
        });
      } else if (/insufficient (USDC|HBX|USDT) balance|wallet holds|insufficient funds/i.test(message)) {
        setBuyModalAlert({
          type: "error",
          message: message || "You do not have enough USDC to complete this payment.",
        });
      } else {
        setBuyModalAlert({
          type: "error",
          message: message || "Unable to complete token purchase. Please try again.",
        });
      }
    } finally {
      setIsBuyingRewards(false);
    }
  };

  return (
    <div className={`profilePage ${isLoggingOut ? "isLoggingOut" : ""}`}>
      <div className="details">
        <div className="wrapper">
          <div className="title">
            <h1>User Information</h1>
            <div className="titleActions">
              <Link to="/profile/update">
                <button>Update Profile</button>
              </Link>
              <button
                type="button"
                className="logoutIconButton"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-busy={isLoggingOut}
                aria-label={isLoggingOut ? "Signing out..." : "Logout"}
                title={isLoggingOut ? "Signing out..." : "Logout"}
              >
                {isLoggingOut ? <SpinnerIcon /> : <LogoutIcon />}
              </button>
            </div>
          </div>
          <div className="info">
            <div className="profileBanner" aria-hidden="true">
              <span className="profileBannerBlob profileBannerBlob--one" />
              <span className="profileBannerBlob profileBannerBlob--two" />
              <span className="profileBannerDots" />
            </div>
            <div className="profileBody">
            <div className="profileIdentity">
              <div className="profileAvatarWrap">
                <img
                  className="profileAvatar"
                  src={currentUser.avatar || "noavatar.jpg"}
                  alt=""
                />
                {currentUser.isVerified && (
                  <span className="profileVerifiedBadge">
                    <VerifiedBadge className="profileVerifiedBadgeIcon" />
                  </span>
                )}
              </div>
              <h2 className="profileUsername">{currentUser.username}</h2>
            </div>
            <button
                type="button"
                className="buyHbxButton"
                onClick={() => {
                  setBuyModalAlert(null);
                  setShowBuyModal(true);
                }}
              >
                <CoinIcon />
                Buy Tokens
              </button>

            <div className="tokenAndReferralRow">
              <div
                className="tokenBalanceButton"
                role="group"
                aria-label={`Token balance: ${tokenBalance}`}
              >
                <span className="tokenBalanceLabelRow">
                  <span className="tokenBalanceLabel">Token Balance</span>
                  <InfoTooltip
                    label="About buying tokens"
                    variant="dot"
                  >
                    <strong>Buying tokens</strong>
                    <ul>
                      <li>1 USDC = {rewardsPerUsdc} tokens</li>
                      <li>Minimum purchase: {effectiveMinTokens} tokens</li>
                      <li>Paid on-chain with USDC from a connected wallet</li>
                    </ul>
                  </InfoTooltip>
                </span>
                <span className="tokenBalanceValue">{tokenBalance}</span>
                <LinearProgress
                  variant="determinate"
                  value={tokenProgressPercent}
                  className="tokenBalanceProgress"
                  sx={{
                    width: "100%",
                    height: 8,
                    borderRadius: 8,
                    backgroundColor: "rgba(255,255,255,0.35)",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 8,
                      background:
                        "linear-gradient(90deg, #ffffff 0%, #d8f3ff 100%)",
                    },
                  }}
                />
              </div>
              {referral && (
                <div className="referralCard">
                  <div className="referralCardHeader">
                    <span className="referralCardIcon">🎁</span>
                    <h3>Invite a friend</h3>
                  </div>
                  <p>
                    You both get {referral.rewardAmount} bonus tokens once
                    they send their first message, listing, or review.
                  </p>
                  <div className="referralCodeRow">
                    <span className="referralCode">
                      {referral.referralCode}
                    </span>
                    <button type="button" onClick={handleCopyReferral}>
                      {referralCopied ? "Copied!" : "Share"}
                    </button>
                  </div>
                </div>
              )}
            </div>
            {(isMobile || isMobileWeb || isPWA) && (
              <div className="mobileTokenNotice">
                <div className="noticeHeader">
                  <span className="noticeIcon">💡</span>
                  <span className="noticeTitle">Desktop Token Purchase</span>
                </div>
                <p>
                  Tokens can also be bought on desktop web at{" "}
                  <a
                    href="https://cradlebeta.habixgroup.top"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    cradlebeta.habixgroup.top
                  </a>{" "}
                  in case of mobile wallet issues.
                </p>
              </div>
            )}
            </div>
          </div>
          <div className="title">
            <h1>My Listings</h1>
            <Link to="/add">
              <button>Create New Post</button>
            </Link>
          </div>
          <Suspense fallback={<PostListSkeleton count={4} />}>
            <Await
              resolve={data.postResponse}
              errorElement={
                <ErrorState
                  title="Listings didn't load"
                  message="We couldn't fetch your listings. Check your connection and try again."
                />
              }
            >
              {(postResponse) => (
                <List
                  posts={postResponse.data.userPosts.filter(
                    (p) => !deletedPostIds.includes(p.id),
                  )}
                  perPage={2}
                  showDeleteButton
                  onDeleted={handlePostDeleted}
                  showAvailabilityToggle
                  emptyTitle="No listings yet"
                  emptyMessage="Anything you post shows up here, where you can edit it or take it down."
                />
              )}
            </Await>
          </Suspense>
          <div className="title">
            <h1>Saved Listings</h1>
          </div>
          <Suspense fallback={<PostListSkeleton count={4} />}>
            <Await
              resolve={data.postResponse}
              errorElement={
                <ErrorState
                  title="Saved listings didn't load"
                  message="We couldn't fetch your saved listings. Check your connection and try again."
                />
              }
            >
              {(postResponse) => (
                <List
                  posts={postResponse.data.savedPosts.filter(
                    (p) => !unsavedPostIds.includes(p.id),
                  )}
                  perPage={2}
                  showUnsaveButton
                  onUnsaved={handlePostUnsaved}
                  emptyTitle="Nothing saved yet"
                  emptyMessage="Save a listing from its page and it'll be waiting here."
                />
              )}
            </Await>
          </Suspense>
        </div>
      </div>
      {showBuyModal && (
        <div
          className="buyModalOverlay"
          onClick={() => {
            setShowBuyModal(false);
            setBuyModalAlert(null);
          }}
        >
          <div className="buyModal" onClick={(e) => e.stopPropagation()}>
            <div className="buyModalHeader">
              <div className="buyModalTitle">
                <span className="buyModalIcon">$</span>
                <h3>Buy Tokens</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowBuyModal(false);
                  setBuyModalAlert(null);
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            {buyModalAlert && (
              <p
                className={`buyModalAlert buyModalAlert--${buyModalAlert.type}`}
                role="alert"
              >
                <span aria-hidden="true">
                  {buyModalAlert.type === "error" ? "⚠️" : "ℹ️"}
                </span>{" "}
                {buyModalAlert.message}
                <button
                  type="button"
                  className="buyModalAlertClose"
                  onClick={() => setBuyModalAlert(null)}
                  aria-label="Dismiss"
                >
                  ×
                </button>
              </p>
            )}
            <p
              className={`minPurchaseNotice${isBelowMinimum ? " minPurchaseNotice--warning" : ""}`}
              id="minPurchaseHint"
              role={isBelowMinimum ? "alert" : undefined}
            >
              <span aria-hidden="true">{isBelowMinimum ? "⚠️" : "ℹ️"}</span>{" "}
              {isBelowMinimum ? (
                <>Minimum purchase is <strong>{effectiveMinTokens} tokens</strong>.</>
              ) : (
                <>
                  Minimum purchase: <strong>{effectiveMinTokens} tokens</strong> (${minPurchaseUsdcDisplay} USDC)
                </>
              )}
            </p>
            <label>
              Token amount
              <div className="tokenStepper">
                <button
                  type="button"
                  className="stepperBtn stepperBtnMinus"
                  onClick={handleDecrementTokens}
                  disabled={numericTokenAmount <= effectiveMinTokens}
                  aria-label="Decrease token amount"
                >
                  −
                </button>
                <input
                  type="number"
                  className="stepperInput"
                  min={effectiveMinTokens}
                  step={tokenStep}
                  inputMode="numeric"
                  value={tokenAmount}
                  onChange={(e) => {
                    setBuyModalAlert(null);
                    setTokenAmount(e.target.value);
                  }}
                  onBlur={handleTokenAmountBlur}
                  aria-label="Token amount"
                  aria-describedby="minPurchaseHint"
                />
                <button
                  type="button"
                  className="stepperBtn stepperBtnPlus"
                  onClick={handleIncrementTokens}
                  aria-label="Increase token amount"
                >
                  +
                </button>
                <span className="stepperPrice">${usdcDisplay} USDC</span>
              </div>
            </label>

            <div className="purchasePriceBreakdown" aria-live="polite">
              <div className="purchasePriceBreakdown__item">
                <span>Token price</span>
                <strong>${usdcDisplay}</strong>
              </div>
              <div className="purchasePriceBreakdown__item">
                <span>VAT <small>16%</small></span>
                <strong>${vatDisplay}</strong>
              </div>
              <div className="purchasePriceBreakdown__item">
                <span>Processing <small>1%</small></span>
                <strong>${processingFeeDisplay}</strong>
              </div>
              <div className="purchasePriceBreakdown__total">
                <span>Total payable</span>
                <strong>${totalPayableDisplay} USDC</strong>
              </div>
            </div>

            <button
              type="button"
              className="buyModalSubmit"
              onClick={handleBuyRewards}
              disabled={isBuyingRewards || numericTokenAmount < effectiveMinTokens}
              title={
                numericTokenAmount < effectiveMinTokens
                  ? `Minimum purchase is ${effectiveMinTokens} tokens.`
                  : undefined
              }
            >
              {isBuyingRewards
                ? "Processing..."
                : numericTokenAmount < effectiveMinTokens
                  ? `Minimum ${effectiveMinTokens} tokens`
                  : "Buy Tokens"}
            </button>
          </div>
        </div>
      )}

      {showSuccessModal && (
        <div
          className="buyModalOverlay"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            className="buyModal successModal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="successModalIcon">
              <CheckIcon />
            </div>
            <h3>Payment Successful!</h3>
            <p>
              Your tokens have been credited to your account.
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
            <button
              type="button"
              className="buyModalSubmit"
              onClick={() => setShowSuccessModal(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="chatContainer">
        <div className="wrapper">
          <Suspense fallback={<ChatListSkeleton count={4} />}>
            <Await
              resolve={data.chatResponse}
              errorElement={
                <ErrorState
                  title="Messages didn't load"
                  message="We couldn't fetch your conversations. Check your connection and try again."
                />
              }
            >
              {(chatResponse) => <Chat chats={chatResponse.data} />}
            </Await>
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
