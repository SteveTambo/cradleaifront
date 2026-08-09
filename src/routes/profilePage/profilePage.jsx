import Chat from "../../components/chat/Chat";
import List from "../../components/list/List";
import "./profilePage.scss";
import apiRequest from "../../lib/apiRequest";
import { Await, Link, useLoaderData, useNavigate } from "react-router-dom";
import { Suspense, useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { useToastStore } from "../../lib/toastStore";
import { usePlatform } from "../../lib/usePlatform";
import InfoTooltip from "../../components/infoTooltip/InfoTooltip";
import {
  getStoredWalletId,
  WALLET_PROVIDERS,
  ensureConnected,
} from "../../walletProviders";
import paymentsRequest from "../../lib/paymentsRequest";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";

// Cap used purely to render the token balance as a progress bar. It does not
// represent an account limit — values above it simply render as a full bar.
const TOKEN_BALANCE_MAX = 1000;

// Read-only balance check, same pattern as fetchHBXBalanceForAddress in
// Navbar.jsx — only needs the public key, never prompts the wallet. Used to
// catch an empty/underfunded USDC wallet up front, before we spend a round
// trip creating a payment intent and popping the wallet's approval screen
// for a purchase that ivanaserver would reject anyway (it does the same
// check server-side in buildPaymentTransaction — this is purely a faster,
// friendlier version of that same rejection). A wallet that's never held
// USDC has no associated token account at all, which getParsedTokenAccounts
// ByOwner simply reports as no results, not an error.
async function fetchUsdcBalanceForAddress(address) {
  const connection = new Connection(import.meta.env.VITE_SOLANA_RPC);
  const accounts = await connection.getParsedTokenAccountsByOwner(
    new PublicKey(address),
    { mint: new PublicKey(import.meta.env.VITE_USDC_MINT_ADDRESS) },
  );
  if (accounts.value.length > 0) {
    return accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
  }
  return 0;
}

// Fallback only — used if /hbx/rate can't be reached (offline, backend
// hiccup). The real rate always comes from the backend below, so this
// number never has to be kept in sync with REWARDS_PER_USDC by hand; see
// that constant in hbxPurchase.controller.js for why that matters.
const FALLBACK_REWARDS_PER_USDC = 10;

// The storefront-side minimum purchase, in tokens — independent of the
// current rate. Today rewardsPerUsdc happens to also be 10, so the two
// numbers match, but they mean different things: rewardsPerUsdc is a
// price (tokens per USDC), MIN_TOKEN_PURCHASE is a policy (smallest order
// we'll accept). Keeping this as its own constant means the minimum stays
// at 10 tokens even if the rate is ever tuned to something else — without
// this, a rate change would silently change the minimum too, since the
// stepper's floor used to just be "one step" (see effectiveMinTokens
// below, which is whichever of the two is larger). The backend's own
// /hbx/buy validation is the actual source of truth on what it will
// accept; this is purely to set correct customer expectations up front
// and avoid a round trip to discover the amount is too small.
const MIN_TOKEN_PURCHASE = 10;

function LogoutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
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
    >
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function CoinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 15.5c0 1 1 1.5 2.5 1.5s2.5-.6 2.5-1.6c0-2.2-5-1-5-3.2 0-1 1-1.6 2.5-1.6s2.5.5 2.5 1.5" />
      <path d="M12 7.5v1" />
      <path d="M12 15.5v1" />
    </svg>
  );
}

