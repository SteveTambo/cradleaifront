import { useContext, useEffect, useState } from "react";
import "./profileUpdatePage.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { useNavigate } from "react-router-dom";
import UploadWidget from "../../components/uploadWidget/UploadWidget";
import { useToastStore } from "../../lib/toastStore";

function LogoutIcon() {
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
      aria-hidden="true"
    >
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}

function ProfileUpdatePage() {
  const { currentUser, updateUser } = useContext(AuthContext);
  const [error, setError] = useState("");
  const [avatar, setAvatar] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();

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

  // Lock background scroll while the confirmation modal is open, and let
  // Escape close it — matters most on mobile where the modal is a full
  // bottom sheet and a scrollable body behind it feels broken.
  useEffect(() => {
    if (!showDeleteModal) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isDeleting) closeDeleteModal();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDeleteModal, isDeleting]);

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setShowDeleteModal(false);
    setDeleteConfirmText("");
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE" || isDeleting) {
      return;
    }
    setIsDeleting(true);

    try {
      await apiRequest.delete(`/users/${currentUser.id}`);
      updateUser(null);
      showToast("Your account has been deleted.");
      navigate("/");
    } catch (err) {
      console.log(err);
      const message =
        err.response?.data?.message || "Unable to delete account.";
      showToast(message, "error");
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    const formData = new FormData(e.target);
    const { username, email, password } = Object.fromEntries(formData);

    try {
      const res = await apiRequest.put(`/users/${currentUser.id}`, {
        username,
        email,
        password,
        avatar: avatar[0],
      });
      updateUser(res.data);
      showToast("Profile updated successfully!");
      navigate("/profile");
    } catch (err) {
      console.log(err);
      const message =
        err.response?.data?.message || "Unable to update profile.";
      setError(message);
      showToast(message, "error");
      setIsSubmitting(false);
    }
  };

  const avatarSrc = avatar[0] || currentUser.avatar || "/noavatar.jpg";

  return (
    <div className={`profileUpdatePage ${isLoggingOut ? "isLoggingOut" : ""}`}>
      <div className="updateCard">
        <div className="updateHeader">
          <h1>Update Profile</h1>
          <button
            type="button"
            className="logoutButton"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-busy={isLoggingOut}
          >
            {isLoggingOut ? <SpinnerIcon /> : <LogoutIcon />}
            <span>{isLoggingOut ? "Signing out…" : "Log out"}</span>
          </button>
        </div>

        <div className="updateBody">
          <form onSubmit={handleSubmit}>
            <div className="item">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                name="username"
                type="text"
                defaultValue={currentUser.username}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                defaultValue={currentUser.email}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Leave blank to keep your current password"
              />
            </div>

            {error && <span className="error">{error}</span>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </button>
          </form>

          <div className="avatarSection">
            <img src={avatarSrc} alt="" className="avatar" />
            <UploadWidget
              uwConfig={{
                cloudName: "cradledev",
                uploadPreset: "cradleapp",
                multiple: false,
                maxImageFileSize: 2000000,
                folder: "avatars",
                // Same two sources as the listing uploader — see the note
                // there on the twelve-source default and the URL tab's
                // page-zooming input.
                sources: ["local", "camera"],
              }}
              setState={setAvatar}
            />
            <span className="avatarHint">JPG or PNG, up to 2MB</span>
          </div>
        </div>

        <div className="dangerZone">
          <div className="dangerText">
            <h2>Delete Account</h2>
            <p>
              Permanently remove your account and all of its data. This can't
              be undone.
            </p>
          </div>
          <button
            type="button"
            className="deleteAccountButton"
            onClick={() => setShowDeleteModal(true)}
          >
            Delete Profile
          </button>
        </div>
      </div>

      {showDeleteModal && (
        <div
          className="deleteModalOverlay"
          onClick={closeDeleteModal}
          role="presentation"
        >
          <div
            className="deleteModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deleteModalTitle"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="deleteModalTitle">Delete your account?</h2>
            <p>
              This permanently deletes your profile, listings, and messages.
              This action cannot be undone.
            </p>

            <label htmlFor="deleteConfirmInput">
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              id="deleteConfirmInput"
              type="text"
              autoComplete="off"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              disabled={isDeleting}
            />

            <div className="modalActions">
              <button
                type="button"
                className="cancelButton"
                onClick={closeDeleteModal}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirmDeleteButton"
                onClick={handleDeleteAccount}
                disabled={
                  isDeleting ||
                  deleteConfirmText.trim().toUpperCase() !== "DELETE"
                }
              >
                {isDeleting ? "Deleting..." : "Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfileUpdatePage;
