import { Link } from "react-router-dom";
import "./card.scss";
import { useContext, useRef, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import { getCurrencyAbbr } from "../../lib/currency";
import { cloudinaryImage } from "../../lib/imageUrl";
import RankBadge from "../rankBadge/RankBadge";
import MostSoughtBadge from "../mostSoughtBadge/MostSoughtBadge";
import StarRating from "../starRating/StarRating";
import QRCode from "qrcode";
import { Capacitor } from "@capacitor/core";

const DEFAULT_IMAGE = "https://images.pexels.com/photos/1918291/pexels-photo-1918291.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2";

function Card({
  item,
  showDeleteButton = false,
  onDeleted,
  showUnsaveButton = false,
  onUnsaved,
  showAvailabilityToggle = false,
  teamMembers = [],
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isUnsaving, setIsUnsaving] = useState(false);
  const unsaveLockRef = useRef(false);
  const [isAvailable, setIsAvailable] = useState(item.available !== false);
  const [isTogglingAvailability, setIsTogglingAvailability] = useState(false);
  const [isPublic, setIsPublic] = useState(item.isPublic !== false);
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [showShareQr, setShowShareQr] = useState(false);
  const [assignedAgentId, setAssignedAgentId] = useState(item.teamShare?.memberUserId || item.teamShare?.member?.id || "");
  const [isUpdatingAgent, setIsUpdatingAgent] = useState(false);
  const { currentUser, updateUser } = useContext(AuthContext) || {};
  const showToast = useToastStore((state) => state.showToast);
  const displayImage = (item.images && item.images.length > 0 && item.images[0]) ? item.images[0] : DEFAULT_IMAGE;
  const appBaseUrl = import.meta.env.VITE_CLIENT_URL || (
    Capacitor.isNativePlatform()
      ? "https://cradlebeta.habixgroup.top"
      : window.location.origin
  );
  const publicBaseUrl = appBaseUrl.replace(/\/$/, "");
  const shareUrl = isPublic
    ? `${publicBaseUrl}/${encodeURIComponent(item.id)}`
    : item.shareToken
      ? `${publicBaseUrl}/private/${encodeURIComponent(item.shareToken)}`
      : "";

  const handleToggleVisibility = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (isTogglingVisibility) return;

    const nextValue = !isPublic;
    setIsTogglingVisibility(true);
    try {
      const response = await apiRequest.put(`/posts/visibility/${item.id}`, { isPublic: nextValue });
      if (response.status < 200 || response.status >= 300) {
        const error = new Error(response.data?.message || "Visibility update failed");
        error.response = response;
        throw error;
      }
      setIsPublic(response.data?.isPublic ?? nextValue);
      if (typeof response.data?.rewardPoints === "number" && currentUser) {
        updateUser?.({ ...currentUser, rewardPoints: response.data.rewardPoints });
      }
      showToast(
        nextValue
          ? "Property is now public."
          : response.data?.tokensCharged
            ? "Property is now private. 50 tokens used."
            : "Property is now private.",
      );
    } catch (err) {
      const availableTokens = err.response?.data?.rewardPoints;
      if (typeof availableTokens === "number" && currentUser) {
        updateUser?.({ ...currentUser, rewardPoints: availableTokens });
      }
      const message = err.response?.status === 402
        ? err.response.data?.message || "You need 50 tokens to make a property private."
        : err.response?.data?.message || "Unable to update property visibility.";
      showToast(message, "error");
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  const handleCopyShareUrl = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!shareUrl) {
      showToast("This property is missing its private share link.", "error");
      return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement("textarea");
        input.value = shareUrl;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand("copy");
        input.remove();
        if (!copied) throw new Error("Clipboard unavailable");
      }
      showToast("Property link copied.");
    } catch {
      showToast("Unable to copy the property link.", "error");
    }
  };

  const handleAssignAgent = async (event) => {
    const nextAgentId = event.target.value;
    setIsUpdatingAgent(true);
    try {
      const response = await apiRequest.put(`/posts/team-share/${item.id}`, {
        memberUserId: nextAgentId || null,
      });
      if (response.status < 200 || response.status >= 300) {
        throw new Error(response.data?.message || "Unable to update listing access.");
      }
      setAssignedAgentId(nextAgentId);
      showToast(response.data?.message || "Listing team access updated.");
    } catch (error) {
      event.target.value = assignedAgentId;
      showToast(error.response?.data?.message || error.message || "Unable to update listing access.", "error");
    } finally {
      setIsUpdatingAgent(false);
    }
  };

  const handleShowQr = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!shareUrl) {
      showToast("This property is missing its private share link.", "error");
      return;
    }
    try {
      const dataUrl = await QRCode.toDataURL(shareUrl, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "M",
      });
      setQrDataUrl(dataUrl);
      setShowShareQr(true);
    } catch {
      showToast("Unable to create the property QR code.", "error");
    }
  };

  const openDeleteConfirm = (e) => {
    // This card's image/title are wrapped in <Link>s to the post's own
    // page, so stop the click from bubbling into a navigation.
    e.preventDefault();
    e.stopPropagation();

    if (isDeleting) return;
    setShowDeleteConfirm(true);
  };

  const closeDeleteConfirm = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDeleteConfirm(false);
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    setShowDeleteConfirm(false);
    setIsDeleting(true);
    try {
      await apiRequest.delete(`/posts/${item.id}`);
      showToast("Post deleted successfully!");
      onDeleted?.(item.id);
    } catch (err) {
      console.log(err);
      showToast(
        err.response?.data?.message || "Unable to delete post. Please try again.",
        "error",
      );
      setIsDeleting(false);
    }
  };

  const handleToggleAvailability = async (e) => {
    // This card's image/title are wrapped in <Link>s to the post's own
    // page, so stop the click from bubbling into a navigation.
    e.preventDefault();
    e.stopPropagation();

    if (isTogglingAvailability) return;
    const nextValue = !isAvailable;
    setIsTogglingAvailability(true);
    try {
      await apiRequest.put(`/posts/availability/${item.id}`, {
        available: nextValue,
      });
      setIsAvailable(nextValue);
      showToast(
        nextValue ? "Listing marked as available." : "Listing marked as unavailable.",
      );
    } catch (err) {
      console.log(err);
      showToast(
        err.response?.data?.message || "Unable to update availability. Please try again.",
        "error",
      );
    } finally {
      setIsTogglingAvailability(false);
    }
  };

  const handleUnsave = async (e) => {
    // This card's image/title are wrapped in <Link>s to the post's own
    // page, so stop the click from bubbling into a navigation.
    e.preventDefault();
    e.stopPropagation();

    if (isUnsaving || unsaveLockRef.current) return;
    unsaveLockRef.current = true;
    setIsUnsaving(true);
    try {
      // Idempotent DELETE — safe to retry; won't toggle back to "saved."
      const res = await apiRequest.delete(`/users/save/${item.id}`);
      // CapacitorHttp's native XHR shim may resolve non-2xx responses
      // without throwing, so guard explicitly before treating as success.
      if (res.status < 200 || res.status >= 300) {
        throw new Error(res.data?.message || "Unsave failed");
      }
      showToast("Listing removed from saved list!");
      onUnsaved?.(item.id);
    } catch (err) {
      console.log(err);
      showToast(
        err.response?.data?.message ||
          "Unable to unsave listing. Please try again.",
        "error",
      );
    } finally {
      unsaveLockRef.current = false;
      setIsUnsaving(false);
    }
  };

  return (
    <div className="card">
      <Link to={`/${item.id}`} className="imageContainer">
        {/* A list page paints twelve of these. Straight off Cloudinary
            they're whatever the owner's phone shot -- several MB each --
            so ask for a rendition that fits the box: 800px covers both the
            ~409px desktop thumb and the full-width phone card at 2x.
            loading="lazy" leaves everything below the fold unfetched
            until it's scrolled towards. */}
        <img
          src={cloudinaryImage(displayImage, 800)}
          alt={item.title}
          loading="lazy"
          decoding="async"
        />
      </Link>
      <div className="textContainer">
        <h2 className="title">
          <Link to={`/${item.id}`}>{item.title}</Link>
          {item.rank && (
            <RankBadge rank={item.rank} city={item.city} />
          )}
          {item.isMostSought && (
            <MostSoughtBadge city={item.city} />
          )}
        </h2>
        <p className="address">
          <img src="/pin.png" alt="" />
          <span>{item.suburb}</span>
        </p>
        {item.isTeamAgent && (
          <p className="sharedListingOwner">
            Shared by {item.ownerUsername || "the owner"} <span>· Read only</span>
          </p>
        )}
        {item.isAssignedByMe && (
          <p className="sharedListingOwner">
            Assigned to {item.assignedAgentUsername || "a team member"} <span>· Sub-agent</span>
          </p>
        )}
        <StarRating value={item.averageRating} count={item.reviewCount} />
        <p className="price">
          <span aria-hidden="true" style={{ color: "#8b8f96", fontSize: "1rem" }}>💳</span> {item.price} {getCurrencyAbbr(item.city)}
        </p>
        <div className="bottom">
          <div className="features">
            <div className="feature">
              <img src="/bed.png" alt="" />
              <span>{item.bedroom} bedroom</span>
            </div>
            <div className="feature">
              <img src="/bath.png" alt="" />
              <span>{item.bathroom} bathroom</span>
            </div>
          </div>
          {(showDeleteButton || showAvailabilityToggle || showUnsaveButton) && (
            <div className="postActions">
              {showDeleteButton && (
                <>
                  <Link
                    to={`/edit/${item.id}`}
                    className="editButton"
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Edit ${item.title}`}
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="deleteButton"
                    onClick={openDeleteConfirm}
                    disabled={isDeleting}
                    aria-label={`Delete ${item.title}`}
                  >
                    {isDeleting ? "Deleting..." : "Delete"}
                  </button>
                </>
              )}
              {showAvailabilityToggle && (
                <button
                  type="button"
                  className={`availabilityToggleButton${isAvailable ? " isAvailable" : " isUnavailable"}`}
                  onClick={handleToggleAvailability}
                  disabled={isTogglingAvailability}
                  aria-pressed={isAvailable}
                  aria-label={
                    isAvailable
                      ? `Mark ${item.title} as unavailable`
                      : `Mark ${item.title} as available`
                  }
                >
                  <span className="availabilityToggleDot" aria-hidden="true" />
                  {isTogglingAvailability
                    ? "Updating..."
                    : isAvailable
                      ? "Available"
                      : "Unavailable"}
                </button>
              )}
              {showUnsaveButton && (
                <button
                  type="button"
                  className="unsaveButton"
                  onClick={handleUnsave}
                  disabled={isUnsaving}
                  aria-label={`Unsave ${item.title}`}
                >
                  {isUnsaving ? "Removing..." : "Unsave"}
                </button>
              )}
            </div>
          )}
          {/* <div className="icons">
            <div className="icon">
              <img src="/save.png" alt="" />
            </div>
            <div className="icon">
              <img src="/chat.png" alt="" />
            </div>
          </div> */}
        </div>
      {showDeleteButton && (
        <details className="listingShare">
          <summary>
            <span className={`listingVisibilityBadge${isPublic ? " isPublic" : " isPrivate"}`}>
              <span aria-hidden="true" />{isPublic ? "Public" : "Private"}
            </span>
            <span>Visibility and sharing</span>
          </summary>
          <div className="listingSharePanel">
            <p>
              {isPublic
                ? "Anyone can find this property on Cradle. Making it private costs 50 tokens."
                : "Only people with your private link can view this property."}
            </p>
            <button
              type="button"
              className="visibilityAction"
              onClick={handleToggleVisibility}
              disabled={isTogglingVisibility}
            >
              {isTogglingVisibility ? "Updating..." : isPublic ? "Make private" : "Make public"}
            </button>
            <div className="listingShareLink" title={shareUrl || "Share token is being prepared"}>
              {shareUrl || "Private share link unavailable"}
            </div>
            <div className="listingShareActions">
              <button type="button" onClick={handleCopyShareUrl} disabled={!shareUrl}>Copy link</button>
              <button type="button" onClick={handleShowQr} disabled={!shareUrl}>Show QR code</button>
            </div>
            <div className="listingAgentAccess">
              <label htmlFor={`listing-agent-${item.id}`}>Listing agent</label>
              <select
                id={`listing-agent-${item.id}`}
                value={assignedAgentId}
                onChange={handleAssignAgent}
                disabled={isUpdatingAgent || teamMembers.length === 0}
              >
                <option value="">No assigned agent</option>
                {teamMembers.map((member) => (
                  <option key={member.userId} value={member.userId}>{member.username}</option>
                ))}
              </select>
              <small>
                {teamMembers.length
                  ? "Agents can view this listing and join new inquiries. They cannot edit or manage it."
                  : "Add a teammate in the Team tab to share listing access."}
              </small>
              {isUpdatingAgent && <small>Updating access…</small>}
            </div>
          </div>
        </details>
      )}
      {showShareQr && (
        <div className="shareQrOverlay" onClick={() => setShowShareQr(false)}>
          <section
            className="shareQrModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`share-qr-title-${item.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="shareQrClose" onClick={() => setShowShareQr(false)} aria-label="Close QR code">×</button>
            <span className={`listingVisibilityBadge${isPublic ? " isPublic" : " isPrivate"}`}>
              <span aria-hidden="true" />{isPublic ? "Public property" : "Private link"}
            </span>
            <h3 id={`share-qr-title-${item.id}`}>Share this property</h3>
            <p>Scan this code to open {item.title}.</p>
            {qrDataUrl && <img className="shareQrImage" src={qrDataUrl} alt={`QR code linking to ${item.title}`} />}
            <div className="shareQrUrl">{shareUrl}</div>
            <button type="button" className="shareQrCopy" onClick={handleCopyShareUrl}>Copy link</button>
          </section>
        </div>
      )}
      </div>
      {showDeleteConfirm && (
        <div className="deleteConfirmOverlay" onClick={closeDeleteConfirm}>
          <div
            className="deleteConfirmModal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="deleteConfirmHeader">
              <h3>Delete listing?</h3>
              <button type="button" onClick={closeDeleteConfirm}>
                ×
              </button>
            </div>
            <p>
              Are you sure you want to delete &quot;{item.title}&quot;? This
              can&apos;t be undone.
            </p>
            <div className="deleteConfirmActions">
              <button
                type="button"
                className="deleteConfirmCancel"
                onClick={closeDeleteConfirm}
              >
                Cancel
              </button>
              <button
                type="button"
                className="deleteConfirmSubmit"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Card;
