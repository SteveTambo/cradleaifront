import Chat from "../../components/chat/Chat";
import List from "../../components/list/List";
import "./profilePage.scss";
import apiRequest from "../../lib/apiRequest";
import { Await, Link, useLoaderData, useNavigate } from "react-router-dom";
import { Suspense, useContext, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { useToastStore } from "../../lib/toastStore";
import { getStoredWalletId, WALLET_PROVIDERS } from "../../walletProviders";

function ProfilePage() {
  const data = useLoaderData();

  const { updateUser, currentUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isBuyingHbx, setIsBuyingHbx] = useState(false);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [usdcAmount, setUsdcAmount] = useState(25);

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

  const handleBuyHbx = async () => {
    const walletId = getStoredWalletId();
    const walletAddress = localStorage.getItem("walletAddress");

    if (!walletAddress || !walletId || !WALLET_PROVIDERS[walletId]) {
      showToast("Connect a wallet first to buy $HBX.", "error");
      return;
    }

    if (!usdcAmount || Number(usdcAmount) <= 0) {
      showToast("Enter a valid USDC amount.", "error");
      return;
    }

    setIsBuyingHbx(true);
    try {
      const res = await apiRequest.post("/hbx/buy", {
        usdcAmount: Number(usdcAmount),
        walletAddress,
      });

      showToast(
        `Purchased ${res.data.hbxAmount} $HBX successfully!`,
        "success",
      );
      setShowBuyModal(false);
    } catch (err) {
      console.log(err);
      showToast(
        err?.response?.data?.message || "Unable to complete HBX purchase.",
        "error",
      );
    } finally {
      setIsBuyingHbx(false);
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
            <button type="button" className="buyHbxButton" onClick={() => setShowBuyModal(true)}>
              Buy $HBX
            </button>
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
      {showBuyModal && (
        <div className="buyModalOverlay" onClick={() => setShowBuyModal(false)}>
          <div className="buyModal" onClick={(e) => e.stopPropagation()}>
            <div className="buyModalHeader">
              <h3>Buy $HBX</h3>
              <button type="button" onClick={() => setShowBuyModal(false)}>
                ×
              </button>
            </div>
            <p>Use USDC to buy $HBX for chat access. 1 USDC = 200 $HBX.</p>
            <label>
              USDC amount
              <input
                type="number"
                min="1"
                step="1"
                value={usdcAmount}
                onChange={(e) => setUsdcAmount(e.target.value)}
              />
            </label>
            <button type="button" className="buyModalSubmit" onClick={handleBuyHbx} disabled={isBuyingHbx}>
              {isBuyingHbx ? "Processing..." : "Buy HBX"}
            </button>
          </div>
        </div>
      )}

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
