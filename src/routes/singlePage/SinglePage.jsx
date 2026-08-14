import "./singlePage.scss";
import Slider from "../../components/slider/Slider";
import Map from "../../components/map/Map";
import { useNavigate, useLoaderData } from "react-router-dom";
import DOMPurify from "dompurify";
import { useContext, useState, useEffect } from "react";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import VerifiedBadge from "../../components/verifiedBadge/VerifiedBadge";
import RankBadge from "../../components/rankBadge/RankBadge";
import MostSoughtBadge from "../../components/mostSoughtBadge/MostSoughtBadge";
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

function SinglePage() {
  const post = useLoaderData();

  const [saved, setSaved] = useState(post.isSaved);
  const [isSending, setIsSending] = useState(false);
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

  useEffect(() => {
    if (!showMenu) return;
    const closeMenu = () => setShowMenu(false);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, [showMenu]);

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

  console.log(post);
  console.log(currentUser);
  const navigate = useNavigate();

  const handleSave = async () => {
    if (!currentUser) {
      navigate("/login");
      return;
    }

    // Snapshot the state we're toggling away from so we can roll back
    // on failure, and decide which idempotent endpoint to call based on
    // the state *before* the optimistic flip.
    const wasSaved = saved;
    setSaved((prev) => !prev);
    try {
      // Idempotent POST (save) / DELETE (unsave) — safe to retry, and
      // can't flip a listing back to the opposite state the way the old
      // shared toggle endpoint could.
      const res = wasSaved
        ? await apiRequest.delete(`/users/save/${post.id}`)
        : await apiRequest.post("/users/save", { postId: post.id });
      // CapacitorHttp's native XHR shim (Android) may resolve non-2xx
      // responses without throwing, so guard explicitly before trusting
      // the optimistic update.
      if (res.status < 200 || res.status >= 300) {
        throw new Error(res.data?.message || "Save/unsave failed");
      }
    } catch (err) {
      console.log(err);
      setSaved(wasSaved);
    }
  };

  const handleChatClick = async () => {
    if (!currentUser) {
      navigate("/login");
      return;
    }

    if (isSending) return;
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
      setIsSending(false);
    }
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
                </h1>
                <div className="address">
                  <img src="/pin.png" alt="" />
                  <span>{post.suburb}</span>
                </div>
                <div className="price">
                  <span aria-hidden="true" style={{ color: "#8b8f96", marginRight: "0.35rem" }}>💳</span>
                  {post.price} {getCurrencyAbbr(post.city)}
                </div>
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
                {post.postDetail.utilities === "owner" ? (
                  <p>Owner is responsible</p>
                ) : (
                  <p>Tenant is responsible</p>
                )}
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
          {post.userId !== currentUser.id && (
            <div className="buttons">
              <button onClick={handleChatClick} disabled={isSending}>
                <img src="/chat.png" alt="" />
                {isSending ? "Sending..." : "Send a Message"}
              </button>
              <button
                onClick={handleSave}
                style={{
                  backgroundColor: saved ? "#fece51" : "white",
                }}
              >
                <img src="/save.png" alt="" />
                {saved ? "Place Saved" : "Save the Place"}
              </button>
            </div>
          )}
        </div>
      </div>

      {showReportModal && (
        <div className="modalOverlay" onClick={() => setShowReportModal(false)}>
          <div className="modalContent" onClick={(e) => e.stopPropagation()}>
            <h3>Report Listing</h3>
            <p>Please help us understand what is wrong with this listing. Provide a clear reason:</p>
            <form onSubmit={handleReportSubmit}>
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Reason for reporting (e.g. spam, fake listing, inappropriate content)..."
                disabled={isSubmittingReport}
                required
              />
              <div className="modalButtons">
                <button
                  type="button"
                  className="cancelBtn"
                  onClick={() => setShowReportModal(false)}
                  disabled={isSubmittingReport}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="submitBtn"
                  disabled={isSubmittingReport}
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
