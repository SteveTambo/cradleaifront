import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import Navbar from "./Navbar.jsx";

// Navbar owns the actual connect/disconnect/reconnect-on-mount UI flow
// (walletProviders.test.js covers the lower-level provider-registry
// helpers it's built on). Solana RPC calls are mocked so no real network
// request is ever made for a token balance lookup.

const { getParsedTokenAccountsByOwner } = vi.hoisted(() => ({
  getParsedTokenAccountsByOwner: vi.fn(),
}));

vi.mock("@solana/web3.js", () => {
  class PublicKey {
    constructor(value) {
      this.value = value;
    }
    toString() {
      return this.value;
    }
  }
  return {
    PublicKey,
    Connection: vi.fn(function Connection() {
      return { getParsedTokenAccountsByOwner };
    }),
  };
});

function tokenAccountsResult(uiAmount) {
  return {
    value:
      uiAmount === null
        ? []
        : [
            {
              account: {
                data: { parsed: { info: { tokenAmount: { uiAmount } } } },
              },
            },
          ],
  };
}

function renderNavbar() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={{ currentUser: null, updateUser: vi.fn() }}>
        <Navbar />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

function walletButton() {
  // The desktop wallet button, not the (hidden-unless-PWA) menu duplicate.
  return screen.getAllByRole("button", { name: /connect wallet|USDC/i })[0];
}

