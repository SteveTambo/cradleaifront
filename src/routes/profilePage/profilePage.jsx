import Chat from "../../components/chat/Chat";
import List from "../../components/list/List";
import "./profilePage.scss";
import apiRequest from "../../lib/apiRequest";
import { Await, Link, useLoaderData, useNavigate } from "react-router-dom";
import { Suspense, useContext, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { useToastStore } from "../../lib/toastStore";

function ProfilePage() {
  const data = useLoaderData();

  const { updateUser, currentUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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

  return (
    <div className={`profilePage ${isLoggingOut ? "isLoggingOut" : ""}`}>
      <div className="details">
        <div className="wrapper">
          <div className="title">
            <h1>User Information</h1>
            <Link to="/profile/update">
              <button>Update Profile</button>
            </Link>
          </div>
          <div className="info">
            <span>
              <img src={currentUser.avatar || "noavatar.jpg"} alt="" />
            </span>
            <span>
              Username: <b>{currentUser.username}</b>
            </span>
            <span>
              Role: <b>{currentUser.role}</b>
            </span>
            <span>
              E-mail: <b>{currentUser.email}</b>
            </span>
            <button onClick={handleLogout} disabled={isLoggingOut} aria-busy={isLoggingOut}>
              {isLoggingOut ? "Signing out..." : "Logout"}
            </button>
          </div>
          <div className="title">
            <h1>My Listings</h1>
            {currentUser.role === "ADMIN" && (
              <Link to="/add">
                <button>Create New Post</button>
              </Link>
            )}
          </div>
          <Suspense fallback={<LinearProgress />}>
            <Await
              resolve={data.postResponse}
              errorElement={<p>Error loading posts!</p>}
            >
              {(postResponse) => <List posts={postResponse.data.userPosts} />}
            </Await>
          </Suspense>
          <div className="title">
            <h1>Saved Listings</h1>
          </div>
          <Suspense fallback={<LinearProgress />}>
            <Await
              resolve={data.postResponse}
              errorElement={<p>Error loading posts!</p>}
            >
              {(postResponse) => <List posts={postResponse.data.savedPosts} />}
            </Await>
          </Suspense>
        </div>
      </div>
      <div className="chatContainer">
        <div className="wrapper">
          <Suspense fallback={<LinearProgress />}>
            <Await
              resolve={data.chatResponse}
              errorElement={<p>Error loading chats!</p>}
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
