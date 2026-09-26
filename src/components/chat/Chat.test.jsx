import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { SocketContext } from "../../context/SocketContext";
import { useNotificationStore } from "../../lib/notificationStore";
import { useToastStore } from "../../lib/toastStore";
import Chat from "./Chat.jsx";

// Chat.jsx is the "message a host" core user journey plus its surrounding
// inbox management (delete/block/report). This covers opening a
// conversation (and the unread-count/seen-state side effects that come
// with it), the send-message happy path and its two failure modes (a 402
// paywall vs. a generic failure -- same "info" vs "error" toast-type
// distinction as elsewhere in this app), deleting a chat, and blocking a
// user. Report-user isn't covered yet -- flagged as a follow-up rather
// than expanding this file further in one pass.

const CURRENT_USER = { id: "user1", username: "me" };
const RECEIVER = {
  id: "user2",
  username: "Jamie",
  avatar: null,
  isVerified: false,
  isBot: false,
};

function makeChatsList(overrides = {}) {
  return [
    {
      id: "chat1",
      lastMessage: "Preview text",
      receiver: RECEIVER,
      seenBy: ["user2"], // does not include CURRENT_USER.id -> unseen
      ...overrides,
    },
  ];
}

// apiRequest is used two ways in Chat.jsx: called directly (apiRequest(url))
// for plain GETs, and via .post/.delete/.put for everything else. The
// mocked module needs to support both shapes.
vi.mock("../../lib/apiRequest", () => {
  const fn = vi.fn();
  fn.post = vi.fn();
  fn.delete = vi.fn();
  fn.put = vi.fn();
  fn.get = vi.fn();
  return { default: fn };
});

import apiRequest from "../../lib/apiRequest";

// Routes apiRequest(url) calls (the plain-GET call style) by path, so each
// test only has to describe the handful of URLs it actually cares about.
function routeGets({ blocks = [], chatById = {} } = {}) {
  apiRequest.mockImplementation((url) => {
    if (url === "/blocks") return Promise.resolve({ data: blocks });
    if (typeof url === "string" && url.startsWith("/chats/")) {
      const id = url.slice("/chats/".length);
      if (chatById[id]) return Promise.resolve({ data: chatById[id] });
    }
    return Promise.reject(new Error(`Unhandled apiRequest(${url})`));
  });
}

function renderChat({ chats = makeChatsList(), socket } = {}) {
  const fakeSocket = socket || { emit: vi.fn(), on: vi.fn(), off: vi.fn() };
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ currentUser: CURRENT_USER, updateUser: vi.fn() }}>
        <SocketContext.Provider value={{ socket: fakeSocket }}>
          <Chat chats={chats} />
        </SocketContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
  return { socket: fakeSocket };
}

async function openChat1(user) {
  await user.click(screen.getByText("Jamie"));
  await screen.findByText("Hello from Jamie");
}

