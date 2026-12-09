import "./singlePage.scss";
import Slider from "../../components/slider/Slider";
import Map from "../../components/map/Map";
import { useNavigate, useLoaderData } from "react-router-dom";
import DOMPurify from "dompurify";
import { useContext, useState, useEffect, useRef } from "react";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import VerifiedBadge from "../../components/verifiedBadge/VerifiedBadge";
import RankBadge from "../../components/rankBadge/RankBadge";
import MostSoughtBadge from "../../components/mostSoughtBadge/MostSoughtBadge";
import AvailabilityBadge from "../../components/availabilityBadge/AvailabilityBadge";
import StarRating from "../../components/starRating/StarRating";
import Pagination from "../../components/pagination/Pagination";
import { getCurrencyAbbr } from "../../lib/currency";
import {
  UtilitiesIcon,
  PetIcon,
  IncomeIcon,
  SizeIcon,
  BedIcon,
  BathIcon,
  SchoolIcon,
  BusIcon,
  RestaurantIcon,
} from "../../components/featureIcons/FeatureIcons";

import { toTokenWording } from "../../lib/textHelpers";
import { getStoredWalletId, WALLET_PROVIDERS } from "../../walletProviders";
import { describePaymentError, describeWalletError } from "../../lib/paymentErrors";
import { formatUsdc, getPriceBreakdown } from "../../lib/paymentPricing";
import { downloadPaymentReceipt } from "../../lib/paymentReceipt";
import {
  PaymentDialog,
  PaymentSuccessDialog,
  PriceBreakdown,
} from "../../components/paymentDialog/PaymentDialog";

const MIN_DEPOSIT_USDC = 1;

const todayDateInputValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const formatStayDate = (value) => {
  if (!value) return "";
  return new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

function DepositIcon() {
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
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01M18 12h.01" />
    </svg>
  );
}

// Quick-select chips for the report dialog — tapping one fills the reason
// field so most reports need zero typing; still fully editable/free-text.
const REPORT_REASONS = [
  "Spam",
  "Fake listing",
  "Inappropriate content",
  "Misleading price or details",
];
const REPORT_REASON_MAX_LENGTH = 300;

function FlagIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

// Matches the options in newPostPage's utilities select, and the wording
// the assistant uses when it changes this field (cradleaiback's
// lib/assistantEdits.js).
const UTILITIES_LABELS = {
  owner: "Owner is responsible",
  tenant: "Tenant is responsible",
  shared: "Shared",
};

