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
import paymentsRequest from "../../lib/paymentsRequest";
import { Transaction } from "@solana/web3.js";

function ProfilePage() {
  const data = useLoaderData();

  const { updateUser, currentUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isBuyingRewards, setIsBuyingRewards] = useState(false);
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

  const handleBuyRewards = async () => {
    const walletId = getStoredWalletId();
    const walletAddress = localStorage.getItem("walletAddress");

    if (!walletAddress || !walletId || !WALLET_PROVIDERS[walletId]) {
      showToast("Connect a wallet first to buy rewards.", "error");
      return;
    }

    if (!usdcAmount || Number(usdcAmount) <= 0) {
      showToast("Enter a valid USDC amount.", "error");
      return;
    }

    setIsBuyingRewards(true);
    try {
      // 1. Create the payment intent server-side (needs the tenant API key,
      //    so Cradle's own backend does this). No rewards are credited yet.
      const intentRes = await apiRequest.post("/hbx/buy", {
        usdcAmount: Number(usdcAmount),
        walletAddress,
      });
      const { intentId } = intentRes.data;

      // 2. Pre-flight AML check (UX nicety — build/submit re-screen
      //    regardless, so this just avoids asking the user to sign a
      //    transaction that would be rejected anyway).
      const eligibility = await paymentsRequest.get(
        `/webthree/check-aml-eligibility?intentId=${intentId}&wallet=${walletAddress}`,
      );
      if (!eligibility.data?.eligible) {
        showToast(
          "This wallet is not eligible to complete this purchase.",
          "error",
        );
        setIsBuyingRewards(false);
        return;
      }

      const provider = WALLET_PROVIDERS[walletId]?.getProvider();
      if (!provider) {
        showToast("Please reconnect your wallet.", "error");
        return;
      }

      // The address saved when the wallet was connected can become stale if
      // the user changes accounts in Phantom/Solflare. Never construct a
      // transaction for one account and ask another account to sign it.
      if (!provider.publicKey || provider.publicKey.toString() !== walletAddress) {
        showToast(
          "Your wallet account changed. Reconnect it and try again.",
          "error",
        );
        return;
      }

      // 3. Ask ivanaserver to build the transaction. It computes and splits
      //    the treasury/VAT/platform-fee legs itself, and its fee payer
      //    wallet covers the network fee, so the buyer only needs the USDC
      //    itself, no SOL.
      const buildRes = await paymentsRequest.post(
        "/webthree/build-payment-transaction",
        { intentId, walletAddress, paymentMethod: "USDC" },
      );
      const { orderId, transaction: serializedTransaction } = buildRes.data;

      // 4. Deserialize and have the buyer's wallet add its signature. The
      //    fee payer already signed server-side — this must only ADD a
      //    signature, never signAndSend, or the message changes and both
      //    the fee payer's signature and ivanaserver's expected-message
      //    check invalidate.
      const transaction = Transaction.from(
        Buffer.from(serializedTransaction, "base64"),
      );
      const signedTransaction = await provider.signTransaction(transaction);
      const signedTransactionBase64 = Buffer.from(
        signedTransaction.serialize({
          requireAllSignatures: false,
          verifySignatures: false,
        }),
      ).toString("base64");

      // 5. Submit the fully-signed transaction. ivanaserver broadcasts it,
      //    confirms on-chain, and marks the intent "completed" itself.
      const submitRes = await paymentsRequest.post(
        "/webthree/submit-payment-transaction",
        { orderId, signedTransaction: signedTransactionBase64 },
      );
      if (!submitRes.data?.success) {
        throw new Error(
          submitRes.data?.message || "Payment could not be submitted.",
        );
      }

      // 6. Only now does Cradle's backend credit reward points — and it
      //    independently re-checks the intent's status with ivanaserver
      //    rather than trusting this client's word that step 5 succeeded.
      //    Nothing is bought or transferred on-chain beyond the USDC
      //    payment itself; there is no $HBX involved at any point.
      const confirmRes = await apiRequest.post("/hbx/buy/confirm", {
        intentId,
        walletAddress,
      });

      updateUser({ ...currentUser, rewardPoints: confirmRes.data.rewardBalance });

      showToast(
        `Purchased ${confirmRes.data.rewardAmount} rewards successfully!`,
        "success",
      );
      setShowBuyModal(false);
    } catch (err) {
      console.log(err);
      showToast(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to complete rewards purchase.",
        "error",
      );
    } finally {
      setIsBuyingRewards(false);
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
            <button
              type="button"
              className="buyHbxButton"
              onClick={() => setShowBuyModal(true)}
            >
              Buy Rewards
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
            <span>
              Rewards Balance: <b>{currentUser.rewardPoints ?? 0}</b>
            </span>
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              aria-busy={isLoggingOut}
            >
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
              <h3>Buy Rewards</h3>
              <button type="button" onClick={() => setShowBuyModal(false)}>
                ×
              </button>
            </div>
            <p>Use USDC to buy rewards for chat access. 1 USDC = 10 Rewards.</p>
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
            <button
              type="button"
              className="buyModalSubmit"
              onClick={handleBuyRewards}
              disabled={isBuyingRewards}
            >
              {isBuyingRewards ? "Processing..." : "Buy Rewards"}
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
