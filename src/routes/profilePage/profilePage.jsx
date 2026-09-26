import Chat from "../../components/chat/Chat";
import List from "../../components/list/List";
import "./profilePage.scss";
import apiRequest from "../../lib/apiRequest";
import { Await, Link, useLoaderData } from "react-router-dom";
import { Suspense, useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { useToastStore } from "../../lib/toastStore";
import { usePlatform } from "../../lib/usePlatform";
import InfoTooltip from "../../components/infoTooltip/InfoTooltip";
import { getStoredWalletId, WALLET_PROVIDERS } from "../../walletProviders";
import ErrorState from "../../components/errorState/ErrorState";
import { buyHbxTokens, HBX_PURCHASE_STATUS } from "../../lib/hbxPurchase";
import { describePaymentError, describeWalletError } from "../../lib/paymentErrors";
import {
  formatUsdc,
  formatHbx,
  getPriceBreakdown,
  USDC_TO_HBX_RATE,
} from "../../lib/paymentPricing";
import { downloadPaymentReceipt } from "../../lib/paymentReceipt";
import {
  PaymentDialog,
  PaymentSuccessDialog,
  PriceBreakdown,
} from "../../components/paymentDialog/PaymentDialog";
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

const formatBookingDate = (value) => {
  if (!value) return "Date not available";
  const dateOnly = String(value).slice(0, 10);
  return new Date(`${dateOnly}T00:00:00.000Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

function BookingPanel({ bookings, currentUser }) {
  if (!bookings.length) {
    return (
      <div className="bookingEmptyState">
        <span aria-hidden="true">▣</span>
        <h3>No bookings yet</h3>
        <p>Your completed and pending property bookings will appear here.</p>
      </div>
    );
  }

  const downloadReceipt = (booking) => {
    const breakdown = getPriceBreakdown(booking.usdcAmount);
    return downloadPaymentReceipt({
      kind: "deposit",
      heading: "Property Deposit",
      reference: booking.intentId,
      date: booking.completedAt || booking.createdAt,
      details: [
        ["Paid by", currentUser?.username],
        ["Paid to", booking.ownerUsername],
        ["Property", [booking.postTitle, booking.postSuburb].filter(Boolean).join(", ")],
        ["Dates of stay", `${formatBookingDate(booking.stayStart)} – ${formatBookingDate(booking.stayEnd)}`],
        ["Payer wallet", booking.walletAddress],
        ["Payment method", "USDC on Solana"],
      ],
      amounts: [
        ["Deposit", formatUsdc(breakdown.base)],
        ["VAT (16%)", formatUsdc(breakdown.vat)],
        ["Processing (1%)", formatUsdc(breakdown.fee)],
      ],
      total: formatUsdc(breakdown.total),
      signature: booking.signature,
    });
  };

  return (
    <div className="bookingList">
      {bookings.map((booking) => (
        <article className="bookingCard" key={booking.id}>
          <div className="bookingCardHeader">
            <div>
              <span className="bookingEyebrow">{booking.role === "host" ? "Hosted booking" : "Your stay"}</span>
              <h3>{booking.postTitle}</h3>
              {booking.postSuburb && <p>{booking.postSuburb}</p>}
            </div>
            <span className={`bookingStatus bookingStatus--${booking.status}`}>
              {booking.status === "completed" ? "Confirmed" : "Payment pending"}
            </span>
          </div>
          <div className="bookingDetailsGrid">
            <div><span>Stay</span><strong>{formatBookingDate(booking.stayStart)} – {formatBookingDate(booking.stayEnd)}</strong></div>
            <div><span>{booking.role === "host" ? "Guest" : "Host"}</span><strong>{booking.role === "host" ? booking.guestUsername : booking.ownerUsername}</strong></div>
            <div><span>Deposit</span><strong>{formatUsdc(booking.usdcAmount)} USDC</strong></div>
            <div><span>Booking reference</span><strong>{booking.intentId}</strong></div>
          </div>
          {booking.status === "completed" && booking.role === "guest" && (
            <button type="button" className="bookingReceiptButton" onClick={() => downloadReceipt(booking)}>
              Download receipt
            </button>
          )}
        </article>
      ))}
    </div>
  );
}

function TeamPanel({ onMembersChange }) {
  const [members, setMembers] = useState([]);
  const [sharedPosts, setSharedPosts] = useState([]);
  const [sharedByMe, setSharedByMe] = useState([]);
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [verificationStarted, setVerificationStarted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const showToast = useToastStore((state) => state.showToast);

  const loadTeamData = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [teamResponse, sharedResponse, sharedByMeResponse] = await Promise.all([
        apiRequest.get("/users/team"),
        apiRequest.get("/posts/shared-with-me"),
        apiRequest.get("/posts/shared-by-me"),
      ]);
      const nextMembers = Array.isArray(teamResponse.data) ? teamResponse.data : [];
      setMembers(nextMembers);
      setSharedPosts(Array.isArray(sharedResponse.data) ? sharedResponse.data : []);
      setSharedByMe(Array.isArray(sharedByMeResponse.data) ? sharedByMeResponse.data : []);
      onMembersChange?.(nextMembers);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn't load your team right now.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTeamData();
  }, []);

  const handleRequestCode = async (event) => {
    event.preventDefault();
    if (isSubmitting || !username.trim()) return;
    setIsSubmitting(true);
    try {
      const response = await apiRequest.post("/users/team/request-otp", { username: username.trim() });
      setVerificationStarted(true);
      setCode("");
      showToast(response.data?.message || "Verification code sent to your account email.");
    } catch (requestError) {
      showToast(requestError.response?.data?.message || "Couldn't send a verification code.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMember = async (event) => {
    event.preventDefault();
    if (isSubmitting || !code.trim()) return;
    setIsSubmitting(true);
    try {
      await apiRequest.post("/users/team", { username: username.trim(), code: code.trim() });
      setUsername("");
      setCode("");
      setVerificationStarted(false);
      showToast("Teammate added. You can now assign them to a listing.");
      await loadTeamData();
    } catch (requestError) {
      showToast(requestError.response?.data?.message || "Couldn't add that teammate.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveMember = async (member) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await apiRequest.delete(`/users/team/${member.id}`);
      showToast("Teammate removed and their listing access revoked.");
      await loadTeamData();
    } catch (requestError) {
      showToast(requestError.response?.data?.message || "Couldn't remove that teammate.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="teamPanel">
      <section className="teamSection">
        <div className="teamSectionHeading">
          <div>
            <span className="profileEyebrow">Delegate with confidence</span>
            <h3>My team</h3>
            <p>Add a Cradle user, then assign them to listings. They can view the property and help answer new inquiries.</p>
          </div>
        </div>
        <form className="teamAddForm" onSubmit={verificationStarted ? handleAddMember : handleRequestCode}>
          <label>
            Cradle username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={verificationStarted || isSubmitting}
              autoComplete="off"
              placeholder="Enter their username"
              required
            />
          </label>
          {verificationStarted && (
            <label>
              Email verification code
              <input
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6 digit code"
                required
              />
            </label>
          )}
          <div className="teamAddActions">
            <button type="submit" disabled={isSubmitting || !username.trim() || (verificationStarted && code.length !== 6)}>
              {isSubmitting ? "Please wait…" : verificationStarted ? "Verify and add teammate" : "Send verification code"}
            </button>
            {verificationStarted && (
              <button type="button" className="teamSecondaryAction" onClick={() => { setVerificationStarted(false); setCode(""); }} disabled={isSubmitting}>
                Change username
              </button>
            )}
          </div>
        </form>
        {isLoading ? <p className="teamLoading">Loading team…</p> : error ? (
          <div className="teamLoadError" role="alert"><span>{error}</span><button type="button" onClick={loadTeamData}>Try again</button></div>
        ) : members.length ? (
          <ul className="teamMemberList">
            {members.map((member) => (
              <li key={member.id}>
                <div className="teamMemberAvatar" aria-hidden="true">{member.username?.slice(0, 1)?.toUpperCase() || "?"}</div>
                <div className="teamMemberIdentity"><strong>{member.username}</strong><span>{member.email}</span></div>
                <button type="button" onClick={() => handleRemoveMember(member)} disabled={isSubmitting}>Remove</button>
              </li>
            ))}
          </ul>
        ) : <p className="teamEmpty">Your team is empty. Add a teammate above to delegate listing inquiries.</p>}
      </section>

      <section className="teamSection sharedListingsSection">
        <div className="teamSectionHeading">
          <div>
            <span className="profileEyebrow">Read-only access</span>
            <h3>Shared with me</h3>
            <p>Listings assigned to you by their owners. Open Messages and choose Shared listings to find the conversation with the owner and renter.</p>
          </div>
          <button type="button" className="teamRefreshButton" onClick={loadTeamData} disabled={isLoading}>
            {isLoading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        {!isLoading && !error && <List posts={sharedPosts} perPage={2} emptyTitle="No listings shared with you" emptyMessage="When an owner assigns you to a listing, it will appear here." />}
      </section>

      <section className="teamSection assignedListingsSection">
        <div className="teamSectionHeading">
          <div>
            <span className="profileEyebrow">Your assignments</span>
            <h3>Shared by me</h3>
            <p>Properties you've assigned to team members. Each agent can view the listing and join new inquiries.</p>
          </div>
        </div>
        {!isLoading && !error && <List posts={sharedByMe} perPage={2} emptyTitle="No listings assigned" emptyMessage="Choose a team member in a listing's Visibility and sharing controls to assign them." />}
      </section>
    </div>
  );
}

function ProfilePage() {
  const data = useLoaderData();
  const { isMobile, isMobileWeb, isPWA } = usePlatform();

  const { updateUser, currentUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const [isBuyingRewards, setIsBuyingRewards] = useState(false);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("USDC");
  // Inline replacement for what used to be showToast(..., "error") calls
  // inside the buy-tokens flow. Those toasts render in the corner of the
  // screen while the user's attention is on this centered modal (often
  // mid-approval in their wallet app), so wallet/purchase errors were easy
  // to miss entirely. { type: 'error' | 'info', message } — null when
  // there's nothing to show. Cleared whenever the modal (re)opens or the
  // token amount changes, so a stale error doesn't linger after the thing
  // that caused it has changed.
  const [buyModalAlert, setBuyModalAlert] = useState(null);
  // Set once a purchase completes; drives the success dialog and its
  // proof-of-payment PDF.
  const [lastPurchase, setLastPurchase] = useState(null);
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
  const [listingTab, setListingTab] = useState("mine");
  const [teamMembers, setTeamMembers] = useState([]);
  const [referral, setReferral] = useState(null);
  const [referralCopied, setReferralCopied] = useState(false);
  const [isMessagesCollapsed, setIsMessagesCollapsed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest.get("/users/team")
      .then((response) => {
        if (!cancelled && Array.isArray(response.data)) setTeamMembers(response.data);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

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
  // VAT (16%) and the 1% processing charge are disclosed in the dialog
  // before the customer confirms -- see lib/paymentPricing.js.
  const usdcDisplay = formatUsdc(usdcAmount);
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
        paymentMethod,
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
        setBuyModalAlert({ type: "error", message: describeWalletError(result.reason) });
        setIsBuyingRewards(false);
        return;
      }

      updateUser({
        ...currentUser,
        rewardPoints: result.rewardBalance,
      });

      setShowBuyModal(false);
      setLastPurchase({
        signature: result.signature,
        tokens: numericTokenAmount,
        paymentMethod,
        breakdown: getPriceBreakdown(usdcAmount),
        hbxTotal:
          USDC_TO_HBX_RATE > 0
            ? getPriceBreakdown(usdcAmount).total * USDC_TO_HBX_RATE
            : null,
        walletAddress,
        date: new Date(),
      });
    } catch (err) {
      console.error("Token purchase failed:", err);
      setBuyModalAlert({
        type: "error",
        message: describePaymentError(
          err,
          "Unable to complete token purchase. Please try again.",
        ),
      });
    } finally {
      setIsBuyingRewards(false);
    }
  };

  const handleDownloadTokenReceipt = () =>
    downloadPaymentReceipt({
      kind: "tokens",
      heading: "Token Purchase",
      reference: lastPurchase.signature || "token-purchase",
      date: lastPurchase.date,
      details: [
        ["Paid by", currentUser.username],
        ["Paid to", "Cradle"],
        ["Tokens credited", String(lastPurchase.tokens)],
        ["Payer wallet", lastPurchase.walletAddress],
        ["Payment method", `${lastPurchase.paymentMethod} on Solana`],
      ],
      amounts: [
        ["Token price", formatUsdc(lastPurchase.breakdown.base)],
        ["VAT (16%)", formatUsdc(lastPurchase.breakdown.vat)],
        ["Processing (1%)", formatUsdc(lastPurchase.breakdown.fee)],
      ],
      total:
        lastPurchase.paymentMethod === "HBX"
          ? lastPurchase.hbxTotal === null
            ? ""
            : formatHbx(lastPurchase.hbxTotal)
          : formatUsdc(lastPurchase.breakdown.total),
      totalDisplay:
        lastPurchase.paymentMethod === "HBX" && lastPurchase.hbxTotal === null
          ? "See the Solana transaction for the exact HBX amount"
          : undefined,
      paymentCurrency: lastPurchase.paymentMethod,
      signature: lastPurchase.signature,
    });

  return (
    <div className="profilePage">
      <div className="details">
        <div className="wrapper">
          <div className="title">
            <h1>Account</h1>
            <div className="titleActions">
              <Link to="/profile/update">
                <button>Update Profile</button>
              </Link>
              <Link to="/profile/payments">
                <button>Setup Payments</button>
              </Link>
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
          <section className="profileListings" aria-labelledby="profile-listings-title">
            <div className="profileListingsHeader">
              <div>
                <span className="profileEyebrow">Manage your properties</span>
                <h2 id="profile-listings-title">Your listings</h2>
              </div>
              <Link to="/add" className="createListingButton">Create a listing</Link>
            </div>
            <div className="profileListingTabs" role="tablist" aria-label="Property lists">
              <button
                type="button"
                role="tab"
                id="my-listings-tab"
                aria-selected={listingTab === "mine"}
                aria-controls="profile-listings-panel"
                className={listingTab === "mine" ? "active" : ""}
                onClick={() => setListingTab("mine")}
              >My properties</button>
              <button
                type="button"
                role="tab"
                id="saved-listings-tab"
                aria-selected={listingTab === "saved"}
                aria-controls="profile-listings-panel"
                className={listingTab === "saved" ? "active" : ""}
                onClick={() => setListingTab("saved")}
              >Saved</button>
              <button
                type="button"
                role="tab"
                id="bookings-tab"
                aria-selected={listingTab === "bookings"}
                aria-controls="profile-listings-panel"
                className={listingTab === "bookings" ? "active" : ""}
                onClick={() => setListingTab("bookings")}
              >Bookings</button>
              <button
                type="button"
                role="tab"
                id="team-tab"
                aria-selected={listingTab === "team"}
                aria-controls="profile-listings-panel"
                className={listingTab === "team" ? "active" : ""}
                onClick={() => setListingTab("team")}
              >My team</button>
            </div>
            <div id="profile-listings-panel" role="tabpanel" aria-labelledby={listingTab === "mine" ? "my-listings-tab" : listingTab === "saved" ? "saved-listings-tab" : listingTab === "bookings" ? "bookings-tab" : "team-tab"}>
              {listingTab === "team" ? (
                <TeamPanel onMembersChange={setTeamMembers} />
              ) : listingTab === "bookings" ? (
                <Suspense fallback={<div className="bookingLoading">Loading bookings…</div>}>
                  <Await
                    resolve={data.bookingResponse}
                    errorElement={
                      <ErrorState
                        title="Bookings didn't load"
                        message="We couldn't fetch your bookings. Check your connection and try again."
                      />
                    }
                  >
                    {(bookingResponse) => (
                      <BookingPanel
                        bookings={Array.isArray(bookingResponse.data) ? bookingResponse.data : []}
                        currentUser={currentUser}
                      />
                    )}
                  </Await>
                </Suspense>
              ) : (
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
                listingTab === "mine" ? (
                  <List
                    posts={postResponse.data.userPosts.filter((p) => !deletedPostIds.includes(p.id))}
                    perPage={2}
                    showDeleteButton
                    onDeleted={handlePostDeleted}
                    showAvailabilityToggle
                    teamMembers={teamMembers}
                    emptyTitle="No properties yet"
                    emptyMessage="Create a listing to start sharing your property with renters."
                  />
                ) : (
                  <List
                    posts={postResponse.data.savedPosts.filter((p) => !unsavedPostIds.includes(p.id))}
                    perPage={2}
                    showUnsaveButton
                    onUnsaved={handlePostUnsaved}
                    emptyTitle="Nothing saved yet"
                    emptyMessage="Save a listing from its page and it will be waiting here."
                  />
                )
              )}
            </Await>
          </Suspense>
              )}
            </div>
          </section>
        </div>
      </div>
      {showBuyModal && (
        <PaymentDialog
          title="Buy Tokens"
          alert={buyModalAlert}
          onDismissAlert={() => setBuyModalAlert(null)}
          onClose={() => {
            setShowBuyModal(false);
            setBuyModalAlert(null);
          }}
          onSubmit={handleBuyRewards}
          submitDisabled={isBuyingRewards || numericTokenAmount < effectiveMinTokens}
          submitTitle={
            numericTokenAmount < effectiveMinTokens
              ? `Minimum purchase is ${effectiveMinTokens} tokens.`
              : undefined
          }
          submitLabel={
            isBuyingRewards
              ? "Processing..."
              : numericTokenAmount < effectiveMinTokens
                ? `Minimum ${effectiveMinTokens} tokens`
                : "Buy Tokens"
          }
        >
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
            <fieldset className="paymentMethodPicker">
              <legend>Pay with</legend>
              <div className="paymentMethodOptions">
                <label className="paymentMethodOption">
                  <input
                    type="radio"
                    name="tokenPaymentMethod"
                    value="USDC"
                    checked={paymentMethod === "USDC"}
                    disabled={isBuyingRewards}
                    onChange={() => setPaymentMethod("USDC")}
                  />
                  <span>USDC</span>
                </label>
                <label className="paymentMethodOption">
                  <input
                    type="radio"
                    name="tokenPaymentMethod"
                    value="HBX"
                    checked={paymentMethod === "HBX"}
                    disabled={isBuyingRewards}
                    onChange={() => setPaymentMethod("HBX")}
                  />
                  <span>$HBX</span>
                </label>
              </div>
              {paymentMethod === "HBX" && (
                <p className="paymentMethodNote">
                  Your wallet signs and pays the network fee. Keep some SOL in
                  your wallet to complete checkout.
                </p>
              )}
            </fieldset>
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

            <PriceBreakdown
              baseLabel="Token price"
              baseUsdc={usdcAmount}
              paymentMethod={paymentMethod}
            />
        </PaymentDialog>
      )}

      {lastPurchase && (
        <PaymentSuccessDialog
          message="Your tokens have been credited to your account."
          txSignature={lastPurchase.signature}
          onClose={() => setLastPurchase(null)}
          onDownloadReceipt={handleDownloadTokenReceipt}
        />
      )}

      <div className={`chatContainer${isMessagesCollapsed ? " isCollapsed" : ""}`}>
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
              {(chatResponse) => (
                <Chat
                  chats={chatResponse.data}
                  onMessagesCollapseChange={setIsMessagesCollapsed}
                />
              )}
            </Await>
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
