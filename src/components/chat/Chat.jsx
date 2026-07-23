import { useContext, useEffect, useRef, useState } from "react";
import "./chat.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { format } from "timeago.js";
import { SocketContext } from "../../context/SocketContext";
import { useNotificationStore } from "../../lib/notificationStore";
import { useToastStore } from "../../lib/toastStore";

function Chat({ chats }) {
  const [chat, setChat] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [deletingChatId, setDeletingChatId] = useState(null);
  const [deletedChatIds, setDeletedChatIds] = useState([]);
  const [newMessageId, setNewMessageId] = useState(null);
  const { currentUser } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);
  const [seenChats, setSeenChats] = useState({});

  const messageEndRef = useRef();

  const decrease = useNotificationStore((state) => state.decrease);
  const showToast = useToastStore((state) => state.showToast);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  const handleOpenAssistant = async () => {
    try {
      const res = await apiRequest("/chats/assistant");
      setChat(res.data);
    } catch (err) {
      console.log(err);
      showToast("Assistant is not available right now.", "error");
    }
  };

  const handleOpenChat = async (id, receiver) => {
    try {
      console.log(id);
      const res = await apiRequest("/chats/" + id);
      if (!res.data.seenBy.includes(currentUser.id)) {
        decrease();
      }
      setChat({ ...res.data, receiver });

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
    } catch (err) {
      console.log(err);
      showToast("Unable to send message. Please try again.", "error");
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
        <h1>Messages</h1>
        <div className="message" onClick={handleOpenAssistant}>
          <img src="/noavatar.jpg" alt="" />
          <span>Cradle Assistant</span>
          <p>Ask about pricing, availability, viewings...</p>
        </div>
        {chats?.filter((c) => !deletedChatIds.includes(c.id)).map((c) => (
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
            <span className="close" onClick={() => setChat(null)}>
              X
            </span>
          </div>
          <div className="center">
            {chat.messages.map((message) => (
              <div
                className={
                  message.id === newMessageId
                    ? "chatMessage message-enter"
                    : "chatMessage"
                }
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
                <p>{message.text}</p>
                <span>{format(message.createdAt)}</span>
              </div>
            ))}
            <div ref={messageEndRef}></div>
          </div>
          <form onSubmit={handleSubmit} className="bottom">
            <textarea name="text"></textarea>
            <button disabled={isSending} aria-busy={isSending}>
              {isSending ? "Sending..." : "Send"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default Chat;
