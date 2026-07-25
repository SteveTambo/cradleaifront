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
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import {
  getAssociatedTokenAddress,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferInstruction,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";

const USDC_MINT_ADDRESS_STR = import.meta.env.VITE_USDC_MINT_ADDRESS;
const TREASURY_ADDRESS_STR = import.meta.env.VITE_TREASURY_WALLET;
const SOLANA_RPC =
  import.meta.env.VITE_SOLANA_RPC || "https://api.devnet.solana.com";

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
      if (!USDC_MINT_ADDRESS_STR || !TREASURY_ADDRESS_STR) {
        showToast(
          "HBX purchases aren't configured yet. Missing VITE_USDC_MINT_ADDRESS or VITE_TREASURY_WALLET.",
          "error",
        );
        setIsBuyingHbx(false);
        return;
      }
      const USDC_MINT_ADDRESS = new PublicKey(USDC_MINT_ADDRESS_STR);
      const TREASURY_ADDRESS = new PublicKey(TREASURY_ADDRESS_STR);

      // 1. Create the payment intent server-side (needs the tenant API key,
      //    so Cradle's own backend does this). No $HBX moves yet.
      const intentRes = await apiRequest.post("/hbx/buy", {
        usdcAmount: Number(usdcAmount),
        walletAddress,
      });
      const { intentId } = intentRes.data;

      // 2. Pre-flight AML check (UX nicety — verify-payment re-screens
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
        setIsBuyingHbx(false);
        return;
      }

      // 3. Build and send the actual USDC payment on-chain, from the
      //    buyer's own wallet to the tenant treasury. This is the step
      //    that was missing entirely before — nothing was ever charged.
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

      const connection = new Connection(SOLANA_RPC, "confirmed");
      const userPubKey = provider.publicKey;

      const senderATA = await getAssociatedTokenAddress(
        USDC_MINT_ADDRESS,
        userPubKey,
      );
      const treasuryATA = await getAssociatedTokenAddress(
        USDC_MINT_ADDRESS,
        TREASURY_ADDRESS,
      );

      // Match the storefront checkout: make the recipient ATA creation
      // idempotent so a first payment to a new treasury cannot fail during
      // wallet simulation. The buyer pays this small rent only if needed.
      const createTreasuryATA =
        createAssociatedTokenAccountIdempotentInstruction(
          userPubKey,
          treasuryATA,
          TREASURY_ADDRESS,
          USDC_MINT_ADDRESS,
        );

      const transaction = new Transaction({ feePayer: userPubKey }).add(
        createTreasuryATA,
        createTransferInstruction(
          senderATA,
          treasuryATA,
          userPubKey,
          BigInt(Math.round(Number(usdcAmount) * 1e6)), // USDC has 6 decimals
          [],
          TOKEN_PROGRAM_ID,
        ),
      );
      const latestBlockhash = await connection.getLatestBlockhash("confirmed");
      transaction.recentBlockhash = latestBlockhash.blockhash;

      const { signature } = await provider.signAndSendTransaction(transaction, {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });

      const confirmation = await connection.confirmTransaction(
        {
          signature,
          blockhash: latestBlockhash.blockhash,
          lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
        },
        "finalized",
      );
      if (confirmation.value.err) {
        throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err)}`);
      }

      // 4. Have ivanaserver verify that transaction on-chain against the
      //    intent's expected amount, and mark the intent "completed".
      const verifyRes = await paymentsRequest.post("/webthree/verify-payment", {
        intentId,
        signature,
        walletAddress,
        paymentMethod: "USDC",
      });
      if (verifyRes.status !== 200) {
        throw new Error("Payment could not be verified.");
      }

      // 5. Only now does Cradle's backend release $HBX — and it independently
      //    re-checks the intent's status with ivanaserver rather than trusting
      //    this client's word that step 4 succeeded.
      const confirmRes = await apiRequest.post("/hbx/buy/confirm", {
        intentId,
        walletAddress,
      });

      showToast(
        `Purchased ${confirmRes.data.hbxAmount} $HBX successfully!`,
        "success",
      );
      setShowBuyModal(false);
    } catch (err) {
      console.log(err);
      showToast(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to complete HBX purchase.",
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
            <button
              type="button"
              className="buyHbxButton"
              onClick={() => setShowBuyModal(true)}
            >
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
            <button
              type="button"
              className="buyModalSubmit"
              onClick={handleBuyHbx}
              disabled={isBuyingHbx}
            >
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
