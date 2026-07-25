import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./chatbox.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { format } from "timeago.js";
import { SocketContext } from "../../context/SocketContext";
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

const HBX_MINT_ADDRESS_STR = import.meta.env.VITE_HBX_MINT_ADDRESS;
const TREASURY_ADDRESS_STR = import.meta.env.VITE_TREASURY_WALLET;
const SOLANA_RPC =
  import.meta.env.VITE_SOLANA_RPC || "https://api.devnet.solana.com";

// Builds, signs, and sends the on-chain $HBX transfer for a chat-unlock
// payment, then has ivanaserver verify it. Mirrors the exact flow already
// proven out in profilePage.jsx's handleBuyHbx — same steps, same order,
// just paying HBX directly instead of USDC. Returns nothing; throws with a
// user-facing message on any failure so the caller can toast it.
async function payHbxUnlock({ intentId, hbxAmount, walletAddress }) {
  const walletId = getStoredWalletId();
  if (!walletAddress || !walletId || !WALLET_PROVIDERS[walletId]) {
    throw new Error("Connect a wallet first to message this owner.");
  }
  if (!HBX_MINT_ADDRESS_STR || !TREASURY_ADDRESS_STR) {
    throw new Error(
      "Chat unlock payments aren't configured yet. Missing VITE_HBX_MINT_ADDRESS or VITE_TREASURY_WALLET.",
    );
  }

  const provider = WALLET_PROVIDERS[walletId]?.getProvider();
  if (!provider) throw new Error("Please reconnect your wallet.");

  if (!provider.publicKey || provider.publicKey.toString() !== walletAddress) {
    throw new Error("Your wallet account changed. Reconnect it and try again.");
  }

  const HBX_MINT_ADDRESS = new PublicKey(HBX_MINT_ADDRESS_STR);
  const TREASURY_ADDRESS = new PublicKey(TREASURY_ADDRESS_STR);
  const connection = new Connection(SOLANA_RPC, "confirmed");
  const userPubKey = provider.publicKey;

  const senderATA = await getAssociatedTokenAddress(HBX_MINT_ADDRESS, userPubKey);
  const treasuryATA = await getAssociatedTokenAddress(
    HBX_MINT_ADDRESS,
    TREASURY_ADDRESS,
  );

  const transaction = new Transaction({ feePayer: userPubKey }).add(
    createAssociatedTokenAccountIdempotentInstruction(
      userPubKey,
      treasuryATA,
      TREASURY_ADDRESS,
      HBX_MINT_ADDRESS,
    ),
    createTransferInstruction(
      senderATA,
      treasuryATA,
      userPubKey,
      BigInt(Math.round(Number(hbxAmount) * 1e9)), // $HBX has 9 decimals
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

  // Have ivanaserver verify the transfer on-chain against the intent.
  const verifyRes = await paymentsRequest.post("/webthree/verify-payment", {
    intentId,
    signature,
    walletAddress,
    paymentMethod: "HBX",
  });
  if (verifyRes.status !== 200) {
    throw new Error("Payment could not be verified.");
  }
}

function renderMessageText(text) {
  if (!text) return null;
  const lines = text.split("\n");

  return lines.map((line, i) => {
    // 1. Long filter URL button replacement
    if (line.includes("/list")) {
      const listMatch = line.match(/(\/list\?[^\s]+|\/list\b)/);
      if (listMatch) {
        const url = listMatch[1];
        return (
          <div key={i} style={{ marginTop: "10px", marginBottom: "6px" }}>
            <Link
              to={url}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                backgroundColor: "#fece51",
                color: "#111",
                borderRadius: "8px",
                fontWeight: "700",
                fontSize: "13px",
                textDecoration: "none",
                boxShadow: "0 2px 6px rgba(254, 206, 81, 0.4)",
              }}
            >
              <span>🔍 Open Filtered Listings Page</span>
              <span>➔</span>
            </Link>
          </div>
        );
      }
    }

    // 2. Individual Listing link button replacement: "— View listing: /c..."
    if (line.includes("— View listing:")) {
      const parts = line.split("— View listing:");
      const listingText = parts[0];
      const urlMatch = parts[1]?.match(/(\/(?:c[a-z0-9]+|[a-z0-9-]+))/i);
      const url = urlMatch ? urlMatch[1] : null;

      return (
        <div key={i} style={{ marginBottom: "8px" }}>
          <span>{listingText}</span>
          {url && (
            <div style={{ marginTop: "4px" }}>
              <Link
                to={url}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "5px 10px",
                  backgroundColor: "#e0f2fe",
                  color: "#0369a1",
                  borderRadius: "6px",
                  fontWeight: "600",
                  fontSize: "12px",
                  textDecoration: "none",
                }}
              >
                <span>🏠 View Property Details</span>
                <span>➔</span>
              </Link>
            </div>
          )}
        </div>
      );
    }

    return (
      <span
        key={i}
        style={{ display: "block", marginBottom: line.trim() ? "4px" : "0" }}
      >
        {line}
      </span>
    );
  });
}

