import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ForgotPassword from "./ForgotPassword.jsx";

vi.mock("../../lib/apiRequest", () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

import apiRequest from "../../lib/apiRequest";

function renderForgotPassword() {
  render(
    <MemoryRouter>
      <ForgotPassword />
    </MemoryRouter>,
  );
}

describe("ForgotPassword", () => {
  beforeEach(() => {
    apiRequest.post.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test("submitting shows the generic success message regardless of what the account lookup did", async () => {
    // The backend always returns this same message whether or not the
    // account exists (see cradleaiback's forgotPassword) -- this test just
    // confirms the frontend actually surfaces it rather than, say, only
    // showing something on a specific response shape.
    apiRequest.post.mockResolvedValueOnce({
      data: { message: "If an account exists for that email, a reset link is on its way." },
    });
    const user = userEvent.setup();
    renderForgotPassword();

    await user.type(screen.getByPlaceholderText("Email"), "someone@example.com");
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    expect(
      await screen.findByText(/if an account exists for that email/i),
    ).toBeInTheDocument();
    expect(apiRequest.post).toHaveBeenCalledWith("/auth/forgot-password", {
      email: "someone@example.com",
    });
    // The form itself is gone once submitted -- only the confirmation and
    // a way back to login remain.
    expect(screen.queryByPlaceholderText("Email")).not.toBeInTheDocument();
  });

  test("a network/server failure shows an inline error, not the success state", async () => {
    apiRequest.post.mockRejectedValueOnce({
      response: { data: { message: "Too many reset requests. Please try again later." } },
    });
    const user = userEvent.setup();
    renderForgotPassword();

    await user.type(screen.getByPlaceholderText("Email"), "someone@example.com");
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many reset requests. Please try again later.",
    );
    // Still on the form, not the "check your inbox" confirmation.
    expect(screen.getByPlaceholderText("Email")).toBeInTheDocument();
  });
});
