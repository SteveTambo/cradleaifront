import { useContext, useEffect, useState } from "react";
import "./navbar.scss";
import { Link } from "react-router-dom";
import { Connection, PublicKey } from "@solana/web3.js";
import { AuthContext } from "../../context/AuthContext";
import { useNotificationStore } from "../../lib/notificationStore";
import {
  listWalletProviders,
  setStoredWalletId,
  getStoredWalletId,
  clearStoredWallet,
  WALLET_PROVIDERS,
} from "../../walletProviders";
import { isMwaAvailable } from "../../lib/mwaBridge";

function Navbar() {
  const [open, setOpen] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);
  const [hbxBalance, setHbxBalance] = useState(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const { currentUser } = useContext(AuthContext);
  const fetch = useNotificationStore((state) => state.fetch);
  const number = useNotificationStore((state) => state.number);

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
      window.open(walletConfig.downloadUrl, "_blank", "noopener,noreferrer");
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

      getHBXBalance(publicKey);
      setWalletModalOpen(false);
    } catch (error) {
      console.log(error);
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
    setHbxBalance(null);
  };

  const getHBXBalance = async (publicKey) => {
    try {
      const connection = new Connection(import.meta.env.VITE_SOLANA_RPC);

      const accounts = await connection.getParsedTokenAccountsByOwner(
        publicKey,
        {
          mint: new PublicKey(import.meta.env.VITE_HBX_MINT_ADDRESS),
        },
      );

      if (accounts.value.length > 0) {
        const balance =
          accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;

        setHbxBalance(balance);
      } else {
        setHbxBalance(0);
      }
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

  // Auto-reconnect on mount if a wallet address was previously saved,
  // using whichever provider the user connected with last time.
  useEffect(() => {
    const savedAddress = localStorage.getItem("walletAddress");
    const savedWalletId = getStoredWalletId();
    const walletConfig = savedWalletId ? WALLET_PROVIDERS[savedWalletId] : null;
    const provider = walletConfig?.getProvider();

    if (savedAddress && provider) {
      provider
        .connect({ onlyIfTrusted: true })
        .then((response) => {
          const publicKey = response?.publicKey ?? provider.publicKey;
          if (!publicKey) return;

          const address = publicKey.toString();
          setWalletAddress(address);
          getHBXBalance(publicKey);
        })
        .catch(() => {
          // Not trusted / not previously approved — ignore silently
        });
    }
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
        <button className="walletBtn" onClick={handleWalletButtonClick}>
          {walletAddress
            ? `${formatBalance(hbxBalance)} $HBX`
            : "Connect Wallet"}
        </button>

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
        {isMwaAvailable() && (
          <button
            type="button"
            className={`menuWalletBtn ${walletAddress ? "connected" : ""}`}
            onClick={() => {
              closeMenu();
              handleWalletButtonClick();
            }}
          >
            <span className="menuWalletDot" aria-hidden="true" />
            {walletAddress
              ? `${formatBalance(hbxBalance)} $HBX · Tap to disconnect`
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
              <span>Connect a wallet</span>
              <button
                className="walletModalClose"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="walletModalList">
              {listWalletProviders().map((w) => (
                <button
                  key={w.id}
                  className="walletModalOption"
                  onClick={() => connectWallet(w.id)}
                >
                  <img src={w.icon} alt={w.name} className="walletIcon" />
                  <span>{w.name}</span>
                  <span
                    className={`walletStatus ${w.installed ? "installed" : ""}`}
                  >
                    {w.installed ? "Detected" : "Install"}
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
