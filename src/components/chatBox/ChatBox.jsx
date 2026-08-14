import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./chatbox.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { format } from "timeago.js";
import { SocketContext } from "../../context/SocketContext";
import { useToastStore } from "../../lib/toastStore";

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
  const [isSending, setIsSending] = useState(false);
  const { currentUser, updateUser } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);
  const showToast = useToastStore((state) => state.showToast);

  const messageEndRef = useRef();
  const sendLockRef = useRef(false);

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
    const { botMessage, rewardPoints, ...message } = res.data;
    setChat((prev) => ({
      ...prev,
      messages: botMessage
        ? [...prev.messages, message, botMessage]
        : [...prev.messages, message],
    }));

    // The server may have just spent this chat's one-off unlock cost out of
    // the sender's reward balance. currentUser is only ever updated via
    // updateUser (see AuthContext), so without this the displayed balance
    // stays stale until something else happens to refresh it.
    if (rewardPoints !== undefined) {
      updateUser({ ...currentUser, rewardPoints });
    }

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
    const text = formData.get("text")?.toString().trim();

    if (!text || sendLockRef.current) return;
    sendLockRef.current = true;
    setIsSending(true);
    try {
      await postMessage(text, e.target);
    } catch (err) {
      console.log(err);
      const status = err?.response?.status;
      const message = err?.response?.data?.message;

      showToast(
        status === 402
          ? message || "Insufficient token balance to message this owner."
          : "Unable to send message. Please try again.",
        status === 402 ? "info" : "error",
      );
    } finally {
      sendLockRef.current = false;
      setIsSending(false);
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
            <textarea name="text"></textarea>
            <button type="submit" disabled={isSending}>{isSending ? "Sending..." : "Send"}</button>
          </form>
        </>
      )}
    </div>
  );
}

export default Chatbox;