function Chatbox({ chatId, receiver }) {
  const [chat, setChat] = useState(null);
  const { currentUser } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);
  const showToast = useToastStore((state) => state.showToast);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const messageEndRef = useRef();

  // Runs the create-intent → pay on-chain → verify → confirm flow, exactly
  // mirroring the HBX purchase flow in profilePage.jsx. Returns true once
  // the chat is confirmed unlocked, false otherwise (already toasted).
  const unlockChat = async () => {
    const walletAddress = localStorage.getItem("walletAddress");
    if (!walletAddress) {
      showToast("Connect a wallet first to message this owner.", "error");
      return false;
    }

    try {
      const intentRes = await apiRequest.post(`/messages/${chatId}/unlock-intent`, {
        walletAddress,
      });
      if (intentRes.data.unlocked) return true;

      const { intentId, hbxAmount } = intentRes.data;
      await payHbxUnlock({ intentId, hbxAmount, walletAddress });

      const confirmRes = await apiRequest.post(
        `/messages/${chatId}/unlock-confirm`,
        { intentId, walletAddress },
      );
      return !!confirmRes.data.unlocked;
    } catch (err) {
      console.log(err);
      showToast(
        err?.response?.data?.message || err.message || "Could not unlock this chat.",
        "error",
      );
      return false;
    }
  };

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  useEffect(() => {
    const fetchChat = async () => {
      try {
        const res = await apiRequest("/chats/" + chatId);
        setChat({ ...res.data, receiver });
      } catch (err) {
        console.log(err);
      }
    };
    fetchChat();
  }, [chatId, receiver]);

  const postMessage = async (text, formEl) => {
    const res = await apiRequest.post("/messages/" + chatId, { text });
    const { botMessage, ...message } = res.data;
    setChat((prev) => ({
      ...prev,
      messages: botMessage
        ? [...prev.messages, message, botMessage]
        : [...prev.messages, message],
    }));
    formEl?.reset();
    socket?.emit("sendMessage", {
      receiverId: receiver.id,
      data: res.data,
    });
    showToast("Message sent!");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formData = new FormData(e.target);
    const text = formData.get("text");

    if (!text) return;
    try {
      await postMessage(text, e.target);
    } catch (err) {
      const status = err?.response?.status;
      const message = err?.response?.data?.message;

      if (status !== 402) {
        console.log(err);
        showToast("Unable to send message. Please try again.", "error");
        return;
      }

      // Not unlocked yet — walk the user through paying for chat access,
      // then automatically retry sending this same message.
      showToast(
        message || "This chat needs to be unlocked with $HBX first.",
        "info",
      );
      setIsUnlocking(true);
      const unlocked = await unlockChat();
      setIsUnlocking(false);

      if (!unlocked) return;

      try {
        await postMessage(text, e.target);
      } catch (retryErr) {
        console.log(retryErr);
        showToast("Unable to send message. Please try again.", "error");
      }
    }
  };

  useEffect(() => {
    const read = async () => {
      try {
        await apiRequest.put("/chats/read/" + chatId);
      } catch (err) {
        console.log(err);
      }
    };

    if (chat && socket) {
      socket.on("getMessage", (data) => {
        if (chatId === data.chatId) {
          setChat((prev) => ({ ...prev, messages: [...prev.messages, data] }));
          read();
        }
      });
    }
    return () => {
      socket?.off("getMessage");
    };
  }, [socket, chat, chatId]);

  return (
    <div className="chatBox">
      {chat && (
        <>
          <div className="top">
            <div className="user">
              <img src={chat.receiver.avatar || "noavatar.jpg"} alt="" />
              {chat.receiver.username}
            </div>
            <span className="close" onClick={() => setChat(null)}>
              X
            </span>
          </div>
          <div className="center">
            {chat.messages.map((message) => (
              <div
                className="chatMessage"
                style={{
                  alignSelf:
                    message.userId === currentUser.id
                      ? "flex-end"
                      : "flex-start",
                  textAlign:
                    message.userId === currentUser.id ? "right" : "left",
                }}
                key={message.id}
              >
                <div>{renderMessageText(message.text)}</div>
                <span>{format(message.createdAt)}</span>
              </div>
            ))}
            <div ref={messageEndRef}></div>
          </div>
          <form onSubmit={handleSubmit} className="bottom">
            <textarea name="text" disabled={isUnlocking}></textarea>
            <button disabled={isUnlocking}>
              {isUnlocking ? "Unlocking chat…" : "Send"}
            </button>
          </form>
          {isUnlocking && (
            <div className="unlockNotice">
              Confirming your $HBX payment on-chain — approve the transaction
              in your wallet if prompted…
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Chatbox;
