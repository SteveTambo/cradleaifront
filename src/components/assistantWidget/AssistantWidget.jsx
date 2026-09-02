import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "timeago.js";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { renderMessageText } from "../../lib/renderChatMessage.jsx";
import "./assistantWidget.scss";

// A site-wide floating launcher for Urus — the same AI assistant already
// reachable from the top of the Messages page (see Chat.jsx's
// handleOpenAssistant/handleCloseChat, which this mirrors), just available
// from anywhere instead of only after navigating to Messages. Replaces the
// third-party Chatwoot widget that used to be mounted here (App.jsx) —
// Urus is entirely first-party (cradleaiback's own /chats/assistant +
// /messages/:chatId), so there's no external script, no separate service
// to configure, and nothing new to add to the CSP.
//
// Same ephemeral design as the Messages-page version: opening always
// starts from a blank slate (only messages created after this open are
// shown — a fresh /chats/assistant call may still return older history if
// a previous close's delete failed), and closing deletes the conversation
// server-side so the next open is clean again.
const CLOSE_ANIM_MS = 200;

const GREETING_TIPS = [
  'Name an area, e.g. "2-bed apartments in Kilimani"',
  "Mention your budget or price range",
  "Ask about pricing, availability, or booking a viewing",
  // Urus answers how-do-I questions about the app now (see cradleaiback's
  // HOW_TO_TOPICS) and takes you to the page that does it — worth saying,
  // since nobody would think to ask an assistant labelled "listings,
  // pricing, availability" where their referral code lives.
  "Ask how to do something — post a listing, change your photo, find your referral code",
];

// Small local components so the closed bar and the open input can show the
// same two glyphs without either copy drifting from the other.
function SparkleIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7z" />
      <path d="M18 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h13" />
      <path d="M12.5 6.5L19 12l-6.5 5.5" />
    </svg>
  );
}

