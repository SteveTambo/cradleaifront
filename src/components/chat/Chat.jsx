import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./chat.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import { format } from "timeago.js";
import { SocketContext } from "../../context/SocketContext";
import { useNotificationStore } from "../../lib/notificationStore";
import { useToastStore } from "../../lib/toastStore";
import InfoTooltip from "../infoTooltip/InfoTooltip";
import VerifiedBadge from "../verifiedBadge/VerifiedBadge";
import BlockedBadge from "../blockedBadge/BlockedBadge";
import Pagination from "../pagination/Pagination";

// How many conversation threads are shown per page in the messages list —
// keeps a long inbox from turning into one giant scroll of rows.
const CHATS_PER_PAGE = 2;

// Quick-select chips for the report dialog — tapping one fills the reason
// field so most reports need zero typing; still fully editable/free-text.
const REPORT_REASONS = [
  "Spam",
  "Harassment",
  "Inappropriate messages",
  "Scam or fraud",
];
const REPORT_REASON_MAX_LENGTH = 300;

function FlagIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

function BlockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </svg>
  );
}

// Vector close icon — replaces the old raster /closeicon.png in the chat
// header only. Crisp at any size/DPI, themeable via currentColor, and
// doesn't need a network round trip. (The list-row delete button keeps its
// existing icon untouched — out of scope here.)
function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </svg>
  );
}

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

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Shared dialog behavior for the Report/Block confirm modals: moves focus
// into the dialog when it opens, traps Tab/Shift+Tab inside it while open
// (a plain click-outside-to-close handler doesn't help a keyboard or
// screen-reader user, who can otherwise Tab straight out into the page
// behind it), closes on Escape, and returns focus to whatever triggered
// the dialog once it's gone — without this, a screen-reader user's focus
// is silently left on/near a "Report User" menu item that no longer
// exists in the same place after the menu closes.
function useModalA11y(modalRef, isOpen, onClose) {
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement;
    const node = modalRef.current;
    const focusables = () =>
      node ? Array.from(node.querySelectorAll(FOCUSABLE_SELECTOR)) : [];

    (focusables()[0] || node)?.focus();

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [isOpen, modalRef, onClose]);
}

