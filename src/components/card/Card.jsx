import { Link } from "react-router-dom";
import "./card.scss";
import { useRef, useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import { getCurrencyAbbr } from "../../lib/currency";
import { cloudinaryImage } from "../../lib/imageUrl";
import RankBadge from "../rankBadge/RankBadge";
import MostSoughtBadge from "../mostSoughtBadge/MostSoughtBadge";
import StarRating from "../starRating/StarRating";

const DEFAULT_IMAGE = "https://images.pexels.com/photos/1918291/pexels-photo-1918291.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2";

function Card({
  item,
  showDeleteButton = false,
  onDeleted,
  showUnsaveButton = false,
  onUnsaved,
  showAvailabilityToggle = false,
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isUnsaving, setIsUnsaving] = useState(false);
  const unsaveLockRef = useRef(false);
  const [isAvailable, setIsAvailable] = useState(item.available !== false);
  const [isTogglingAvailability, setIsTogglingAvailability] = useState(false);
  const showToast = useToastStore((state) => state.showToast);
  const displayImage = (item.images && item.images.length > 0 && item.images[0]) ? item.images[0] : DEFAULT_IMAGE;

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