// Loading placeholders shown while the profile page's post/chat lists are
// still fetching (see the Suspense fallbacks below). Mirrors the shimmer
// treatment used for the post-edit skeleton on NewPostPage, just shaped to
// match a row of listing Cards / chat rows instead of a form.
function PostListSkeleton({ count = 2 }) {
  return (
    <div className="listSkeleton">
      {Array.from({ length: count }).map((_, i) => (
        <div className="skeletonCard" key={i}>
          <div className="skeletonThumb" />
          <div className="skeletonCardBody">
            <div className="skeletonLine short" />
            <div className="skeletonLine tiny" />
            <div className="skeletonLine price" />
            <div className="skeletonLine wide" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatListSkeleton({ count = 3 }) {
  return (
    <div className="chatSkeleton">
      {Array.from({ length: count }).map((_, i) => (
        <div className="skeletonChatRow" key={i}>
          <div className="skeletonAvatar" />
          <div className="skeletonChatBody">
            <div className="skeletonLine short" />
            <div className="skeletonLine wide" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProfilePage() {
  const data = useLoaderData();
  const { isMobile, isMobileWeb, isPWA } = usePlatform();

  const { updateUser, currentUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isBuyingRewards, setIsBuyingRewards] = useState(false);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [txSignature, setTxSignature] = useState(null);
  const [rewardsPerUsdc, setRewardsPerUsdc] = useState(
    FALLBACK_REWARDS_PER_USDC,
  );
  // Primary input is now the token amount itself (stepped by the current
  // rewardsPerUsdc rate, so every step moves the USDC price by a clean
  // whole number). The USDC price is derived from this, not the other way
  // around — see tokenAmount/usdcAmount below.
  const [tokenAmount, setTokenAmount] = useState(
    25 * FALLBACK_REWARDS_PER_USDC,
  );
  const [deletedPostIds, setDeletedPostIds] = useState([]);
  const [unsavedPostIds, setUnsavedPostIds] = useState([]);

  const handlePostDeleted = (postId) => {
    setDeletedPostIds((prev) => [...prev, postId]);
  };

  // Pulls the current reward rate from the backend so the "you'll receive
  // X" estimate below always matches what confirmHbxPurchase will actually
  // credit — see REWARDS_PER_USDC in hbxPurchase.controller.js. Falls back
  // to FALLBACK_REWARDS_PER_USDC (silently — this is a display estimate,
  // not the purchase itself) if the request fails.
  useEffect(() => {
    let cancelled = false;
    apiRequest
      .get("/hbx/rate")
      .then((res) => {
        if (!cancelled && typeof res.data?.rewardsPerUsdc === "number") {
          setRewardsPerUsdc(res.data.rewardsPerUsdc);
        }
      })
      .catch(() => {
        // Keep the fallback value — nothing to show the user here.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePostUnsaved = (postId) => {
    setUnsavedPostIds((prev) => [...prev, postId]);
  };

  // One "step" is worth exactly 1 USDC at the current rate, so the price
  // label always shows a clean number as the user taps +/-.
  const tokenStep = rewardsPerUsdc > 0 ? rewardsPerUsdc : FALLBACK_REWARDS_PER_USDC;
  // The floor a customer can actually reach via the stepper/input. Usually
  // equal to MIN_TOKEN_PURCHASE (10), but if the rate ever meant one step
  // was worth *more* than 10 tokens, the floor rises to match — you can
  // never buy a partial step anyway, so the real minimum is whichever of
  // the two is larger.
  const effectiveMinTokens = Math.max(tokenStep, MIN_TOKEN_PURCHASE);
  const numericTokenAmount = Number(tokenAmount) || 0;
  const usdcAmount =
    numericTokenAmount > 0 ? numericTokenAmount / tokenStep : 0;
  const usdcDisplay = (Math.round(usdcAmount * 100) / 100).toString();
  const minPurchaseUsdcDisplay = (
    Math.round((effectiveMinTokens / tokenStep) * 100) / 100
  ).toString();
  // Live, as-you-type check — true the moment a customer has typed
  // *something* below the floor, before they've even blurred the field.
  // Excludes 0/empty so clearing the input to retype a new value doesn't
  // flash the warning for a field that's simply mid-edit.
  const isBelowMinimum =
    numericTokenAmount > 0 && numericTokenAmount < effectiveMinTokens;

  const handleIncrementTokens = () => {
    setTokenAmount((prev) => Math.max(effectiveMinTokens, Number(prev) || 0) + tokenStep);
  };

  const handleDecrementTokens = () => {
    setTokenAmount((prev) =>
      Math.max(effectiveMinTokens, (Number(prev) || 0) - tokenStep),
    );
  };

  // Silently snapping a below-minimum value back up (the old behavior)
  // reads as the input "not accepting" what was typed, with no
  // explanation why. Surface it as a toast instead, so a customer who
  // types e.g. "5" understands why the field jumped to 10 rather than
  // assuming it's broken.
  const handleTokenAmountBlur = () => {
    setTokenAmount((prev) => {
      const n = Number(prev);
      if (!n || n < effectiveMinTokens) {
        showToast(`Minimum purchase is ${effectiveMinTokens} tokens.`, "info");
        return effectiveMinTokens;
      }
      return Math.round(n);
    });
  };

  const tokenBalance = currentUser.rewardPoints ?? 0;
  const tokenProgressPercent = Math.min(
    100,
    Math.max(0, (tokenBalance / TOKEN_BALANCE_MAX) * 100),
  );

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
      showToast("Connect a wallet first to buy tokens.", "error");
      return;
    }

    if (!numericTokenAmount || numericTokenAmount <= 0 || usdcAmount <= 0) {
      showToast("Enter a valid token amount.", "error");
      return;
    }

    if (numericTokenAmount < effectiveMinTokens) {
      showToast(`Minimum purchase is ${effectiveMinTokens} tokens.`, "error");
      return;
    }

    setIsBuyingRewards(true);

    // 0. Check the wallet actually has enough USDC before we do anything
    //    else — creating an intent, running the AML check, and popping the
    //    wallet's approval screen are all wasted if this fails, and
    //    ivanaserver's own build-payment-transaction rejection (a plain
    //    400) is a much slower, less friendly way for the buyer to find
    //    out. If the RPC lookup itself fails (network hiccup, etc.) we
    //    don't block the purchase on it — just fall through and let the
    //    normal flow (and its own error handling) take over.
    try {
      const usdcBalance = await fetchUsdcBalanceForAddress(walletAddress);
      if (usdcBalance <= 0) {
        showToast(
          "Insufficient USDC balance. This wallet has 0 USDC — add funds and try again.",
          "error",
        );
        setIsBuyingRewards(false);
        return;
      }
      if (usdcBalance < usdcAmount) {
        showToast(
          `Insufficient USDC balance. This purchase needs ~${usdcAmount.toFixed(2)} USDC, but this wallet only has ${usdcBalance.toFixed(2)}.`,
          "error",
        );
        setIsBuyingRewards(false);
        return;
      }
    } catch (balanceErr) {
      console.log("USDC balance pre-check failed, continuing:", balanceErr);
    }

    try {
      // 1. Create the payment intent server-side (needs the tenant API key,
      //    so Cradle's own backend does this). No rewards are credited yet.
      const intentRes = await apiRequest.post("/hbx/buy", {
        usdcAmount,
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

      // This is the one point in the app where the user is required to have
      // a live, connected wallet — buying tokens. If the in-memory provider
      // session doesn't already hold the matching public key (e.g. a fresh
      // app launch on Android, where the native Mobile Wallet Adapter
      // session isn't restored automatically), this is what surfaces the
      // wallet's approval screen. The address saved when the wallet was
      // connected can also go stale if the user changes accounts in
      // Phantom/Solflare — never construct a transaction for one account
      // and ask another to sign it.
      let provider;
      try {
        provider = await ensureConnected(walletId, walletAddress);
      } catch (error) {
        if (error.message === "wallet_account_mismatch") {
          showToast(
            "Your wallet account changed. Reconnect it and try again.",
            "error",
          );
        } else if (error.message === "wallet_not_installed") {
          showToast("Please reconnect your wallet.", "error");
        } else {
          showToast("Could not connect your wallet. Please try again.", "error");
        }
        setIsBuyingRewards(false);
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

      // ivanaserver broadcasts the transaction in this step, so the
      // on-chain signature is only known once submit resolves.
      setTxSignature(submitRes.data?.signature ?? null);

      // 6. Only now does Cradle's backend credit reward points — and it
      //    independently re-checks the intent's status with ivanaserver
      //    rather than trusting this client's word that step 5 succeeded.
      //    Nothing is bought or transferred on-chain beyond the USDC
      //    payment itself; there is no $HBX involved at any point.
      const confirmRes = await apiRequest.post("/hbx/buy/confirm", {
        intentId,
        walletAddress,
      });

      updateUser({
        ...currentUser,
        rewardPoints: confirmRes.data.rewardBalance,
      });

      setShowBuyModal(false);
      setShowSuccessModal(true);
    } catch (err) {
      console.log(err);
      showToast(
        // Strapi (ivanaserver) puts rejection messages under
        // response.data.error.message, not response.data.message directly —
        // e.g. the exact "no USDC token account" / insufficient-balance
        // wording from buildPaymentTransaction lives here. Falling back to
        // response.data.message too in case that ever changes upstream.
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          "Unable to complete token purchase.",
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
            <div className="titleActions">
              <Link to="/profile/update">
                <button>Update Profile</button>
              </Link>
              <button
                type="button"
                className="logoutIconButton"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-busy={isLoggingOut}
                aria-label={isLoggingOut ? "Signing out..." : "Logout"}
                title={isLoggingOut ? "Signing out..." : "Logout"}
              >
                {isLoggingOut ? <SpinnerIcon /> : <LogoutIcon />}
              </button>
            </div>
          </div>
          <div className="info">
            <span>
              <img src={currentUser.avatar || "noavatar.jpg"} alt="" />
            </span>
            {!isMobileWeb && (
              <button
                type="button"
                className="buyHbxButton"
                onClick={() => setShowBuyModal(true)}
              >
                <CoinIcon />
                Buy Tokens
              </button>
            )}
            <span>
              Username: <b>{currentUser.username}</b>
            </span>
            <span>
              Role: <b>{currentUser.role}</b>
            </span>

            <div
              className="tokenBalanceButton"
              role="group"
              aria-label={`Token balance: ${tokenBalance}`}
            >
              <span className="tokenBalanceLabelRow">
                <span className="tokenBalanceLabel">Token Balance</span>
                <InfoTooltip
                  label="About buying tokens"
                  variant="dot"
                >
                  <strong>Buying tokens</strong>
                  <ul>
                    <li>1 USDC = {rewardsPerUsdc} tokens</li>
                    <li>Minimum purchase: {effectiveMinTokens} tokens</li>
                    <li>Paid on-chain with USDC from a connected wallet</li>
                  </ul>
                </InfoTooltip>
              </span>
              <span className="tokenBalanceValue">{tokenBalance}</span>
              <LinearProgress
                variant="determinate"
                value={tokenProgressPercent}
                className="tokenBalanceProgress"
                sx={{
                  width: "100%",
                  height: 8,
                  borderRadius: 8,
                  backgroundColor: "rgba(255,255,255,0.35)",
                  "& .MuiLinearProgress-bar": {
                    borderRadius: 8,
                    background:
                      "linear-gradient(90deg, #ffffff 0%, #d8f3ff 100%)",
                  },
                }}
              />
            </div>
            {(isMobile || isMobileWeb || isPWA) && (
              <div className="mobileTokenNotice">
                <div className="noticeHeader">
                  <span className="noticeIcon">💡</span>
                  <span className="noticeTitle">Desktop Token Purchase</span>
                </div>
                <p>
                  Tokens can also be bought on desktop web at{" "}
                  <a
                    href="https://cradlebeta.habixgroup.top"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    cradlebeta.habixgroup.top
                  </a>{" "}
                  in case of mobile wallet issues.
                </p>
              </div>
            )}
          </div>
          <div className="title">
            <h1>My Listings</h1>
            <Link to="/add">
              <button>Create New Post</button>
            </Link>
          </div>
          <Suspense fallback={<PostListSkeleton count={4} />}>
            <Await
              resolve={data.postResponse}
              errorElement={<p>Error loading posts!</p>}
            >
              {(postResponse) => (
                <List
                  posts={postResponse.data.userPosts.filter(
                    (p) => !deletedPostIds.includes(p.id),
                  )}
                  perPage={4}
                  showDeleteButton
                  onDeleted={handlePostDeleted}
                />
              )}
            </Await>
          </Suspense>
          <div className="title">
            <h1>Saved Listings</h1>
          </div>
          <Suspense fallback={<PostListSkeleton count={4} />}>
            <Await
              resolve={data.postResponse}
              errorElement={<p>Error loading posts!</p>}
            >
              {(postResponse) => (
                <List
                  posts={postResponse.data.savedPosts.filter(
                    (p) => !unsavedPostIds.includes(p.id),
                  )}
                  perPage={4}
                  showUnsaveButton
                  onUnsaved={handlePostUnsaved}
                />
              )}
            </Await>
          </Suspense>
        </div>
      </div>
      {showBuyModal && (
        <div
          className="buyModalOverlay"
          onClick={() => setShowBuyModal(false)}
        >
          <div className="buyModal" onClick={(e) => e.stopPropagation()}>
            <div className="buyModalHeader">
              <div className="buyModalTitle">
                <span className="buyModalIcon">$</span>
                <h3>Buy Tokens</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBuyModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p>Use USDC to buy tokens for chat access. 1 USDC = 10 Tokens.</p>
            <p
              className={`minPurchaseNotice${isBelowMinimum ? " minPurchaseNotice--warning" : ""}`}
              id="minPurchaseHint"
              role={isBelowMinimum ? "alert" : undefined}
            >
              <span aria-hidden="true">{isBelowMinimum ? "⚠️" : "ℹ️"}</span>{" "}
              {isBelowMinimum ? (
                <>Minimum purchase is <strong>{effectiveMinTokens} tokens</strong>.</>
              ) : (
                <>
                  Minimum purchase: <strong>{effectiveMinTokens} tokens</strong> (${minPurchaseUsdcDisplay} USDC)
                </>
              )}
            </p>
            {(isMobile || isMobileWeb || isPWA) && (
              <p className="mobileModalNotice">
                💡 <strong>Desktop Notice:</strong> Tokens can also be purchased on desktop web at <strong>cradlebeta.habixgroup.top</strong> if your mobile wallet experiences connection issues.
              </p>
            )}
            <label>
              Token amount
              <div className="tokenStepper">
                <button
                  type="button"
                  className="stepperBtn stepperBtnMinus"
                  onClick={handleDecrementTokens}
                  disabled={numericTokenAmount <= effectiveMinTokens}
                  aria-label="Decrease token amount"
                >
                  −
                </button>
                <input
                  type="number"
                  className="stepperInput"
                  min={effectiveMinTokens}
                  step={tokenStep}
                  inputMode="numeric"
                  value={tokenAmount}
                  onChange={(e) => setTokenAmount(e.target.value)}
                  onBlur={handleTokenAmountBlur}
                  aria-label="Token amount"
                  aria-describedby="minPurchaseHint"
                />
                <button
                  type="button"
                  className="stepperBtn stepperBtnPlus"
                  onClick={handleIncrementTokens}
                  aria-label="Increase token amount"
                >
                  +
                </button>
                <span className="stepperPrice">${usdcDisplay} USDC</span>
              </div>
            </label>
            <button
              type="button"
              className="buyModalSubmit"
              onClick={handleBuyRewards}
              disabled={isBuyingRewards || numericTokenAmount < effectiveMinTokens}
              title={
                numericTokenAmount < effectiveMinTokens
                  ? `Minimum purchase is ${effectiveMinTokens} tokens.`
                  : undefined
              }
            >
              {isBuyingRewards
                ? "Processing..."
                : numericTokenAmount < effectiveMinTokens
                  ? `Minimum ${effectiveMinTokens} tokens`
                  : "Buy Tokens"}
            </button>
          </div>
        </div>
      )}

      {showSuccessModal && (
        <div
          className="buyModalOverlay"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            className="buyModal successModal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="successModalIcon">
              <CheckIcon />
            </div>
            <h3>Payment Successful!</h3>
            <p>
              Your tokens have been credited to your account.
              {txSignature && (
                <>
                  {" "}
                  Tx:{" "}
                  <a
                    className="successModalTxLink"
                    href={`https://solscan.io/tx/${txSignature}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={txSignature}
                  >
                    {txSignature.slice(0, 16)}…
                  </a>
                </>
              )}
            </p>
            <button
              type="button"
              className="buyModalSubmit"
              onClick={() => setShowSuccessModal(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="chatContainer">
        <div className="wrapper">
          <Suspense fallback={<ChatListSkeleton count={4} />}>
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
