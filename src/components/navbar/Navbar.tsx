import { useContext, useEffect, useState } from "react";
import "./navbar.scss";
import { Link } from "react-router-dom";
import { Connection, PublicKey } from "@solana/web3.js";
import { AuthContext } from "../../context/AuthContext";
import { useNotificationStore } from "../../lib/notificationStore";
import { useToastStore } from "../../lib/toastStore";
import { usePlatform } from "../../lib/usePlatform";
import {
  listWalletProviders,
  setStoredWalletId,
  getStoredWalletId,
  clearStoredWallet,
  WALLET_PROVIDERS,
} from "../../walletProviders";

// Balance lookups only ever need the PUBLIC key, which is plain, unsigned
// on-chain data — reading it never requires the wallet app/extension to
// approve anything. Keeping this separate from provider.connect() is what
// lets the navbar show "reconnected" state on every page without ever
// prompting the user.
async function fetchUSDCBalanceForAddress(address) {
  const connection = new Connection(import.meta.env.VITE_SOLANA_RPC);
  const accounts = await connection.getParsedTokenAccountsByOwner(
    new PublicKey(address),
    { mint: new PublicKey(import.meta.env.VITE_USDC_MINT_ADDRESS) },
  );

  if (accounts.value.length > 0) {
    return accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
  }
  return 0;
}

function WalletIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4z" />
    </svg>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const { isMobile, isMobileWeb } = usePlatform();
  const { currentUser } = useContext(AuthContext);
  const fetch = useNotificationStore((state) => state.fetch);
  const number = useNotificationStore((state) => state.number);
  const showToast = useToastStore((state) => state.showToast);

  if (currentUser) fetch();

  // Opens the wallet-selection modal instead of connecting straight to
  // Phantom. If the user is already connected, clicking disconnects.
  const handleWalletButtonClick = () => {
    if (walletAddress) {
      disconnectWallet();
    } else {
      setWalletModalOpen(true);
    }
  };

  const connectWallet = async (walletId) => {
    const walletConfig = WALLET_PROVIDERS[walletId];
    const provider = walletConfig?.getProvider();

    if (!provider) {
      // Mobile browser (iOS Safari, an installed PWA, Android Chrome): the
      // wallet can't inject here at all, so an install page is the wrong
      // answer. Reopen this page inside the wallet's own browser, where it
      // does inject -- see phantomBrowseUrl() in walletProviders.js.
      const openInAppUrl = walletConfig?.openInAppUrl?.();
      window.open(openInAppUrl || walletConfig.downloadUrl, "_blank", "noopener,noreferrer");
      return;
    }

    try {
      const response = await provider.connect();
      // Some providers (notably Solflare) don't reliably return
      // { publicKey } from the resolved connect() value — they set
      // provider.publicKey as a side-effect instead. Fall back to that.
      const publicKey = response?.publicKey ?? provider.publicKey;

      if (!publicKey) {
        throw new Error(`${walletId} connected but returned no publicKey`);
      }

      const address = publicKey.toString();

      setWalletAddress(address);
      setStoredWalletId(walletId);
      localStorage.setItem("walletAddress", address);

      getUSDCBalance(publicKey);
      setWalletModalOpen(false);
    } catch (error) {
      console.log(error);
      // Previously this failed completely silently: walletAddress never
      // got persisted, the modal just sat there (or the user closed it)
      // with no indication anything went wrong, and every later "Buy
      // Tokens" tap kept showing "Connect a wallet first" with no way to
      // tell that was the *same* unresolved failure rather than a fresh
      // prompt. A cancelled/rejected approval (user dismissed the wallet
      // screen) is a normal, expected outcome and shouldn't sound like an
      // error; anything else surfaces the wallet's own message so it's not
      // a dead end.
      const message = String(error?.message ?? "");
      const wasCancelled = /declin|cancel|reject/i.test(message);
      showToast(
        wasCancelled
          ? "Wallet connection was cancelled."
          : message || "Could not connect your wallet. Please try again.",
        wasCancelled ? "info" : "error",
      );
    }
  };

  const disconnectWallet = async () => {
    const walletId = getStoredWalletId();
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;

    try {
      if (provider?.disconnect) await provider.disconnect();
    } catch (error) {
      console.log(error);
    }

    clearStoredWallet();
    setWalletAddress(null);
    setUsdcBalance(null);
  };

  const getUSDCBalance = async (publicKey) => {
    try {
      const balance = await fetchUSDCBalanceForAddress(publicKey.toString());
      setUsdcBalance(balance);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const closeMenu = () => setOpen(false);

  // Restore the wallet display from whatever was saved last time — never by
  // calling provider.connect() here. Connecting is what shows the wallet's
  // approval UI (for the native Mobile Wallet Adapter on Android, EVERY
  // connect() call does this, there's no silent mode), and the navbar
  // remounts on its own every time a route swaps between the public Layout
  // and the authed RequireAuth layout. Calling connect() from here was what
  // made Phantom pop up on nearly every navigation. A wallet should only be
  // asked to approve something when the user taps "Connect Wallet" or when
  // they actually buy tokens — never just to redraw the navbar.
  useEffect(() => {
    const savedAddress = localStorage.getItem("walletAddress");
    if (!savedAddress) return;

    setWalletAddress(savedAddress);
    fetchUSDCBalanceForAddress(savedAddress)
      .then(setUsdcBalance)
      .catch((error) => console.log(error));
  }, []);

  const formatBalance = (balance) => {
    if (balance === null || balance === undefined) return "...";

    const num = Number(balance);

    if (num >= 1_000_000_000) {
      return `${(num / 1_000_000_000).toFixed(1)}B`;
    }

    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1)}M`;
    }

    if (num >= 1_000) {
      return `${(num / 1_000).toFixed(1)}K`;
    }

    return num.toFixed(2);
  };

  return (
    <nav>
      {/*Left Side*/}
      <div className="left">
        <Link to="/" className="logo">
          <img src="/standalone.png" alt="" />
          <span>Cradle</span>
          <span className="betaBadge">beta</span>
        </Link>

        {/*navtabs*/}
        <Link to="/"> Home</Link>
        <Link to="/what-is-cradle"> What is Cradle</Link>
        <Link to="/list"> Listings</Link>
        <Link to="/contactus"> Contact Us</Link>
        <Link to="/privacy-policy" className="legalNavLink">
          Privacy
        </Link>
        <Link to="/terms" className="legalNavLink">
          Terms
        </Link>
      </div>

      {/*Right Side*/}
      <div className="right">
        {(!isMobile || isMobileWeb) && (
          <button className="walletBtn" onClick={handleWalletButtonClick}>
            {walletAddress
              ? `${formatBalance(usdcBalance)} USDC`
              : "Connect Wallet"}
          </button>
        )}

        {currentUser ? (
          <Link to="/profile" className="profile">
            {number > 0 && <div className="notification">{number}</div>}
            <span>Profile</span>
          </Link>
        ) : (
          <>
            <Link to="/login">Sign in</Link>
            <Link to="/register" className="register">
              Sign up
            </Link>
          </>
        )}

        <button
          type="button"
          className={`menuIcon ${open ? "open" : ""}`}
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {open && (
        <div className="menuBackdrop" onClick={closeMenu} aria-hidden="true" />
      )}

      <div className={`menu ${open ? "active" : ""}`}>
        {/* Every mobile device, not just the installed PWA. Gated on isPWA
            alone, a phone in an ordinary browser tab -- the common case --
            had no Connect Wallet in the side nav at all, and so no way to
            reach the wallet picker ("Open in Phantom" etc.). The menu itself
            only displays on small screens, so this never shows on desktop. */}
        {isMobile && (
          <button
            className="walletBtn menuWalletBtn"
            onClick={() => {
              // Close the side nav first, or the wallet picker opens
              // underneath it.
              closeMenu();
              handleWalletButtonClick();
            }}
          >
            {walletAddress
              ? `${formatBalance(usdcBalance)} USDC`
              : "Connect Wallet"}
          </button>
        )}
        {currentUser ? (
          <>
            <Link to="/" onClick={closeMenu}>
              Home
            </Link>
            <Link to="/profile" onClick={closeMenu}>
              Profile
            </Link>
            <Link to="/what-is-cradle" onClick={closeMenu}>
              What is Cradle
            </Link>
            <Link to="/list" onClick={closeMenu}>
              Listings
            </Link>
            <Link to="/contactus" onClick={closeMenu}>
              Contact Us
            </Link>
            <Link to="/privacy-policy" onClick={closeMenu}>
              Privacy Policy
            </Link>
            <Link to="/terms" onClick={closeMenu}>
              Terms of Service
            </Link>
          </>
        ) : (
          <>
            <Link to="/" onClick={closeMenu}>
              Home
            </Link>
            <Link to="/what-is-cradle" onClick={closeMenu}>
              What is Cradle
            </Link>
            <Link to="/list" onClick={closeMenu}>
              Listings
            </Link>
            <Link to="/contactus" onClick={closeMenu}>
              Contact Us
            </Link>
            <Link to="/privacy-policy" onClick={closeMenu}>
              Privacy Policy
            </Link>
            <Link to="/terms" onClick={closeMenu}>
              Terms of Service
            </Link>
            <Link to="/login" onClick={closeMenu}>
              Sign In
            </Link>
            <Link to="/register" className="menuRegister" onClick={closeMenu}>
              Sign Up
            </Link>
          </>
        )}
      </div>

      {walletModalOpen && (
        <div
          className="walletModalOverlay"
          onClick={() => setWalletModalOpen(false)}
        >
          <div className="walletModal" onClick={(e) => e.stopPropagation()}>
            <div className="walletModalHeader">
              <div className="walletModalTitle">
                <span className="walletModalIcon">
                  <WalletIcon />
                </span>
                <h3>Connect a wallet</h3>
              </div>
              <button
                className="walletModalClose"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p>Choose a Solana wallet to connect to Cradle.</p>
            <div className="walletModalList">
              {listWalletProviders().map((w) => (
                <button
                  key={w.id}
                  className="walletModalOption"
                  onClick={() => connectWallet(w.id)}
                >
                  <img src={w.icon} alt={w.name} className="walletIcon" />
                  <span className="walletName">{w.name}</span>
                  <span
                    className={`walletStatus ${w.installed ? "installed" : ""}`}
                  >
                    {w.installed ? "Detected" : w.canOpenInApp ? `Open in ${w.name}` : "Install"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

export default Navbar;
