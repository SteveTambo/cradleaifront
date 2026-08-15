import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useToastStore } from "../../lib/toastStore";
import Register from "./register.jsx";

// Register is the second auth-adjacent flow (previously zero coverage) and
// the more failure-prone of the two: a debounced availability check runs
// against the live backend as the person types, and the submit button's
// enabled state depends on that check having resolved *and* the terms
// checkbox *and* neither field having come back "taken". Each of those
// gates gets its own test rather than only exercising the happy path.

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock("../../lib/apiRequest", () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

import apiRequest from "../../lib/apiRequest";

function renderRegister() {
  return render(
    <MemoryRouter>
      <Register />
    </MemoryRouter>,
  );
}

// Mirrors the real /auth/check contract: { exists: boolean }, keyed off
// whichever of username/email was sent for that particular call.
function mockAvailabilityCheck({ takenUsernames = [], takenEmails = [] } = {}) {
  apiRequest.get.mockImplementation((_url, config) => {
    const { username, email } = config.params;
    if (username !== undefined) {
      return Promise.resolve({ data: { exists: takenUsernames.includes(username) } });
    }
    if (email !== undefined) {
      return Promise.resolve({ data: { exists: takenEmails.includes(email) } });
    }
    return Promise.resolve({ data: { exists: false } });
  });
}

describe("Register", () => {
  beforeEach(() => {
    navigateMock.mockClear();
    apiRequest.post.mockReset();
    apiRequest.get.mockReset();
    useToastStore.setState({ message: null, type: "success" });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test("a too-short username is rejected without a network call, then a taken one is flagged after the check resolves", async () => {
    mockAvailabilityCheck({ takenUsernames: ["breezy"] });
    const user = userEvent.setup();
    renderRegister();

    const usernameInput = screen.getByPlaceholderText("Username");
    await user.type(usernameInput, "ab");
    expect(
      screen.getByText("Username must be at least 3 characters."),
    ).toBeInTheDocument();
    expect(apiRequest.get).not.toHaveBeenCalled();

    await user.clear(usernameInput);
    await user.type(usernameInput, "breezy");
    expect(
      await screen.findByText("This username is already taken."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /register/i })).toBeDisabled();
  });

  test("an invalid email is rejected client-side without hitting the availability endpoint", async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByPlaceholderText("Email"), "not-an-email");

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(apiRequest.get).not.toHaveBeenCalled();
  });

  test("submitting without agreeing to the terms is blocked with an inline message", () => {
    mockAvailabilityCheck();
    const { container } = renderRegister();

    // The submit button is disabled while the checkbox is unchecked, which
    // already blocks a real click -- this exercises handleSubmit's own
    // "Please agree..." guard directly, so that check stays covered even
    // if the disabled-button wiring around it ever changes.
    fireEvent.submit(container.querySelector("form"));

    expect(
      screen.getByText("Please agree to the Privacy Policy and Terms of Service."),
    ).toBeInTheDocument();
    expect(apiRequest.post).not.toHaveBeenCalled();
  });

  test("a failed submit shows the server's message inline", async () => {
    mockAvailabilityCheck();
    apiRequest.post.mockRejectedValueOnce({
      response: { data: { message: "Failed to create user!" } },
    });
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByPlaceholderText("Username"), "newperson");
    await screen.findByText("✓ Username available");
    await user.type(screen.getByPlaceholderText("Email"), "new@example.com");
    await screen.findByText("✓ Email available");
    await user.type(screen.getByPlaceholderText("Password"), "hunter22");
    await user.click(screen.getByRole("checkbox"));

    await user.click(screen.getByRole("button", { name: /register/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to create user!",
    );
    expect(navigateMock).not.toHaveBeenCalled();
  });

  test("a clean submit registers the account, toasts, and redirects to login", async () => {
    mockAvailabilityCheck();
    apiRequest.post.mockResolvedValueOnce({ data: { id: "u2" } });
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByPlaceholderText("Username"), "newperson");
    await screen.findByText("✓ Username available");
    await user.type(screen.getByPlaceholderText("Email"), "new@example.com");
    await screen.findByText("✓ Email available");
    await user.type(screen.getByPlaceholderText("Password"), "hunter22");
    await user.click(screen.getByRole("checkbox"));

    await user.click(screen.getByRole("button", { name: /register/i }));

    await waitFor(() =>
      expect(apiRequest.post).toHaveBeenCalledWith("/auth/register", {
        username: "newperson",
        email: "new@example.com",
        password: "hunter22",
      }),
    );
    expect(navigateMock).toHaveBeenCalledWith("/login");
    expect(useToastStore.getState().message).toBe("Account created! Please sign in.");
  });
});