const AssistantWidget = () => {
  const { currentUser } = useContext(AuthContext);

  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);
  const sendLockRef = useRef(false);
  const messageEndRef = useRef(null);

  useEffect(() => {
    if (open) messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat?.messages, isSending, open]);

  const openAssistantChat = async () => {
    setLoadingChat(true);
    setError(null);
    try {
      const res = await apiRequest("/chats/assistant");
      const openedAt = Date.now();
      const freshMessages = (res.data.messages || []).filter(
        (m) => new Date(m.createdAt).getTime() >= openedAt,
      );
      setChat({ ...res.data, messages: freshMessages });
    } catch (err) {
      console.log(err);
      setError("Urus isn't available right now. Try again shortly.");
    } finally {
      setLoadingChat(false);
    }
  };

  const handleToggle = () => {
    if (open) {
      handleClose();
      return;
    }
    setOpen(true);
    if (currentUser) openAssistantChat();
  };

  // Mirrors Chat.jsx's handleCloseChat exactly: deletes the conversation
  // server-side (messages cascade-delete with it) so the next open starts
  // fresh, with a minimum-duration timer so the exit animation always gets
  // to finish, whether the request is instant or slow.
  const handleClose = async () => {
    if (isClosing) return;
    setIsClosing(true);

    const deleteAssistantChat = async () => {
      if (!chat) return;
      try {
        await apiRequest.delete("/chats/" + chat.id);
      } catch (err) {
        console.log(err);
        try {
          await apiRequest.put("/chats/read/" + chat.id);
        } catch (readErr) {
          console.log(readErr);
        }
      }
    };

    await Promise.all([
      deleteAssistantChat(),
      new Promise((resolve) => setTimeout(resolve, CLOSE_ANIM_MS)),
    ]);

    setOpen(false);
    setChat(null);
    setIsClosing(false);
    setDraft("");
    setError(null);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !chat || sendLockRef.current) return;

    sendLockRef.current = true;
    setIsSending(true);
    setError(null);
    try {
      const res = await apiRequest.post("/messages/" + chat.id, { text });
      const { botMessage, ...message } = res.data;
      setChat((prev) => ({
        ...prev,
        messages: botMessage
          ? [...prev.messages, message, botMessage]
          : [...prev.messages, message],
      }));
      setDraft("");

      // The bot's reply arrives here, synchronously, in the POST response —
      // mark the chat read so it can't linger as a stray unread
      // notification (same reasoning as Chat.jsx's handleSubmit).
      if (botMessage) {
        try {
          await apiRequest.put("/chats/read/" + chat.id);
        } catch (err) {
          console.log(err);
        }
      }
    } catch (err) {
      console.log(err);
      const status = err?.response?.status;
      setError(
        status === 402
          ? err?.response?.data?.message || "Payment is required before sending a message."
          : "Couldn't reach Urus. Please try again.",
      );
    } finally {
      sendLockRef.current = false;
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      handleSend(e);
    }
  };

  return (
    <div className="assistantWidget">
      {open && (
        <div className={`assistantPanel${isClosing ? " assistantPanelClosing" : ""}`} role="dialog" aria-label="Urus assistant">
          <div className="assistantHeader">
            <span className="assistantHeaderTitle">
              <span className="assistantHeaderAvatar">
                <img src="/logo.png" alt="" />
              </span>
              {/* Name over a muted one-liner, mirroring the search card's
                  LOCATION / "Search a city or suburb" pairing. */}
              <span className="assistantHeaderText">
                <span className="assistantHeaderName">
                  Urus
                  <span className="assistantBadge">AI</span>
                </span>
                <span className="assistantHeaderHint">
                  Listings, pricing &amp; how things work
                </span>
              </span>
            </span>
            <button
              type="button"
              className="assistantClose"
              onClick={handleClose}
              disabled={isClosing}
              aria-label="Close assistant"
              aria-busy={isClosing}
            >
              {isClosing ? <span className="assistantCloseSpinner" /> : "×"}
            </button>
          </div>

          <div className="assistantMessages">
            {!currentUser ? (
              <div className="assistantLoginPrompt">
                <p>Log in to chat with Urus about listings, pricing, and availability.</p>
                <Link to="/login" className="assistantLoginBtn">
                  Log in
                </Link>
              </div>
            ) : loadingChat ? (
              <div className="assistantBubble assistant typing">…</div>
            ) : (
              <>
                {!chat?.messages?.length && (
                  <div className="assistantBubble assistant">
                    <div>
                      Hey, I&apos;m Urus! Ask me about listings and pricing, or
                      how to get something done here — I&apos;ll take you
                      straight to the right page.
                    </div>
                    <ul className="assistantTips">
                      {GREETING_TIPS.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {chat?.messages?.map((m) => (
                  <div
                    className={`assistantBubble ${m.userId === currentUser.id ? "buyer" : "assistant"}`}
                    key={m.id}
                  >
                    <div>{renderMessageText(m.text)}</div>
                    <span className="assistantBubbleTime">{format(m.createdAt)}</span>
                  </div>
                ))}
                {isSending && (
                  <div className="assistantBubble assistant typingIndicator">
                    <span className="dot" />
                    <span className="dot" />
                    <span className="dot" />
                  </div>
                )}
              </>
            )}
            {error && <div className="assistantBubble error">{error}</div>}
            <div ref={messageEndRef} />
          </div>

        </div>
      )}

      {/* The dock replaces the old floating round launcher: closed, it's a
          bar across the bottom of the screen inviting a question; open, the
          same bar becomes the input for the conversation above it. One
          element in one place, rather than a circle that turns into a
          panel with its own separate input. */}
      <div className="assistantDock">
        {open && currentUser ? (
          <form className="assistantBar" onSubmit={handleSend}>
            <SparkleIcon className="assistantBarIcon" />
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question…"
              disabled={isSending || loadingChat || !chat}
              aria-label="Your question"
            />
            <button
              type="submit"
              className="assistantSend"
              disabled={isSending || loadingChat || !chat || !draft.trim()}
              aria-label="Send"
            >
              {isSending ? <span className="assistantSendSpinner" /> : <ArrowIcon />}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="assistantBar assistantBarClosed"
            onClick={handleToggle}
            aria-expanded={open}
            aria-label={open ? "Close assistant" : "Ask Urus anything"}
          >
            <SparkleIcon className="assistantBarIcon" />
            <span className="assistantBarLabel">Ask Urus anything</span>
            <span className="assistantSend" aria-hidden="true">
              <ArrowIcon />
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

export default AssistantWidget;