function Chat({ chats }) {
  const [chat, setChat] = useState(null);
  const [isAssistantChat, setIsAssistantChat] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const sendLockRef = useRef(false);
  const [deletingChatId, setDeletingChatId] = useState(null);
  const [deletedChatIds, setDeletedChatIds] = useState([]);
  // Users blocked this session, seeded from GET /api/blocks on mount and
  // updated optimistically the moment a block succeeds — drives the small
  // "Blocked" badge next to their name. Kept separate from deletedChatIds:
  // blocking someone no longer removes their chat from the list client-side,
  // it just marks it (the backend will stop returning that chat at all on
  // the next /chats fetch, per getChats()'s block filter).
  const [blockedUserIds, setBlockedUserIds] = useState(() => new Set());
  const [newMessageId, setNewMessageId] = useState(null);
  const { currentUser } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);
  const [seenChats, setSeenChats] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const reportModalRef = useRef(null);
  const blockModalRef = useRef(null);

  const closeReportModal = () => setShowReportModal(false);
  const closeBlockModal = () => setShowBlockModal(false);
  useModalA11y(reportModalRef, showReportModal, closeReportModal);
  useModalA11y(blockModalRef, showBlockModal, closeBlockModal);

  // Closing the open conversation plays a brief exit animation and (on
  // assistant chats) waits on a delete request, so the box needs to stay
  // mounted for a moment after the user taps close. This guards against a
  // second tap re-triggering the network call mid-close, and drives the
  // spinner/disabled state on the close button itself.
  const [isClosingChat, setIsClosingChat] = useState(false);
  const CLOSE_ANIM_MS = 200;

  useEffect(() => {
    if (!showMenu) return;
    const closeMenu = () => setShowMenu(false);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, [showMenu]);

  const handleReportUserClick = () => {
    setShowMenu(false);
    setShowReportModal(true);
  };

  const handleBlockUserClick = () => {
    setShowMenu(false);
    setShowBlockModal(true);
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) {
      showToast("Please enter a reason for the report.", "error");
      return;
    }
    setIsSubmitting(true);
    try {
      await apiRequest.post("/reports", {
        targetType: "USER",
        targetId: chat.receiver.id,
        reason: reportReason,
      });
      showToast("Report submitted successfully!");
      setShowReportModal(false);
      setReportReason("");
    } catch (err) {
      console.log(err);
      showToast(err.response?.data?.message || "Failed to submit report.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBlockSubmit = async () => {
    setIsSubmitting(true);
    try {
      await apiRequest.post("/blocks", {
        blockedId: chat.receiver.id,
      });
      showToast("User blocked successfully!");
      setBlockedUserIds((prev) => new Set(prev).add(chat.receiver.id));
      // Close the active conversation — you shouldn't stay in a live
      // thread with someone you just blocked — but leave their chat in
      // the inbox list rather than removing it, now that it carries a
      // "Blocked" badge instead of just disappearing.
      setChat(null);
      setIsAssistantChat(false);
      setShowBlockModal(false);
    } catch (err) {
      console.log(err);
      showToast(err.response?.data?.message || "Failed to block user.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const messageEndRef = useRef();
  const chatListRef = useRef(null);
  // Where an opened conversation scrolls itself into view, and where the
  // inbox scrolls back to once it's closed — matters most on the
  // mobile/tablet layout, where the open chat box renders stacked below
  // the full conversations list rather than beside it.
  const chatBoxRef = useRef(null);
  const messagesTopRef = useRef(null);

  const decrease = useNotificationStore((state) => state.decrease);
  const showToast = useToastStore((state) => state.showToast);

  // Stable-reference filtered list — `chats` itself only changes when a
  // fresh page load hands us a new array, so this only recomputes when the
  // deletion set or the source list actually changes (not on every render).
  const visibleChats = useMemo(
    () =>
      (Array.isArray(chats) ? chats : []).filter(
        (c) =>
          c &&
          c.id &&
          c.receiver &&
          c.receiver.id &&
          !deletedChatIds.includes(c.id),
      ),
    [chats, deletedChatIds],
  );

  // Merge in the real block list from the API (GET /api/blocks — confirmed
  // against block.controller.js) so a page reload still shows the badge on
  // anyone already blocked. Note this is necessarily a short-lived view:
  // getChats() on the backend filters out any chat with a blocked user
  // entirely, so a blocked contact's row disappears from `chats` on the
  // *next* load anyway — this only fills in blocks that predate the
  // current mount, it can't resurrect a row the backend already omitted.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest("/blocks");
        if (cancelled) return;
        const ids = (Array.isArray(res.data) ? res.data : [])
          .map((u) => u?.id)
          .filter(Boolean);
        if (!ids.length) return;
        setBlockedUserIds((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.add(id));
          return next;
        });
      } catch (err) {
        console.log(err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const totalChatPages = Math.max(
    1,
    Math.ceil(visibleChats.length / CHATS_PER_PAGE),
  );
  const chatStartIndex = (currentPage - 1) * CHATS_PER_PAGE;
  const pagedChats = visibleChats.slice(
    chatStartIndex,
    chatStartIndex + CHATS_PER_PAGE,
  );

  // Snap back to page 1 if the list shrinks out from under the current
  // page (e.g. deleting the last chat on page 2), keyed on count rather
  // than array identity so it doesn't fight the page the user is on.
  useEffect(() => {
    setCurrentPage(1);
  }, [visibleChats.length]);

  const handleChatPageChange = (page) => {
    setCurrentPage(page);
    chatListRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat, isSending]);

  // Bring the newly opened conversation into view. Harmless on wide
  // desktop layouts where it's already visible; on narrow/stacked layouts
  // (chat box rendered below the full inbox list) this is what actually
  // gets the user to it instead of leaving them scrolled up at the top.
  useEffect(() => {
    if (!chat) return;
    const raf = requestAnimationFrame(() => {
      chatBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(raf);
    // Intentionally keyed on chat?.id, not the chat object itself: this
    // should only re-scroll when a *different* conversation opens, not
    // on every update to the currently open one (e.g. a new message
    // arriving), which the full `chat` object would trigger on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.id]);

  // Escape closes the open conversation — keyboard-equipped devices
  // (desktop, tablets with a hardware/on-screen keyboard) get a close
  // path that doesn't require aiming at the small header button. Only
  // acts when a conversation is open and no other dialog is on top of it,
  // so it doesn't fight the report/block modals' own Escape-to-cancel.
  useEffect(() => {
    if (!chat || showReportModal || showBlockModal) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleCloseChat();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
    // handleCloseChat is deliberately omitted: it's a plain (non-memoized)
    // function redefined every render, so adding it here would tear down
    // and re-add this listener on every render instead of only when
    // chat/modal state actually changes. The listener always calls the
    // latest handleCloseChat via closure regardless.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat, showReportModal, showBlockModal, isClosingChat]);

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
    // Guard re-entry: a second tap/Escape while the close animation and
    // (for assistant chats) the delete request are still in flight would
    // otherwise fire the delete twice.
    if (isClosingChat || !chat) return;
    setIsClosingChat(true);

    const deleteAssistantChat = async () => {
      if (!isAssistantChat) return;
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
    };

    // Run the network cleanup alongside a minimum-duration timer so the
    // exit animation always gets to finish, whether the request is
    // instant or slow — same "at least N ms" pattern already used for the
    // list-row delete button below.
    await Promise.all([
      deleteAssistantChat(),
      new Promise((resolve) => setTimeout(resolve, CLOSE_ANIM_MS)),
    ]);

    setChat(null);
    setIsAssistantChat(false);
    setIsClosingChat(false);

    // Hand focus/scroll back to the inbox. On the stacked mobile/tablet
    // layout the open chat box sits below the full conversation list, so
    // without this the user is left scrolled halfway down an empty gap
    // where the box used to be.
    requestAnimationFrame(() => {
      messagesTopRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const handleOpenChat = async (id, receiver) => {
    try {
      console.log(id);
      const res = await apiRequest("/chats/" + id);
      if (
        currentUser?.id &&
        Array.isArray(res.data?.seenBy) &&
        !res.data.seenBy.includes(currentUser.id)
      ) {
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

    if (!text || sendLockRef.current) return;
    sendLockRef.current = true;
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
      sendLockRef.current = false;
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
        <div className="messagesHeader" ref={messagesTopRef}>
          <h1>Messages</h1>
          <InfoTooltip label="Tips for getting good answers from Urus">
            <strong>Getting the best out of Urus</strong>
            <ul>
              <li>Name an area, e.g. "2-bed apartments in Kilimani"</li>
              <li>Mention your budget or price range</li>
              <li>Ask about pricing, availability, or booking a viewing</li>
              <li>Stick to one question at a time for clearer answers</li>
            </ul>
          </InfoTooltip>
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
        <div className="messagesList" ref={chatListRef}>
          {pagedChats.map((c) => (
            <div
              className={[
                "message",
                deletingChatId === c.id ? "isDeleting" : "",
                seenChats[c.id] ||
                (Array.isArray(c.seenBy) &&
                  currentUser?.id &&
                  c.seenBy.includes(currentUser.id)) ||
                chat?.id === c.id
                  ? ""
                  : "isUnseen",
              ]
                .filter(Boolean)
                .join(" ")}
              key={c.id}
              onClick={() => handleOpenChat(c.id, c.receiver)}
            >
              <img src={c.receiver.avatar || "/noavatar.jpg"} alt="" />
              <span className="contactName">
                <span className="contactNameText">{c.receiver.username}</span>
                {c.receiver.isVerified && (
                  <VerifiedBadge className="inlineVerifiedBadge" />
                )}
                {blockedUserIds.has(c.receiver.id) && <BlockedBadge />}
              </span>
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
        <Pagination
          currentPage={currentPage}
          totalPages={totalChatPages}
          onPageChange={handleChatPageChange}
        />
      </div>
      {chat && (
        <div
          className={`chatBox${isClosingChat ? " isClosing" : ""}`}
          ref={chatBoxRef}
        >
          <div className="top">
            <div className="user">
              <img src={chat.receiver.avatar || "noavatar.jpg"} alt="" />
              <span className="chatBoxUsername">
                <span className="chatBoxUsernameText">
                  {chat.receiver.username}
                </span>
                {chat.receiver.isVerified && (
                  <VerifiedBadge className="inlineVerifiedBadge" />
                )}
                {blockedUserIds.has(chat.receiver.id) && <BlockedBadge />}
              </span>
            </div>
            <div className="chatHeaderControls">
              {!chat.receiver.isBot && (
                <div className="menuContainer">
                  <button
                    className="menuTrigger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenu((prev) => !prev);
                    }}
                    disabled={isClosingChat}
                    aria-label="Options"
                    aria-haspopup="menu"
                    aria-expanded={showMenu}
                  >
                    ⋮
                  </button>
                  {showMenu && (
                    <div className="menuDropdown" role="menu">
                      <button role="menuitem" onClick={handleReportUserClick}>
                        Report User
                      </button>
                      <button
                        role="menuitem"
                        onClick={handleBlockUserClick}
                        disabled={blockedUserIds.has(chat.receiver.id)}
                      >
                        {blockedUserIds.has(chat.receiver.id)
                          ? "Already Blocked"
                          : "Block User"}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                className="close"
                onClick={handleCloseChat}
                disabled={isClosingChat}
                aria-busy={isClosingChat}
                aria-label="Close chat"
              >
                {isClosingChat ? (
                  <span className="closeSpinner" />
                ) : (
                  <CloseIcon />
                )}
              </button>
            </div>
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

      {showReportModal && (
        <div
          className="reportModalOverlay"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="reportModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reportModalHeading"
            ref={reportModalRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reportModalHeader">
              <div className="reportModalTitle">
                <span className="reportModalIcon">
                  <FlagIcon />
                </span>
                <h3 id="reportModalHeading">Report User</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p>
              Pick a reason for reporting {chat?.receiver?.username}, or
              describe it in your own words.
            </p>
            <form onSubmit={handleReportSubmit}>
              <div className="reasonChips" role="group" aria-label="Common reasons">
                {REPORT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className={`reasonChip${reportReason === reason ? " reasonChip--active" : ""}`}
                    onClick={() => setReportReason(reason)}
                    disabled={isSubmitting}
                  >
                    {reason}
                  </button>
                ))}
              </div>
              <label className="reportTextareaLabel" htmlFor="reportUserReasonInput">
                Reason
                <textarea
                  id="reportUserReasonInput"
                  value={reportReason}
                  onChange={(e) =>
                    setReportReason(e.target.value.slice(0, REPORT_REASON_MAX_LENGTH))
                  }
                  placeholder="Reason for reporting..."
                  disabled={isSubmitting}
                  maxLength={REPORT_REASON_MAX_LENGTH}
                  required
                />
                <span className="reportCharCount">
                  {reportReason.length}/{REPORT_REASON_MAX_LENGTH}
                </span>
              </label>
              <div className="reportModalButtons">
                <button
                  type="button"
                  className="reportCancelBtn"
                  onClick={() => setShowReportModal(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="reportSubmitBtn"
                  disabled={isSubmitting || !reportReason.trim()}
                >
                  {isSubmitting ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBlockModal && (
        <div
          className="blockModalOverlay"
          onClick={() => setShowBlockModal(false)}
        >
          <div
            className="blockModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="blockModalHeading"
            ref={blockModalRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="blockModalHeader">
              <div className="blockModalTitle">
                <span className="blockModalIcon">
                  <BlockIcon />
                </span>
                <h3 id="blockModalHeading">Block User</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBlockModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p>
              Are you sure you want to block {chat?.receiver?.username}? You
              will no longer be able to receive messages from them, and they
              won't see your listings or messages.
            </p>
            <div className="blockModalButtons">
              <button
                type="button"
                className="blockCancelBtn"
                onClick={() => setShowBlockModal(false)}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="blockConfirmBtn"
                onClick={handleBlockSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Blocking..." : "Block User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Chat;
