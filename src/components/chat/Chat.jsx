import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./chat.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { format } from "timeago.js";
import { SocketContext } from "../../context/SocketContext";
import { useNotificationStore } from "../../lib/notificationStore";
import { useToastStore } from "../../lib/toastStore";

// Renders one "chunk" of text — either a plain sentence, or a single
// listing entry (text + optional "View Property Details" button).
function renderChunk(chunk, key) {
  const trimmed = chunk.trim();
  if (!trimmed) return null;

  if (trimmed.includes("— View listing:")) {
    const [listingText, rest] = trimmed.split("— View listing:");
    const urlMatch = rest?.match(/(\/(?:c[a-z0-9]+|[a-z0-9-]+))/i);
    const url = urlMatch ? urlMatch[1] : null;

    return (
      <div key={key} className="messageChunk">
        <span>{listingText.trim()}</span>
        {url && (
          <div style={{ marginTop: "6px" }}>
            <Link to={url} className="listingLinkBtn">
              <span>🏠 View Property Details</span>
              <span>➔</span>
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div key={key} className="messageChunk">
      {trimmed}
    </div>
  );
}

function renderMessageText(text) {
  if (!text) return null;
  const lines = text.split("\n");
  const nodes = [];
  let key = 0;

  lines.forEach((line) => {
    // 1. Long filter URL button replacement — its own line, own button.
    if (line.includes("/list")) {
      const listMatch = line.match(/(\/list\?[^\s]+|\/list\b)/);
      if (listMatch) {
        const url = listMatch[1];
        nodes.push(
          <div key={key++} className="filterLinkWrap">
            <Link to={url} className="filterLinkBtn">
              <span>🔍 Open Filtered Listings Page</span>
              <span>➔</span>
            </Link>
          </div>,
        );
        return;
      }
    }

    // 2. Break a line into bullet items — handles both "• a • b" all on
    // one line, and a line that's just one bullet already.
    const bulletParts = line.split("•").filter((p) => p.trim());

    if (bulletParts.length > 1) {
      nodes.push(
        <ul key={key++} className="messageList">
          {bulletParts.map((part, i) => (
            <li key={i}>{renderChunk(part, `${key}-${i}`)}</li>
          ))}
        </ul>,
      );
    } else if (bulletParts.length === 1) {
      nodes.push(renderChunk(bulletParts[0], key++));
    }
  });

  return nodes;
}

function Chat({ chats }) {
  const [chat, setChat] = useState(null);
  const [isAssistantChat, setIsAssistantChat] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [deletingChatId, setDeletingChatId] = useState(null);
  const [deletedChatIds, setDeletedChatIds] = useState([]);
  const [newMessageId, setNewMessageId] = useState(null);
  const { currentUser } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);
  const [seenChats, setSeenChats] = useState({});
  const [showAssistantTips, setShowAssistantTips] = useState(false);
  const infoRef = useRef(null);

  const messageEndRef = useRef();

  const decrease = useNotificationStore((state) => state.decrease);
  const showToast = useToastStore((state) => state.showToast);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat, isSending]);

  // Close the "how to prompt Urus" popover when clicking anywhere else.
  useEffect(() => {
    if (!showAssistantTips) return;
    const handleClickOutside = (e) => {
      if (infoRef.current && !infoRef.current.contains(e.target)) {
        setShowAssistantTips(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showAssistantTips]);

  const handleOpenAssistant = async () => {
    try {
      const res = await apiRequest("/chats/assistant");
      // The assistant conversation is meant to feel ephemeral: every time
      // it's opened fresh (after a reload, leaving/returning to the page,
      // or just closing and reopening the bubble), start with a blank
      // slate instead of replaying the full accumulated history — that's
      // what was causing the bubble to look overwhelmed with old text.
      const openedAt = Date.now();
      const freshMessages = (res.data.messages || []).filter(
        (m) => new Date(m.createdAt).getTime() >= openedAt,
      );
      setChat({ ...res.data, messages: freshMessages });
      setIsAssistantChat(true);
    } catch (err) {
      console.log(err);
      showToast("Assistant is not available right now.", "error");
    }
  };

  // Closing the assistant bubble actually deletes that conversation
  // server-side (messages cascade-delete with it), so the next time it's
  // opened — even without a reload — it starts completely fresh.
  const handleCloseChat = async () => {
    if (isAssistantChat && chat) {
      try {
        await apiRequest.delete("/chats/" + chat.id);
      } catch (err) {
        console.log(err);
        // Delete failed — the conversation lingers server-side. Mark it
        // read as a fallback so it can't still surface as an unread
        // notification; it'll get filtered out client-side next open
        // anyway (see handleOpenAssistant).
        try {
          await apiRequest.put("/chats/read/" + chat.id);
        } catch (readErr) {
          console.log(readErr);
        }
      }
    }
    setChat(null);
    setIsAssistantChat(false);
  };

  const handleOpenChat = async (id, receiver) => {
    try {
      console.log(id);
      const res = await apiRequest("/chats/" + id);
      if (!res.data.seenBy.includes(currentUser.id)) {
        decrease();
      }
      setChat({ ...res.data, receiver });
      setIsAssistantChat(false);

      // Update the seen status of the opened chat
      setSeenChats((prev) => ({
        ...prev,
        [id]: true,
      }));
    } catch (err) {
      console.log(err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formData = new FormData(e.target);
    const text = formData.get("text");

    if (!text) return;
    setIsSending(true);
    try {
      const res = await apiRequest.post("/messages/" + chat.id, { text });
      const { botMessage, ...message } = res.data;
      setChat((prev) => ({
        ...prev,
        messages: botMessage
          ? [...prev.messages, message, botMessage]
          : [...prev.messages, message],
      }));
      setNewMessageId(botMessage ? botMessage.id : message.id);
      e.target.reset();
      socket?.emit("sendMessage", {
        receiverId: chat.receiver.id,
        data: res.data,
      });
      showToast("Message sent!");

      // The assistant's reply arrives here, synchronously, in the POST
      // response — not through the socket "getMessage" event, which is the
      // only other place that marks a chat read. Without this, the bot's
      // reply sits on the server flagged unseen even while it's sitting
      // right here on screen, and shows up as a stray unread notification
      // later if the conversation doesn't get cleanly deleted on close
      // (e.g. the delete request in handleCloseChat fails, or the user
      // navigates away before it finishes).
      if (isAssistantChat && botMessage) {
        try {
          await apiRequest.put("/chats/read/" + chat.id);
        } catch (err) {
          console.log(err);
        }
      }
    } catch (err) {
      console.log(err);
      const status = err?.response?.status;
      const message = err?.response?.data?.message;

      showToast(
        status === 402
          ? message || "Payment is required before sending a message."
          : "Unable to send message. Please try again.",
        status === 402 ? "info" : "error",
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteChat = async (id) => {
    if (deletingChatId) return;
    setDeletingChatId(id);
    try {
      const [res] = await Promise.all([
        apiRequest.delete("/chats/" + id),
        new Promise((resolve) => setTimeout(resolve, 180)),
      ]);

      if (res.data.message === "Chat deleted successfully!") {
        setDeletedChatIds((prev) => [...prev, id]);
        if (chat?.id === id) setChat(null);
        showToast("Chat deleted successfully!");
      }
    } catch (err) {
      console.log("Failed to delete chat:", err);
      showToast("Unable to delete chat. Please try again.", "error");
    } finally {
      setDeletingChatId(null);
    }
  };

  useEffect(() => {
    const read = async () => {
      try {
        await apiRequest.put("/chats/read/" + chat.id);
      } catch (err) {
        console.log(err);
      }
    };

    if (chat && socket) {
      socket.on("getMessage", (data) => {
        if (chat.id === data.chatId) {
          setChat((prev) => ({ ...prev, messages: [...prev.messages, data] }));
          read();
        }
      });
    }
    return () => {
      socket?.off("getMessage");
    };
  }, [socket, chat]);

  return (
    <div className="chat">
      <div className="messages">
        <div className="messagesHeader">
          <h1>Messages</h1>
          <div className="assistantInfo" ref={infoRef}>
            <button
              type="button"
              className="infoBadge"
              aria-label="Tips for getting good answers from Urus"
              aria-expanded={showAssistantTips}
              onClick={() => setShowAssistantTips((prev) => !prev)}
            >
              i
            </button>
            {showAssistantTips && (
              <div className="infoPopover" role="tooltip">
                <strong>Getting the best out of Urus</strong>
                <ul>
                  <li>Name an area, e.g. "2-bed apartments in Kilimani"</li>
                  <li>Mention your budget or price range</li>
                  <li>Ask about pricing, availability, or booking a viewing</li>
                  <li>Stick to one question at a time for clearer answers</li>
                </ul>
              </div>
            )}
          </div>
        </div>
        <div
          className="message assistantMessage"
          onClick={handleOpenAssistant}
        >
          <div className="assistantAvatar">
            <img src="/logo.png" alt="Urus" />
          </div>
          <span className="assistantName">
            Urus
            <span className="assistantBadge">AI</span>
          </span>
          <p>Ask about pricing, availability, viewings...</p>
        </div>
        {chats
          ?.filter((c) => !deletedChatIds.includes(c.id))
          .map((c) => (
            <div
              className={`message ${deletingChatId === c.id ? "isDeleting" : ""}`}
              key={c.id}
              style={{
                backgroundColor:
                  seenChats[c.id] ||
                  c.seenBy.includes(currentUser.id) ||
                  chat?.id === c.id
                    ? "white"
                    : "#fecd514e",
              }}
              onClick={() => handleOpenChat(c.id, c.receiver)}
            >
              <img src={c.receiver.avatar || "/noavatar.jpg"} alt="" />
              <span>{c.receiver.username}</span>
              <p>{c.lastMessage}</p>
              <button
                disabled={deletingChatId === c.id}
                aria-label={`Delete chat with ${c.receiver.username}`}
                onClick={(e) => {
                  e.stopPropagation(); // Prevent the click from opening the chat
                  handleDeleteChat(c.id);
                }}
              >
                <img src="/closeicon.png" alt="" />
              </button>
            </div>
          ))}
      </div>
      {chat && (
        <div className="chatBox">
          <div className="top">
            <div className="user">
              <img src={chat.receiver.avatar || "noavatar.jpg"} alt="" />
              {chat.receiver.username}
            </div>
            <span className="close" onClick={handleCloseChat}>
              X
            </span>
          </div>
          <div className="center">
            {chat.messages.map((message) => (
              <div
                className={[
                  "chatMessage",
                  message.userId === currentUser.id ? "own" : "",
                  message.id === newMessageId ? "message-enter" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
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
            {isSending && isAssistantChat && (
              <div className="chatMessage typingIndicator">
                <div>
                  <span className="dot" />
                  <span className="dot" />
                  <span className="dot" />
                </div>
              </div>
            )}
            <div ref={messageEndRef}></div>
          </div>
          <form onSubmit={handleSubmit} className="bottom">
            <textarea name="text" disabled={isSending}></textarea>
            <button disabled={isSending} aria-busy={isSending}>
              {isSending ? <span className="spinner" /> : "Send"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default Chat;