describe("Chat", () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.post.mockReset();
    apiRequest.delete.mockReset();
    apiRequest.put.mockReset();
    useToastStore.setState({ message: null, type: "success" });
    useNotificationStore.setState({ number: 3 });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test("opening an unseen chat loads it, marks it seen, and decreases the unread count", async () => {
    routeGets({
      chatById: {
        chat1: {
          id: "chat1",
          seenBy: ["user2"],
          messages: [
            { id: "m1", userId: "user2", text: "Hello from Jamie", createdAt: new Date().toISOString() },
          ],
        },
      },
    });
    const user = userEvent.setup();
    renderChat();

    await openChat1(user);

    expect(useNotificationStore.getState().number).toBe(2);
  });

  test("the desktop messages panel can be collapsed and expanded", async () => {
    const user = userEvent.setup();
    renderChat();

    const toggle = screen.getByRole("button", { name: "Collapse messages" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Jamie")).toBeVisible();

    await user.click(toggle);

    expect(screen.getByRole("button", { name: "Expand messages" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByText("Jamie")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Expand messages" }));
    expect(screen.getByRole("button", { name: "Collapse messages" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  test("sending a message posts it, appends it, notifies the socket, and toasts", async () => {
    routeGets({
      chatById: {
        chat1: {
          id: "chat1",
          seenBy: [CURRENT_USER.id, "user2"],
          messages: [
            { id: "m1", userId: "user2", text: "Hello from Jamie", createdAt: new Date().toISOString() },
          ],
        },
      },
    });
    apiRequest.post.mockResolvedValueOnce({
      data: {
        id: "m2",
        chatId: "chat1",
        userId: CURRENT_USER.id,
        text: "When can I view it?",
        createdAt: new Date().toISOString(),
      },
    });
    const user = userEvent.setup();
    const { socket } = renderChat();

    await openChat1(user);
    await user.type(screen.getByRole("textbox"), "When can I view it?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(apiRequest.post).toHaveBeenCalledWith("/messages/chat1", {
      text: "When can I view it?",
    });
    expect(await screen.findByText("When can I view it?")).toBeInTheDocument();
    expect(socket.emit).toHaveBeenCalledWith(
      "sendMessage",
      expect.objectContaining({ receiverId: "user2" }),
    );
    expect(useToastStore.getState().message).toBe("Message sent!");
  });

  test("a 402 while sending shows the server's message as an info toast, not an error", async () => {
    routeGets({
      chatById: {
        chat1: {
          id: "chat1",
          seenBy: [CURRENT_USER.id, "user2"],
          messages: [],
        },
      },
    });
    apiRequest.post.mockRejectedValueOnce({
      response: { status: 402, data: { message: "You need more tokens to message a host." } },
    });
    const user = userEvent.setup();
    renderChat();

    await user.click(screen.getByText("Jamie"));
    await user.type(await screen.findByRole("textbox"), "Hi!");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(useToastStore.getState().message).toBe(
        "You need more tokens to message a host.",
      ),
    );
    expect(useToastStore.getState().type).toBe("info");
    expect(screen.queryByText("Hi!")).not.toBeInTheDocument();
  });

  test("a non-402 failure while sending shows a generic error toast", async () => {
    routeGets({
      chatById: { chat1: { id: "chat1", seenBy: [CURRENT_USER.id, "user2"], messages: [] } },
    });
    apiRequest.post.mockRejectedValueOnce(new Error("network down"));
    const user = userEvent.setup();
    renderChat();

    await user.click(screen.getByText("Jamie"));
    await user.type(await screen.findByRole("textbox"), "Hi!");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(useToastStore.getState().message).toBe(
        "Unable to send message. Please try again.",
      ),
    );
    expect(useToastStore.getState().type).toBe("error");
  });

  test("deleting a chat removes it from the inbox and closes it if it was open", async () => {
    routeGets({
      chatById: { chat1: { id: "chat1", seenBy: [CURRENT_USER.id, "user2"], messages: [] } },
    });
    apiRequest.delete.mockResolvedValueOnce({
      data: { message: "Chat deleted successfully!" },
    });
    const user = userEvent.setup();
    renderChat();

    await user.click(screen.getByText("Jamie"));
    await screen.findByRole("textbox"); // confirm the chat box actually opened first
    await user.click(screen.getByRole("button", { name: "Delete chat with Jamie" }));

    // Deleting a conversation asks first — the row button opens the
    // confirm dialog rather than deleting on the spot.
    const dialog = await screen.findByRole("dialog", { name: /Delete conversation/i });
    expect(apiRequest.delete).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(apiRequest.delete).toHaveBeenCalledWith("/chats/chat1");
    await waitFor(() => expect(screen.queryByText("Jamie")).not.toBeInTheDocument());
    expect(useToastStore.getState().message).toBe("Chat deleted successfully!");
  });

  test("cancelling the delete dialog leaves the conversation alone", async () => {
    const user = userEvent.setup();
    renderChat();

    await user.click(screen.getByRole("button", { name: "Delete chat with Jamie" }));
    const dialog = await screen.findByRole("dialog", { name: /Delete conversation/i });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(apiRequest.delete).not.toHaveBeenCalled();
    expect(screen.getByText("Jamie")).toBeInTheDocument();
  });

  test("blocking a user closes the open chat, shows the Blocked badge, and toasts", async () => {
    routeGets({
      chatById: { chat1: { id: "chat1", seenBy: [CURRENT_USER.id, "user2"], messages: [] } },
    });
    apiRequest.post.mockResolvedValueOnce({ data: {} });
    const user = userEvent.setup();
    renderChat();

    await user.click(screen.getByText("Jamie"));
    await screen.findByRole("textbox"); // confirm the chat box actually opened first
    await user.click(screen.getByRole("button", { name: "Options" }));
    await user.click(screen.getByRole("menuitem", { name: "Block User" }));

    const dialog = await screen.findByRole("dialog", { name: "Block User" });
    await user.click(within(dialog).getByRole("button", { name: "Block User" }));

    expect(apiRequest.post).toHaveBeenCalledWith("/blocks", { blockedId: "user2" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(useToastStore.getState().message).toBe("User blocked successfully!");
  });
});