function SinglePage() {
  const post = useLoaderData();

  const [saved, setSaved] = useState(post.isSaved);
  const [isSending, setIsSending] = useState(false);
  const sendLockRef = useRef(false);
  const saveLockRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isOwnerVerified, setIsOwnerVerified] = useState(
    Boolean(post.user?.isVerified),
  );
  const [isTogglingVerified, setIsTogglingVerified] = useState(false);

  const { currentUser, updateUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(post.averageRating);
  const [reviewCount, setReviewCount] = useState(post.reviewCount || 0);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsTotalPages, setReviewsTotalPages] = useState(1);
  const [myRating, setMyRating] = useState(0);
  const [myComment, setMyComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showStayDatesDialog, setShowStayDatesDialog] = useState(false);
  const [stayStart, setStayStart] = useState("");
  const [stayEnd, setStayEnd] = useState("");
  const [stayDateAlert, setStayDateAlert] = useState("");
  const [bookedRanges, setBookedRanges] = useState(post.bookedRanges || []);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositAlert, setDepositAlert] = useState(null);
  const [isPayingDeposit, setIsPayingDeposit] = useState(false);
  const [completedDeposit, setCompletedDeposit] = useState(null);

  useEffect(() => {
    if (!showMenu) return;
    const closeMenu = () => setShowMenu(false);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, [showMenu]);

  const fetchReviews = (page) => {
    apiRequest
      .get(`/reviews/${post.id}`, { params: { page } })
      .then((res) => {
        setReviews(res.data.reviews || []);
        setAverageRating(res.data.averageRating);
        setReviewCount(res.data.reviewCount || 0);
        setReviewsTotalPages(res.data.pagination?.totalPages || 1);
      })
      .catch((err) => console.log(err));
  };

  useEffect(() => {
    fetchReviews(reviewsPage);
    // fetchReviews is redefined every render (it closes over post.id, which
    // never changes after mount) — including it here would refetch on every
    // render instead of just when the page actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, reviewsPage]);

  const handleReviewsPageChange = (page) => {
    setReviewsPage(page);
    document
      .querySelector(".reviewsSection")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!myRating) {
      showToast("Pick a star rating first.", "error");
      return;
    }
    setIsSubmittingReview(true);
    try {
      await apiRequest.post("/reviews", {
        postId: post.id,
        rating: myRating,
        comment: myComment.trim() || undefined,
      });
      fetchReviews(reviewsPage);
      setMyRating(0);
      setMyComment("");
      showToast("Review submitted!");
    } catch (err) {
      console.log(err);
      showToast(
        err.response?.data?.message || "Unable to submit review. Please try again.",
        "error",
      );
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleReportClick = () => {
    setShowMenu(false);
    setShowReportModal(true);
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) {
      showToast("Please enter a reason for the report.", "error");
      return;
    }
    setIsSubmittingReport(true);
    try {
      await apiRequest.post("/reports", {
        targetType: "POST",
        targetId: post.id,
        reason: reportReason,
      });
      showToast("Report submitted successfully!");
      setShowReportModal(false);
      setReportReason("");
      navigate("/");
    } catch (err) {
      console.log(err);
      showToast(err.response?.data?.message || "Failed to submit report.", "error");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const navigate = useNavigate();

  const handleSave = async () => {
    if (!currentUser) {
      navigate("/login");
      return;
    }

    // React state updates are asynchronous. On a slow Android WebView two
    // taps can enter this handler before the first setState has re-rendered.
    // A ref closes that tiny race window and makes save/unsave single-flight.
    if (saveLockRef.current) return;
    saveLockRef.current = true;
    setIsSaving(true);

    const wasSaved = saved;

    try {
      const res = wasSaved
        ? await apiRequest.delete(`/users/save/${post.id}`)
        : await apiRequest.post("/users/save", { postId: post.id });

      if (res.status < 200 || res.status >= 300) {
        throw new Error(res.data?.message || "Save/unsave failed");
      }

      // Do not optimistically change the UI. Android requests can be slow;
      // only show the new state after the server confirms the mutation.
      setSaved(!wasSaved);
      showToast(wasSaved ? "Listing removed from saved list!" : "Listing saved!");
    } catch (err) {
      console.log(err);
      showToast(
        err?.response?.data?.message ||
          (wasSaved
            ? "Unable to unsave listing. Please try again."
            : "Unable to save listing. Please try again."),
        "error",
      );
    } finally {
      saveLockRef.current = false;
      setIsSaving(false);
    }
  };

  const handleChatClick = async () => {
    if (!currentUser) {
      navigate("/login");
      return;
    }

    // Use a synchronous ref lock as well as state. This prevents two
    // /chats requests from being created by rapid taps before React has
    // rendered the disabled state.
    if (sendLockRef.current || isSending) return;
    sendLockRef.current = true;
    setIsSending(true);

    try {
      const res = await apiRequest.post("/chats", {
        receiverId: post.userId,
        postId: post.id,
      });
      const chatId = res.data.id;

      const text = {
        text: "Hi i'm interested in this listing at " + post.suburb,
      };

      // The backend checks the sender's reward balance and, if this is the
      // first message in this chat, spends the one-off unlock cost out of
      // it automatically. No wallet, no on-chain payment, no dialog here —
      // just send, and let the server tell us if the balance can't cover it.
      const sendRes = await apiRequest.post("/messages/" + chatId, text);

      // The server may have just spent this chat's one-off unlock cost out
      // of the sender's reward balance. currentUser is only ever updated
      // via updateUser (see AuthContext) — without this, the profile page
      // would keep showing the balance from before this send.
      if (sendRes.data.rewardPoints !== undefined) {
        updateUser({ ...currentUser, rewardPoints: sendRes.data.rewardPoints });
      }

      showToast("Message sent!");
      navigate("/profile");
    } catch (err) {
      console.log(err);
      const status = err?.response?.status;
      const message = toTokenWording(err?.response?.data?.message);

      showToast(
        status === 402
          ? (message ? `${message} (Tokens can also be bought on desktop web at cradlebeta.habixgroup.top)` : "Insufficient token balance. You can also buy tokens on desktop web at cradlebeta.habixgroup.top.")
          : "Unable to send message. Please try again.",
        status === 402 ? "info" : "error",
      );
    } finally {
      sendLockRef.current = false;
      setIsSending(false);
    }
  };

  const depositUsdc = Math.round((Number(depositAmount) || 0) * 100) / 100;
  const isDepositTooSmall = depositUsdc < MIN_DEPOSIT_USDC;
  const stayOverlapsBooking = Boolean(
    stayStart && stayEnd && bookedRanges.some((booking) =>
      stayStart < String(booking.stayEnd).slice(0, 10) &&
      String(booking.stayStart).slice(0, 10) < stayEnd,
    ),
  );
  const today = todayDateInputValue();
  const currentBooking = bookedRanges.find((booking) =>
    String(booking.stayStart).slice(0, 10) <= today &&
    today < String(booking.stayEnd).slice(0, 10),
  );

  const handleDepositClick = () => {
    if (!currentUser) {
      navigate("/login");
      return;
    }
    setStayDateAlert("");
    setShowStayDatesDialog(true);
  };

  const closeStayDatesDialog = () => {
    setShowStayDatesDialog(false);
    setStayDateAlert("");
  };

  const continueToDepositPayment = () => {
    if (!stayStart || !stayEnd) {
      setStayDateAlert("Choose both check-in and check-out dates.");
      return;
    }
    if (stayStart < todayDateInputValue()) {
      setStayDateAlert("Check-in must be today or a future date.");
      return;
    }
    if (stayEnd <= stayStart) {
      setStayDateAlert("Check-out must be after check-in.");
      return;
    }
    if (stayOverlapsBooking) {
      setStayDateAlert("Those dates are already booked. Choose another stay window.");
      return;
    }
    setStayDateAlert("");
    setDepositAlert(null);
    setShowStayDatesDialog(false);
    setShowDepositModal(true);
  };

  const closeDepositModal = () => {
    if (isPayingDeposit) return;
    setShowDepositModal(false);
    setDepositAlert(null);
  };

  const handlePayDeposit = async () => {
    const walletId = getStoredWalletId();
    const walletAddress = localStorage.getItem("walletAddress");

    if (!walletAddress || !walletId || !WALLET_PROVIDERS[walletId]) {
      setDepositAlert({ type: "error", message: "Connect a wallet first to pay a deposit." });
      return;
    }
    if (isDepositTooSmall) {
      setDepositAlert({
        type: "error",
        message: `Minimum deposit is ${MIN_DEPOSIT_USDC} USDC.`,
      });
      return;
    }

    setDepositAlert(null);
    setIsPayingDeposit(true);
    try {
      // Loaded on demand: pulls in @solana/web3.js, which most visitors to
      // a listing never need.
      const { payPropertyDeposit, HBX_PURCHASE_STATUS } = await import(
        "../../lib/hbxPurchase"
      );
      const result = await payPropertyDeposit({
        postId: post.id,
        usdcAmount: depositUsdc,
        walletAddress,
        walletId,
        stayStart,
        stayEnd,
        onRetry: () =>
          setDepositAlert({
            type: "info",
            message: "That approval took too long. Please approve again in your wallet.",
          }),
      });

      if (result.status === HBX_PURCHASE_STATUS.WALLET_ERROR) {
        setDepositAlert({ type: "error", message: describeWalletError(result.reason) });
        return;
      }

      setCompletedDeposit({
        ...result.deposit,
        signature: result.signature,
        walletAddress: result.deposit?.walletAddress || walletAddress,
        // The settled deposit's own amount -- on a recovered payment that's
        // the earlier deposit, not whatever is typed in the dialog now.
        breakdown: getPriceBreakdown(result.deposit?.usdcAmount ?? depositUsdc),
        recovered: result.recovered,
      });
      if (result.deposit?.stayStart && result.deposit?.stayEnd) {
        setBookedRanges((previous) => [
          ...previous,
          {
            stayStart: String(result.deposit.stayStart).slice(0, 10),
            stayEnd: String(result.deposit.stayEnd).slice(0, 10),
          },
        ]);
      }
      setShowDepositModal(false);
      setDepositAmount("");
      setStayStart("");
      setStayEnd("");
    } catch (err) {
      console.error("Deposit payment failed:", err);
      if (err.response?.data?.code === "DATES_UNAVAILABLE") {
        setShowDepositModal(false);
        setStayDateAlert(err.response.data.message || "Those dates have just been booked. Choose another stay window.");
        setShowStayDatesDialog(true);
        if (Array.isArray(err.response.data.bookedRanges)) {
          setBookedRanges(err.response.data.bookedRanges);
        }
      } else {
        setDepositAlert({
          type: "error",
          message: describePaymentError(
            err,
            "Unable to complete deposit payment. Please try again.",
          ),
        });
      }
    } finally {
      setIsPayingDeposit(false);
    }
  };

  const handleDownloadDepositReceipt = () => {
    const deposit = completedDeposit;
    return downloadPaymentReceipt({
      kind: "deposit",
      heading: "Property Deposit",
      reference: deposit.intentId,
      date: deposit.completedAt || new Date(),
      details: [
        ["Paid by", currentUser?.username],
        ["Paid to", deposit.ownerUsername],
        ["Property", [deposit.postTitle, deposit.postSuburb].filter(Boolean).join(", ")],
        ["Dates of stay", `${formatStayDate(deposit.stayStart)} – ${formatStayDate(deposit.stayEnd)}`],
        ["Payer wallet", deposit.walletAddress],
        ["Payment method", "USDC on Solana"],
      ],
      amounts: [
        ["Deposit", formatUsdc(deposit.breakdown.base)],
        ["VAT (16%)", formatUsdc(deposit.breakdown.vat)],
        ["Processing (1%)", formatUsdc(deposit.breakdown.fee)],
      ],
      total: formatUsdc(deposit.breakdown.total),
      signature: deposit.signature,
    });
  };

  const handleToggleVerified = async () => {
    if (isTogglingVerified) return;
    const nextValue = !isOwnerVerified;
    setIsTogglingVerified(true);
    try {
      await apiRequest.put("/users/verify/" + post.userId, {
        isVerified: nextValue,
      });
      setIsOwnerVerified(nextValue);
      showToast(
        nextValue ? "Owner marked as verified." : "Owner verification removed.",
      );
    } catch (err) {
      console.log(err);
      showToast(
        err.response?.data?.message || "Unable to update verification status.",
        "error",
      );
    } finally {
      setIsTogglingVerified(false);
    }
  };

  return (
    <div className="singlePage">
      <div className="details">
        <div className="wrapper">
          <Slider images={post.images} />
          <div className="info">
            <div className="top">
              <div className="post">
                <h1>
                  {post.title}
                  {isOwnerVerified && (
                    <VerifiedBadge className="inlineVerifiedBadge titleVerifiedBadge" />
                  )}
                  {post.rank && (
                    <RankBadge
                      rank={post.rank}
                      city={post.city}
                      cityListingCount={post.cityListingCount}
                    />
                  )}
                  {post.isMostSought && (
                    <MostSoughtBadge city={post.city} />
                  )}
                  <AvailabilityBadge
                    available={post.available !== false}
                    className="availabilityBadgeInline"
                  />
                </h1>
                <div className="address">
                  <img src="/pin.png" alt="" />
                  <span>{post.suburb}</span>
                </div>
                <StarRating value={averageRating} count={reviewCount} size={18} />
                <div className="price">
                  <span aria-hidden="true" style={{ color: "#8b8f96", marginRight: "0.35rem" }}>💳</span>
                  {post.price} {getCurrencyAbbr(post.city)}
                </div>
                <AvailabilityBadge
                  available={post.available !== false}
                  className="availabilityBadgeBelowPrice"
                />
                {currentUser?.role === "ADMIN" && (
                  <button
                    type="button"
                    className="verifyToggleButton"
                    onClick={handleToggleVerified}
                    disabled={isTogglingVerified}
                  >
                    {isTogglingVerified
                      ? "Updating..."
                      : isOwnerVerified
                        ? "Unverify Owner"
                        : "Verify Owner"}
                  </button>
                )}
              </div>
              {/* <div className="user">
                <img src={post.user.avatar} alt="" />
                <span>{post.user.username}</span>
              </div> */}
              {currentUser && post.userId !== currentUser.id && (
                <div className="menuContainer">
                  <button
                    className="menuTrigger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenu((prev) => !prev);
                    }}
                    aria-label="Options"
                  >
                    ⋮
                  </button>
                  {showMenu && (
                    <div className="menuDropdown">
                      <button onClick={handleReportClick}>Report Listing</button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div
              className="bottom"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(post.postDetail.desc),
              }}
            ></div>
          </div>
        </div>
      </div>
      <div className="features">
        <div className="wrapper">
          <p className="title">General</p>
          <div className="listVertical">
            <div className="feature">
              <UtilitiesIcon className="featureIcon" />
              <div className="featureText">
                <span>Utilities</span>
                {/* A three-way value was being rendered as a two-way
                    branch: "shared" — an option the edit form offers —
                    fell into the else and displayed as "Tenant is
                    responsible", stating the opposite of the policy to
                    anyone who chose it. An unset value did the same,
                    asserting a policy nobody had set. */}
                <p>{UTILITIES_LABELS[post.postDetail.utilities] || "Not specified"}</p>
              </div>
            </div>
            <div className="feature">
              <PetIcon className="featureIcon" />
              <div className="featureText">
                <span>Pet Policy</span>
                {post.postDetail.pet === "allowed" ? (
                  <p>Pets Allowed</p>
                ) : (
                  <p>Pets not Allowed</p>
                )}
              </div>
            </div>
            <div className="feature">
              <IncomeIcon className="featureIcon" />
              <div className="featureText">
                <span>Income Policy</span>
                <p>{post.postDetail.income}</p>
              </div>
            </div>
          </div>
          <p className="title">Sizes</p>
          <div className="sizes">
            <div className="size">
              <SizeIcon className="sizeIcon" />
              <span>{post.postDetail.size} sqft</span>
            </div>
            <div className="size">
              <BedIcon className="sizeIcon" />
              <span>{post.bedroom} beds</span>
            </div>
            <div className="size">
              <BathIcon className="sizeIcon" />
              <span>{post.bathroom} bathroom</span>
            </div>
          </div>
          <p className="title">Nearby Places</p>
          <div className="listHorizontal">
            <div className="feature">
              <SchoolIcon className="featureIcon" />
              <div className="featureText">
                <span>School</span>
                <p>
                  {post.postDetail.school > 999
                    ? post.postDetail.school / 1000 + "km"
                    : post.postDetail.school + "m"}{" "}
                  away
                </p>
              </div>
            </div>
            <div className="feature">
              <BusIcon className="featureIcon" />
              <div className="featureText">
                <span>Bus Stop</span>
                <p>{post.postDetail.bus}m away</p>
              </div>
            </div>
            <div className="feature">
              <RestaurantIcon className="featureIcon" />
              <div className="featureText">
                <span>Restaurant</span>
                <p>{post.postDetail.restaurant}m away</p>
              </div>
            </div>
          </div>
          <p className="title">Location</p>
          <div className="mapContainer">
            <Map items={[post]} />
          </div>
          {(!currentUser || post.userId !== currentUser.id) && (
            <div className="buttons">
              <button onClick={handleChatClick} disabled={isSending}>
                <img src="/chat.png" alt="" />
                {isSending ? "Sending..." : "Send a Message"}
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                style={{
                  backgroundColor: saved ? "#fece51" : "white",
                  opacity: isSaving ? 0.7 : 1,
                }}
                aria-busy={isSaving}
              >
                <img src="/save.png" alt="" />
                {isSaving
                  ? "Saving..."
                  : saved
                    ? "Place Saved"
                    : "Save the Place"}
              </button>
              {post.acceptsDeposits && !currentBooking && (
                <button
                  type="button"
                  className="depositButton"
                  onClick={handleDepositClick}
                >
                  <DepositIcon />
                  Choose dates & pay deposit
                </button>
              )}
              {post.acceptsDeposits && currentBooking && (
                <p className="depositBookedNotice" role="status">
                  This property is {currentBooking.status === "pending" ? "temporarily held" : "booked"} through {formatStayDate(currentBooking.stayEnd)}. Deposit checkout is unavailable during this stay.
                </p>
              )}
            </div>
          )}

          <div className="reviewsSection">
            <p className="title">
              Reviews
              {reviewCount > 0 && (
                <StarRating value={averageRating} count={reviewCount} size={18} />
              )}
            </p>

            {currentUser && post.userId !== currentUser.id && (
              <form className="reviewForm" onSubmit={handleSubmitReview}>
                <StarRating
                  interactive
                  value={myRating}
                  size={26}
                  onChange={setMyRating}
                />
                <textarea
                  value={myComment}
                  onChange={(e) => setMyComment(e.target.value.slice(0, 2000))}
                  placeholder="Share how your experience with this host went (optional)"
                  disabled={isSubmittingReview}
                  maxLength={2000}
                />
                <button
                  type="submit"
                  disabled={isSubmittingReview || !myRating}
                >
                  {isSubmittingReview ? "Submitting..." : "Submit Review"}
                </button>
              </form>
            )}

            {reviews.length > 0 ? (
              <ul className="reviewList">
                {reviews.map((r) => (
                  <li key={r.id} className="reviewItem">
                    <img src={r.user?.avatar || "/noavatar.jpg"} alt="" />
                    <div className="reviewItemBody">
                      <div className="reviewItemHeader">
                        <span className="reviewItemUsername">{r.user?.username}</span>
                        <StarRating value={r.rating} size={14} />
                      </div>
                      {r.comment && <p>{r.comment}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="noReviews">
                <svg
                  className="noReviewsIcon"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path d="M12 2L14.9 8.3L21.8 9.1L16.7 13.8L18.1 20.6L12 17.1L5.9 20.6L7.3 13.8L2.2 9.1L9.1 8.3L12 2Z" />
                </svg>
                <p className="noReviewsTitle">No reviews yet</p>
                <p className="noReviewsMessage">
                  Be the first to share your experience with this listing.
                </p>
              </div>
            )}

            <Pagination
              currentPage={reviewsPage}
              totalPages={reviewsTotalPages}
              onPageChange={handleReviewsPageChange}
            />
          </div>
        </div>
      </div>

      {showStayDatesDialog && (
        <div className="stayDateOverlay" onClick={closeStayDatesDialog}>
          <section
            className="stayDateDialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stay-date-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="stayDateHeader">
              <div>
                <span className="stayDateEyebrow">Plan your stay</span>
                <h2 id="stay-date-title">Choose your dates</h2>
              </div>
              <button type="button" onClick={closeStayDatesDialog} aria-label="Close date selector">×</button>
            </div>
            <p className="stayDateIntro">
              Select your check-in and check-out dates. Booked dates are reserved and unavailable.
            </p>
            {bookedRanges.length > 0 && (
              <div className="stayDateBookedRanges" aria-label="Unavailable date ranges">
                <strong>Unavailable dates</strong>
                <ul>
                  {bookedRanges.map((range, index) => (
                    <li key={`${range.stayStart}-${range.stayEnd}-${index}`}>
                      {formatStayDate(range.stayStart)} – {formatStayDate(range.stayEnd)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="stayDateFields">
              <label htmlFor="stayStart">Check-in
                <input
                  id="stayStart"
                  type="date"
                  min={todayDateInputValue()}
                  value={stayStart}
                  onChange={(event) => {
                    setStayStart(event.target.value);
                    setStayDateAlert("");
                  }}
                />
              </label>
              <label htmlFor="stayEnd">Check-out
                <input
                  id="stayEnd"
                  type="date"
                  min={stayStart ? new Date(new Date(`${stayStart}T00:00:00.000Z`).getTime() + 86400000).toISOString().slice(0, 10) : todayDateInputValue()}
                  value={stayEnd}
                  onChange={(event) => {
                    setStayEnd(event.target.value);
                    setStayDateAlert("");
                  }}
                />
              </label>
            </div>
            {stayOverlapsBooking && (
              <p className="stayDateConflict" role="alert">These dates overlap an existing booking. Choose another stay window.</p>
            )}
            {stayDateAlert && <p className="stayDateConflict" role="alert">{stayDateAlert}</p>}
            <div className="stayDateActions">
              <button type="button" className="stayDateCancel" onClick={closeStayDatesDialog}>Cancel</button>
              {!stayOverlapsBooking && (
                <button type="button" className="stayDateContinue" onClick={continueToDepositPayment}>
                  Continue to payment
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {showDepositModal && (
        <PaymentDialog
          title="Pay Deposit"
          alert={depositAlert}
          onDismissAlert={() => setDepositAlert(null)}
          onClose={closeDepositModal}
          onSubmit={handlePayDeposit}
          submitDisabled={isPayingDeposit || isDepositTooSmall}
          submitTitle={
            isDepositTooSmall ? `Minimum deposit is ${MIN_DEPOSIT_USDC} USDC.` : undefined
          }
          submitLabel={
            isPayingDeposit
              ? "Processing..."
              : isDepositTooSmall
                ? `Minimum ${MIN_DEPOSIT_USDC} USDC`
                : "Pay Deposit"
          }
        >
          <p className="minPurchaseNotice depositListingNote" id="depositHint">
            <span aria-hidden="true">ℹ️</span>
            <span>
              Paid to <strong>{post.user?.username || "the owner"}</strong> for{" "}
              {post.title} (listed at {post.price} {getCurrencyAbbr(post.city)}).
              <br />Stay: <strong>{formatStayDate(stayStart)} – {formatStayDate(stayEnd)}</strong>.
            </span>
          </p>
          <label>
            Deposit amount (USDC)
            <input
              type="number"
              className="depositAmountInput"
              min={MIN_DEPOSIT_USDC}
              step="0.01"
              inputMode="decimal"
              placeholder="e.g. 250"
              value={depositAmount}
              onChange={(e) => {
                setDepositAlert(null);
                setDepositAmount(e.target.value);
              }}
              disabled={isPayingDeposit}
              aria-describedby="depositHint"
            />
          </label>
          <PriceBreakdown baseLabel="Deposit" baseUsdc={depositUsdc} />
        </PaymentDialog>
      )}

      {completedDeposit && (
        <PaymentSuccessDialog
          title="Deposit Paid!"
          message={
            completedDeposit.recovered
              ? `Your earlier deposit of $${formatUsdc(completedDeposit.breakdown.total)} USDC to ${completedDeposit.ownerUsername} for ${formatStayDate(completedDeposit.stayStart)} – ${formatStayDate(completedDeposit.stayEnd)} had already gone through, so you haven't been charged again.`
              : `Your deposit of $${formatUsdc(completedDeposit.breakdown.total)} USDC to ${completedDeposit.ownerUsername} for ${formatStayDate(completedDeposit.stayStart)} – ${formatStayDate(completedDeposit.stayEnd)} has been confirmed.`
          }
          txSignature={completedDeposit.signature}
          onClose={() => setCompletedDeposit(null)}
          onDownloadReceipt={handleDownloadDepositReceipt}
        />
      )}

      {showReportModal && (
        <div
          className="reportModalOverlay"
          onClick={() => setShowReportModal(false)}
        >
          <div className="reportModal" onClick={(e) => e.stopPropagation()}>
            <div className="reportModalHeader">
              <div className="reportModalTitle">
                <span className="reportModalIcon">
                  <FlagIcon />
                </span>
                <h3>Report Listing</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p>
              Help us understand what's wrong with this listing. Pick a
              reason below or describe it in your own words.
            </p>
            <form onSubmit={handleReportSubmit}>
              <div className="reasonChips" role="group" aria-label="Common reasons">
                {REPORT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className={`reasonChip${reportReason === reason ? " reasonChip--active" : ""}`}
                    onClick={() => setReportReason(reason)}
                    disabled={isSubmittingReport}
                  >
                    {reason}
                  </button>
                ))}
              </div>
              <label className="reportTextareaLabel" htmlFor="reportReasonInput">
                Reason
                <textarea
                  id="reportReasonInput"
                  value={reportReason}
                  onChange={(e) =>
                    setReportReason(e.target.value.slice(0, REPORT_REASON_MAX_LENGTH))
                  }
                  placeholder="e.g. spam, fake listing, inappropriate content..."
                  disabled={isSubmittingReport}
                  maxLength={REPORT_REASON_MAX_LENGTH}
                  required
                />
                <span className="reportCharCount">
                  {reportReason.length}/{REPORT_REASON_MAX_LENGTH}
                </span>
              </label>
              <div className="reportModalButtons">
                <button
                  type="button"
                  className="reportCancelBtn"
                  onClick={() => setShowReportModal(false)}
                  disabled={isSubmittingReport}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="reportSubmitBtn"
                  disabled={isSubmittingReport || !reportReason.trim()}
                >
                  {isSubmittingReport ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SinglePage;
