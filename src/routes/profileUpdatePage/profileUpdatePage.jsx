import { useContext, useState } from "react";
import "./profileUpdatePage.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { useNavigate } from "react-router-dom";
import UploadWidget from "../../components/uploadWidget/UploadWidget";
import { useToastStore } from "../../lib/toastStore";

function ProfileUpdatePage() {
  const { currentUser, updateUser } = useContext(AuthContext);
  const [error, setError] = useState("");
  const [avatar, setAvatar] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();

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
    <div className="profileUpdatePage">
      <div className="updateCard">
        <h1>Update Profile</h1>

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
              }}
              setState={setAvatar}
            />
            <span className="avatarHint">JPG or PNG, up to 2MB</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProfileUpdatePage;
