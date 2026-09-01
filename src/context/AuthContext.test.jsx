import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useContext } from "react";
import { AuthContext, AuthContextProvider } from "./AuthContext.jsx";
import { IDLE_TIMEOUT_MS } from "../lib/sessionTimeout";

// Covers the 30-minute idle cutoff: a session left untouched has to end
// (locally *and* server-side, since the auth cookie is httpOnly and outlives
// anything this file can clear on its own), a session that was already stale
// when the app reopened must never render as signed in, and ordinary use has
// to keep the session alive indefinitely.

vi.mock("../lib/apiRequest", () => ({
  default: { post: vi.fn(() => Promise.resolve({ data: {} })) },
}));

import apiRequest from "../lib/apiRequest";

const USER = { id: "user1", username: "me" };

function Probe() {
  const { currentUser, updateUser } = useContext(AuthContext);
  return (
    <div>
      <span data-testid="user">{currentUser ? currentUser.username : "none"}</span>
      <button onClick={() => updateUser(USER)}>sign in</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <AuthContextProvider>
      <Probe />
    </AuthContextProvider>,
  );
}

const user = () => screen.getByTestId("user").textContent;

// The provider's own effects (and the interval it starts) all run outside
// React's event handlers, so anything that advances time needs act().
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("idle session timeout", () => {
  test("signs the user out after 30 minutes without activity", () => {
    localStorage.setItem("user", JSON.stringify(USER));
    localStorage.setItem("lastActivity", String(Date.now()));

    renderProvider();
    expect(user()).toBe("me");

    advance(IDLE_TIMEOUT_MS - 60 * 1000);
    expect(user()).toBe("me");

    advance(60 * 1000 + 1000);
    expect(user()).toBe("none");
    expect(apiRequest.post).toHaveBeenCalledWith("/auth/logout");
    expect(localStorage.getItem("lastActivity")).toBeNull();
  });

  test("activity keeps the session alive past the cutoff", () => {
    localStorage.setItem("user", JSON.stringify(USER));
    localStorage.setItem("lastActivity", String(Date.now()));

    renderProvider();

    // Half an hour of use, touching the app every five minutes.
    for (let i = 0; i < 12; i += 1) {
      advance(5 * 60 * 1000);
      act(() => {
        window.dispatchEvent(new Event("keydown"));
      });
    }

    expect(user()).toBe("me");
    expect(apiRequest.post).not.toHaveBeenCalledWith("/auth/logout");
    // Scrolling and typing are invisible to the server, so the session it
    // holds has to be kept alive explicitly.
    expect(apiRequest.post).toHaveBeenCalledWith("/auth/refresh");
  });

  test("signs out when the server says the session is already gone", async () => {
    localStorage.setItem("user", JSON.stringify(USER));
    localStorage.setItem("lastActivity", String(Date.now()));
    apiRequest.post.mockRejectedValueOnce({ response: { status: 403 } });

    renderProvider();

    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1000);
      window.dispatchEvent(new Event("keydown"));
    });

    expect(apiRequest.post).toHaveBeenCalledWith("/auth/refresh");
    expect(user()).toBe("none");
  });

  test("starts signed out when the stored session was already idle", () => {
    localStorage.setItem("user", JSON.stringify(USER));
    localStorage.setItem(
      "lastActivity",
      String(Date.now() - IDLE_TIMEOUT_MS - 1000),
    );

    renderProvider();

    expect(user()).toBe("none");
    expect(apiRequest.post).toHaveBeenCalledWith("/auth/logout");
  });

  test("the first interaction after a long idle gap doesn't revive the session", () => {
    localStorage.setItem("user", JSON.stringify(USER));
    localStorage.setItem("lastActivity", String(Date.now()));

    renderProvider();

    // Timers are throttled to a standstill in a backgrounded tab, so the
    // interval can't be relied on to have fired -- the activity handler
    // itself has to notice the deadline is blown.
    act(() => {
      vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS + 1000);
      window.dispatchEvent(new Event("keydown"));
    });

    expect(user()).toBe("none");
    expect(apiRequest.post).toHaveBeenCalledWith("/auth/logout");
  });

  test("signing in starts the idle clock", async () => {
    renderProvider();
    expect(localStorage.getItem("lastActivity")).toBeNull();

    await act(async () => {
      screen.getByText("sign in").click();
    });

    expect(user()).toBe("me");
    const recorded = Number(localStorage.getItem("lastActivity"));
    // shouldAdvanceTime keeps the clock ticking between the write and this
    // read, so assert freshness rather than an exact millisecond.
    expect(Date.now() - recorded).toBeLessThan(1000);
  });
});
