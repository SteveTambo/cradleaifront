import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import ProfilePage from "./profilePage.jsx";

// The Buy Tokens flow's own network/wallet sequence is unit tested in
// hbxPurchase.test.js. What's untested is the layer above it: profilePage.jsx's
// catch block, which is the only place that turns whatever buyHbxTokens
// rejects with into what the buyer actually sees in buyModalAlert. This file
// mocks buyHbxTokens itself and asserts on that translation -- in particular
// for INSUFFICIENT_SOL, the buyer-paid flow's own failure mode (see
// buildPaymentTransaction in ivanaserver's lib/webthreeCore.js), which
// reaches this catch block as an axios error shaped
// { response: { data: { error: { message, code } } } } and has no
// dedicated branch -- it relies on the generic `else` falling back to the
// backend's own message text.
//
// List/Chat are mocked out (irrelevant to this flow, and pull in their own
// unrelated data-fetching) and useLoaderData is stubbed with already-settled
// promises so the Suspense/Await machinery around them resolves immediately.

const { loaderData } = vi.hoisted(() => ({
  loaderData: {
    postResponse: Promise.resolve({ data: { userPosts: [], savedPosts: [] } }),
    chatResponse: Promise.resolve({ data: [] }),
  },
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useLoaderData: () => loaderData };
});

vi.mock("../../lib/apiRequest", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("../../lib/hbxPurchase", () => ({
  buyHbxTokens: vi.fn(),
  HBX_PURCHASE_STATUS: { SUCCESS: "success", WALLET_ERROR: "wallet_error" },
}));

vi.mock("../../components/list/List", () => ({ default: () => null }));
vi.mock("../../components/chat/Chat", () => ({ default: () => null }));

import apiRequest from "../../lib/apiRequest";
import { buyHbxTokens } from "../../lib/hbxPurchase";

const WALLET_ADDRESS = "BuyerWalletAddress111";

function renderProfilePage() {
  const updateUser = vi.fn();
  render(
    <MemoryRouter>
      <AuthContext.Provider
        value={{
          currentUser: { id: "u1", username: "breezy", rewardPoints: 50 },
          updateUser,
        }}
      >
        <ProfilePage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
  return { updateUser };
}

async function openBuyModalAndSubmit(user) {
  await user.click(screen.getByRole("button", { name: "Buy Tokens" }));

  // Two buttons now match { name: "Buy Tokens" } -- the one that just opened
  // the modal, and the modal's own submit button -- so the submit button has
  // to be found scoped to the modal rather than by role/name alone.
  const modal = await screen.findByText("Buy Tokens", { selector: "h3" }).then(
    (heading) => heading.closest(".buyModal"),
  );
  const submitButton = within(modal).getByRole("button", { name: "Buy Tokens" });
  await user.click(submitButton);
  return modal;
}

describe("ProfilePage Buy Tokens error handling", () => {
  beforeEach(() => {
    localStorage.setItem("walletProviderId", "phantom");
    localStorage.setItem("walletAddress", WALLET_ADDRESS);
    apiRequest.get.mockImplementation((url) => {
      if (url === "/hbx/rate") {
        return Promise.resolve({ data: { rewardsPerUsdc: 10 } });
      }
      return Promise.reject(new Error(`not mocked: GET ${url}`));
    });
  });

  afterEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  test("surfaces ivanaserver's INSUFFICIENT_SOL message verbatim, re-enables the form, and never credits tokens", async () => {
    const insufficientSolMessage =
      "This wallet needs a small amount of SOL to cover the Solana network fee (about 0.000010 SOL). It currently holds 0.000000 SOL.";
    const error = new Error("Request failed with status code 400");
    error.response = {
      status: 400,
      data: { error: { message: insufficientSolMessage, code: "INSUFFICIENT_SOL" } },
    };
    buyHbxTokens.mockRejectedValueOnce(error);

    const user = userEvent.setup();
    const { updateUser } = renderProfilePage();

    const modal = await openBuyModalAndSubmit(user);

    // The exact backend message reaches the buyer -- this is the buyer-paid
    // flow's one new failure mode, and it has no dedicated branch in the
    // catch block (unlike the "no token account"/"insufficient balance"
    // cases): it relies entirely on the generic `else` echoing through
    // err.response.data.error.message.
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(insufficientSolMessage);
    expect(alert).toHaveClass("buyModalAlert--error");

    // buyHbxTokens was called with this session's wallet, not a stale one.
    expect(buyHbxTokens).toHaveBeenCalledWith(
      expect.objectContaining({
        walletAddress: WALLET_ADDRESS,
        walletId: "phantom",
        paymentMethod: "USDC",
      }),
    );

    // Nothing was credited, and the modal stays open so the buyer can add
    // SOL and retry rather than being bounced back to the profile page.
    expect(updateUser).not.toHaveBeenCalled();
    expect(modal).toBeInTheDocument();

    // The submit button is re-enabled with its normal label -- not stuck
    // showing "Processing...".
    const submitButton = within(modal).getByRole("button", { name: "Buy Tokens" });
    expect(submitButton).not.toBeDisabled();
  });

  test("falls back to a generic message when the failure carries no backend message at all", async () => {
    // The rawMessage chain falls all the way through to err.message before
    // the generic fallback, so this has to leave that empty too (unlike a
    // real axios error, which always sets one) to actually reach it.
    const error = new Error();
    error.response = { status: 500, data: {} };
    buyHbxTokens.mockRejectedValueOnce(error);

    const user = userEvent.setup();
    renderProfilePage();

    const modal = await openBuyModalAndSubmit(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Unable to complete token purchase. Please try again.");
    expect(modal).toBeInTheDocument();
  });
});
