import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useToastStore } from "../../lib/toastStore";
import ResetPassword from "./ResetPassword.jsx";

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock("../../lib/apiRequest", () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

import apiRequest from "../../lib/apiRequest";

function renderResetPassword(initialEntry = "/reset-password?token=real-token") {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ResetPassword />
    </MemoryRouter>,
  );
}

async function fillAndSubmit(user, { password = "newpassword1", confirm = password } = {}) {
  await user.type(screen.getByPlaceholderText("New password"), password);
  await user.type(screen.getByPlaceholderText("Confirm new password"), confirm);
  await user.click(screen.getByRole("button", { name: /reset password|resetting/i }));
}

describe("ResetPassword", () => {
  beforeEach(() => {
    navigateMock.mockClear();
    apiRequest.post.mockReset();
    useToastStore.setState({ message: null, type: "success" });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test("missing ?token in the URL blocks submission with an inline warning up front", async () => {
    renderResetPassword("/reset-password");

    expect(
      screen.getByText(/this link is missing its reset token/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reset password/i })).toBeDisabled();
  });

  test("mismatched passwords are caught client-side before any request is sent", async () => {
    const user = userEvent.setup();
    renderResetPassword();

    await fillAndSubmit(user, { password: "newpassword1", confirm: "different1" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords don't match.");
    expect(apiRequest.post).not.toHaveBeenCalled();
  });

  test("an expired/invalid token shows the server's message inline", async () => {
    apiRequest.post.mockRejectedValueOnce({
      response: {
        data: { message: "This reset link is invalid or has expired. Please request a new one." },
      },
    });
    const user = userEvent.setup();
    renderResetPassword();

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This reset link is invalid or has expired. Please request a new one.",
    );
    expect(navigateMock).not.toHaveBeenCalled();
  });

  test("success sends the token and new password, toasts, and redirects to login", async () => {
    apiRequest.post.mockResolvedValueOnce({
      data: { message: "Password reset successfully. You can now sign in." },
    });
    const user = userEvent.setup();
    renderResetPassword();

    await fillAndSubmit(user, { password: "newpassword1" });

    expect(apiRequest.post).toHaveBeenCalledWith("/auth/reset-password", {
      token: "real-token",
      password: "newpassword1",
    });
    expect(navigateMock).toHaveBeenCalledWith("/login");
    expect(useToastStore.getState().message).toBe(
      "Password reset successfully! Please sign in.",
    );
  });

  test("the eye icon toggles both password fields between masked and visible together", async () => {
    const user = userEvent.setup();
    renderResetPassword();

    const passwordInput = screen.getByPlaceholderText("New password");
    const confirmInput = screen.getByPlaceholderText("Confirm new password");
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(confirmInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(confirmInput).toHaveAttribute("type", "text");
  });
});
