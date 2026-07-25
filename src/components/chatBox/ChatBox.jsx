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
import { Transaction } from "@solana/web3.js";

// Builds, signs, and submits the on-chain $HBX transfer for a chat-unlock
// payment via ivanaserver's sponsored (fee-abstracted) flow. Mirrors the
// exact flow already proven out in profilePage.jsx's handleBuyHbx — same
// steps, same order, just paying HBX directly instead of USDC. Returns
// nothing; throws with a user-facing message on any failure so the caller
// can toast it.
async function payHbxUnlock({ intentId, walletAddress }) {
  const walletId = getStoredWalletId();
  if (!walletAddress || !walletId || !WALLET_PROVIDERS[walletId]) {
    throw new Error("Connect a wallet first to message this owner.");
  }

  const provider = WALLET_PROVIDERS[walletId]?.getProvider();
  if (!provider) throw new Error("Please reconnect your wallet.");

  if (!provider.publicKey || provider.publicKey.toString() !== walletAddress) {
    throw new Error("Your wallet account changed. Reconnect it and try again.");
  }

  // Ask ivanaserver to build the transaction. It computes and splits the
  // treasury/VAT/platform-fee legs itself and its fee payer wallet covers
  // the network fee, so the buyer only needs the $HBX itself, no SOL.
  const buildRes = await paymentsRequest.post(
    "/webthree/build-payment-transaction",
    { intentId, walletAddress, paymentMethod: "HBX" },
  );
  const { orderId, transaction: serializedTransaction } = buildRes.data;

  // Deserialize and have the buyer's wallet add its signature. The fee
  // payer already signed server-side — this must only ADD a signature,
  // never signAndSend, or the message changes and both the fee payer's
  // signature and ivanaserver's expected-message check invalidate.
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

  // Submit the fully-signed transaction. ivanaserver broadcasts it,
  // confirms on-chain, and marks the intent "completed" itself.
  const submitRes = await paymentsRequest.post(
    "/webthree/submit-payment-transaction",
    { orderId, signedTransaction: signedTransactionBase64 },
  );
  if (!submitRes.data?.success) {
    throw new Error(
      submitRes.data?.message || "Payment could not be submitted.",
    );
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

      const { intentId } = intentRes.data;
      await payHbxUnlock({ intentId, walletAddress });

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