beforeEach(() => {
  localStorage.clear();
  delete window.phantom;
  delete window.solflare;
  delete window.solana;
  getParsedTokenAccountsByOwner.mockReset();
  getParsedTokenAccountsByOwner.mockResolvedValue(tokenAccountsResult(null));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Navbar wallet flow", () => {
  test("shows 'Connect Wallet' and never queries a balance when nothing was previously connected", async () => {
    renderNavbar();

    expect(walletButton()).toHaveTextContent("Connect Wallet");
    // Give any stray effect a tick to fire, then confirm none did.
    await new Promise((r) => setTimeout(r, 0));
    expect(getParsedTokenAccountsByOwner).not.toHaveBeenCalled();
  });

  test("reconnect-on-mount: restores the saved address and balance from localStorage WITHOUT prompting the wallet", async () => {
    // This is the behavior the in-code comment calls out explicitly: the
    // navbar must never call provider.connect() itself, since that's what
    // pops the wallet's approval UI. It should only ever read the balance
    // for a previously-saved address.
    localStorage.setItem("walletAddress", "SavedAddress111");
    getParsedTokenAccountsByOwner.mockResolvedValue(tokenAccountsResult(42.5));
    const phantomConnect = vi.fn();
    window.phantom = { solana: { isPhantom: true, connect: phantomConnect } };

    renderNavbar();

    await waitFor(() =>
      expect(walletButton()).toHaveTextContent("42.50 USDC"),
    );
    expect(phantomConnect).not.toHaveBeenCalled();
  });

  test("reconnect-on-mount surfaces 0 balance (not a stuck loading state) when the wallet holds no USDC", async () => {
    localStorage.setItem("walletAddress", "SavedAddress111");
    getParsedTokenAccountsByOwner.mockResolvedValue(tokenAccountsResult(null));

    renderNavbar();

    await waitFor(() =>
      expect(walletButton()).toHaveTextContent("0.00 USDC"),
    );
  });

  test("connect flow: picking an installed wallet from the modal stores the address and shows the balance", async () => {
    const user = userEvent.setup();
    window.phantom = {
      solana: {
        isPhantom: true,
        connect: vi.fn(async () => ({
          publicKey: { toString: () => "NewAddress222" },
        })),
      },
    };
    getParsedTokenAccountsByOwner.mockResolvedValue(tokenAccountsResult(7));

    renderNavbar();
    await user.click(walletButton());

    const modal = await screen.findByText("Connect a wallet");
    const modalContainer = modal.closest(".walletModal");
    await user.click(within(modalContainer).getByText("Phantom"));

    await waitFor(() => expect(walletButton()).toHaveTextContent("7.00 USDC"));
    expect(localStorage.getItem("walletAddress")).toBe("NewAddress222");
    expect(localStorage.getItem("walletProviderId")).toBe("phantom");
    // Modal closes on a successful connect.
    expect(screen.queryByText("Connect a wallet")).not.toBeInTheDocument();
  });

  test("connect flow: picking a wallet that isn't installed opens its download page instead of connecting", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => {});
    // Neither window.phantom nor window.solflare set -- nothing installed.

    renderNavbar();
    await user.click(walletButton());

    const modal = await screen.findByText("Connect a wallet");
    const modalContainer = modal.closest(".walletModal");
    await user.click(within(modalContainer).getByText("Phantom"));

    expect(openSpy).toHaveBeenCalledWith(
      "https://phantom.app/",
      "_blank",
      "noopener,noreferrer",
    );
    // Never connected -- button still reads "Connect Wallet".
    expect(walletButton()).toHaveTextContent("Connect Wallet");
    expect(localStorage.getItem("walletAddress")).toBeNull();
  });

  test("connect flow on a mobile browser: a wallet that isn't injected is reopened inside its own browser, not sent to a download page", async () => {
    // No mobile browser injects a wallet -- not iOS Safari, not an installed
    // PWA. The page has to be reopened in the wallet's in-app browser, where
    // it does inject; see walletProviders.js.
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
    });
    try {
      const user = userEvent.setup();
      const openSpy = vi.spyOn(window, "open").mockImplementation(() => {});

      renderNavbar();
      await user.click(walletButton());

      const modal = await screen.findByText("Connect a wallet");
      const modalContainer = modal.closest(".walletModal");
      expect(within(modalContainer).getByText("Open in Phantom")).toBeInTheDocument();
      expect(within(modalContainer).getByText("Open in Solflare")).toBeInTheDocument();

      await user.click(within(modalContainer).getByText("Phantom"));

      expect(openSpy).toHaveBeenCalledWith(
        `https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`,
        "_blank",
        "noopener,noreferrer",
      );
      expect(walletButton()).toHaveTextContent("Connect Wallet");
    } finally {
      // Restore jsdom's own user agent so later tests aren't "mobile".
      delete navigator.userAgent;
    }
  });

  test("the mobile side nav has Connect Wallet in an ordinary mobile browser, not only the installed PWA", async () => {
    // Regression: the side-nav button was gated on isPWA, so a phone in a
    // plain browser tab had no way to open the wallet picker from the menu.
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
    });
    try {
      const user = userEvent.setup();
      const { container } = renderNavbar();

      await user.click(screen.getByRole("button", { name: "Open menu" }));

      const menuWallet = container.querySelector(".menu .menuWalletBtn");
      expect(menuWallet).not.toBeNull();
      expect(menuWallet).toHaveTextContent("Connect Wallet");

      await user.click(menuWallet);

      expect(await screen.findByText("Connect a wallet")).toBeInTheDocument();
      // The side nav closes so the picker isn't opened underneath it.
      expect(container.querySelector(".menu")).not.toHaveClass("active");
    } finally {
      delete navigator.userAgent;
    }
  });

  test("disconnect flow: clicking the wallet button while connected disconnects the provider and resets to 'Connect Wallet'", async () => {
    const user = userEvent.setup();
    localStorage.setItem("walletAddress", "SavedAddress111");
    localStorage.setItem("walletProviderId", "phantom");
    getParsedTokenAccountsByOwner.mockResolvedValue(tokenAccountsResult(7));
    const disconnect = vi.fn(async () => {});
    window.phantom = { solana: { isPhantom: true, disconnect } };

    renderNavbar();
    await waitFor(() => expect(walletButton()).toHaveTextContent("7.00 USDC"));

    await user.click(walletButton());

    await waitFor(() =>
      expect(walletButton()).toHaveTextContent("Connect Wallet"),
    );
    expect(disconnect).toHaveBeenCalledOnce();
    expect(localStorage.getItem("walletAddress")).toBeNull();
    expect(localStorage.getItem("walletProviderId")).toBeNull();
  });

  test("disconnect flow still clears local wallet state even if the provider's disconnect() call throws", async () => {
    // A wallet extension erroring on disconnect shouldn't leave the app
    // stuck believing it's still connected.
    const user = userEvent.setup();
    localStorage.setItem("walletAddress", "SavedAddress111");
    localStorage.setItem("walletProviderId", "phantom");
    getParsedTokenAccountsByOwner.mockResolvedValue(tokenAccountsResult(7));
    window.phantom = {
      solana: {
        isPhantom: true,
        disconnect: vi.fn(async () => {
          throw new Error("extension closed unexpectedly");
        }),
      },
    };

    renderNavbar();
    await waitFor(() => expect(walletButton()).toHaveTextContent("7.00 USDC"));

    await user.click(walletButton());

    await waitFor(() =>
      expect(walletButton()).toHaveTextContent("Connect Wallet"),
    );
    expect(localStorage.getItem("walletAddress")).toBeNull();
  });
});
