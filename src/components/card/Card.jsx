import { Link } from "react-router-dom";
import "./card.scss";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";

const DEFAULT_IMAGE = "https://images.pexels.com/photos/1918291/pexels-photo-1918291.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2";

function Card({ item, showDeleteButton = false, onDeleted }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const showToast = useToastStore((state) => state.showToast);
  const displayImage = (item.images && item.images.length > 0 && item.images[0]) ? item.images[0] : DEFAULT_IMAGE;

  const handleDelete = async (e) => {
    // This card's image/title are wrapped in <Link>s to the post's own
    // page, so stop the click from bubbling into a navigation.
    e.preventDefault();
    e.stopPropagation();

    if (isDeleting) return;
    if (!window.confirm(`Delete "${item.title}"? This can't be undone.`)) {
      return;
    }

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

  return (
    <div className="card">
      <Link to={`/${item.id}`} className="imageContainer">
        <img src={displayImage} alt={item.title} />
      </Link>
      <div className="textContainer">
        <h2 className="title">
          <Link to={`/${item.id}`}>{item.title}</Link>
        </h2>
        <p className="address">
          <img src="/pin.png" alt="" />
          <span>{item.suburb}</span>
        </p>
        <p className="price">$ {item.price}</p>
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
          {showDeleteButton && (
            <button
              type="button"
              className="deleteButton"
              onClick={handleDelete}
              disabled={isDeleting}
              aria-label={`Delete ${item.title}`}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </button>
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
    </div>
  );
}

export default Card;
