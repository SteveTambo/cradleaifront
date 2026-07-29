import React from "react";
import ReactDOM from "react-dom/client";
import { Buffer } from "buffer";
import App from "./App.jsx";
import "./index.scss";
import { AuthContextProvider } from "./context/AuthContext.jsx";
import { SocketContextProvider } from "./context/SocketContext.jsx";

// Solana's browser packages still reference the Node Buffer global in a few
// transaction-serialization paths. Vite does not provide Node globals, so
// make the browser implementation available before a wallet transaction is
// built or signed.
if (!globalThis.Buffer) {
  globalThis.Buffer = Buffer;
}

// Immediate cleanup of any leftover dark mode theme flags in DOM / localStorage
try {
  localStorage.removeItem("theme");
  document.documentElement.removeAttribute("data-theme");
} catch {
  // Ignore
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthContextProvider>
      <SocketContextProvider>
        <App />
      </SocketContextProvider>
    </AuthContextProvider>
  </React.StrictMode>
);

// Registered in production builds only — in dev, Vite's own dev server
// serves unbundled modules on every request, and a service worker caching
// those would fight with HMR and serve stale modules.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch((err) => console.error("Service worker registration failed:", err));
  });
}
