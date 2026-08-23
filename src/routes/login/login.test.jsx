import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { useToastStore } from "../../lib/toastStore";
import Login from "./login.jsx";

// Login is the first auth-adjacent flow to get coverage (previously zero):
// a wrong-credentials response has to surface inline via FormAlert rather
// than silently failing or only showing up as a toast (see FormAlert.jsx's
// own reasoning for why), and a correct submit has to both hydrate
// AuthContext and redirect home. apiRequest is mocked at the module level
// since login.jsx imports the shared axios singleton directly rather than
// taking it as a prop/dependency.

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock("../../lib/apiRequest", () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

import apiRequest from "../../lib/apiRequest";

function renderLogin(updateUser = vi.fn()) {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ currentUser: null, updateUser }}>
        <Login />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
  return { updateUser };
}

async function fillAndSubmit(user, { identifier = "breezy", password = "hunter2" } = {}) {
  await user.type(screen.getByPlaceholderText("Username or email"), identifier);
  await user.type(screen.getByPlaceholderText("Password"), password);
  await user.click(screen.getByRole("button", { name: /login|signing in/i }));
}

describe("Login", () => {
  beforeEach(() => {
    navigateMock.mockClear();
    apiRequest.post.mockReset();
    useToastStore.setState({ message: null, type: "success" });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test("wrong credentials show inline, not as a toast, and never touch AuthContext", async () => {
    apiRequest.post.mockRejectedValueOnce({
      response: { data: { message: "Incorrect username or password." } },
    });
    const user = userEvent.setup();
    const { updateUser } = renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect username or password.",
    );
    expect(updateUser).not.toHaveBeenCalled();
    expect(navigateMock).not.toHaveBeenCalled();
    // The redundant showToast(message, "error") that used to sit alongside
    // this was removed (see login.jsx's comment on that catch block) --
    // confirm nothing populated the toast store for this failure.
    expect(useToastStore.getState().message).toBeNull();
  });

  test("falls back to a generic message when the server sends none", async () => {
    apiRequest.post.mockRejectedValueOnce({ response: { data: {} } });
    const user = userEvent.setup();
    renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to sign in.");
  });

  test("editing a field after a failed attempt clears the inline error", async () => {
    apiRequest.post.mockRejectedValueOnce({
      response: { data: { message: "Incorrect username or password." } },
    });
    const user = userEvent.setup();
    renderLogin();

    await fillAndSubmit(user);
    await screen.findByRole("alert");

    await user.type(screen.getByPlaceholderText("Username or email"), "x");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("successful login hydrates AuthContext, toasts, and redirects home", async () => {
    const userData = { id: "u1", username: "breezy" };
    apiRequest.post.mockResolvedValueOnce({ data: userData });
    const user = userEvent.setup();
    const { updateUser } = renderLogin();

    await fillAndSubmit(user);

    // Sent as "identifier", not "username" -- this one field now accepts
    // either, matched against both columns server-side (see
    // auth.controller.js's login).
    expect(apiRequest.post).toHaveBeenCalledWith("/auth/login", {
      identifier: "breezy",
      password: "hunter2",
    });
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith(userData));
    expect(navigateMock).toHaveBeenCalledWith("/");
    expect(useToastStore.getState().message).toBe("Signed in successfully!");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("the same field accepts an email address, not just a username", async () => {
    apiRequest.post.mockResolvedValueOnce({ data: { id: "u1" } });
    const user = userEvent.setup();
    renderLogin();

    await fillAndSubmit(user, { identifier: "breezy@example.com" });

    expect(apiRequest.post).toHaveBeenCalledWith("/auth/login", {
      identifier: "breezy@example.com",
      password: "hunter2",
    });
  });

  test("the eye icon toggles the password field between masked and visible", async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByPlaceholderText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });
});
