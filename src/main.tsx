import "./polyfills";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.scss";
import { AuthContextProvider } from "./context/AuthContext";
import { SocketContextProvider } from "./context/SocketContext";
import ErrorBoundary from "./components/errorBoundary/ErrorBoundary";
import { init as initMonitoring } from "./lib/monitoring";

// No-op unless VITE_SENTRY_DSN is set (see src/lib/monitoring.js) — safe
// to call unconditionally in every environment.
initMonitoring();

// Immediate cleanup of any leftover dark mode theme flags in DOM / localStorage
try {
  localStorage.removeItem("theme");
  document.documentElement.removeAttribute("data-theme");
} catch {
  // Ignore
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root was not found");

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    {/* Wraps everything, including the context providers below — the
        router's own errorElement (RouteError) only catches crashes
        inside a route's element, not in AuthContextProvider,
        SocketContextProvider, or the Toast sibling rendered alongside
        the router in App.jsx. */}
    <ErrorBoundary>
      <AuthContextProvider>
        <SocketContextProvider>
          <App />
        </SocketContextProvider>
      </AuthContextProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);

// Registered in production builds only — in dev, Vite's own dev server
// serves unbundled modules on every request, and a service worker caching
// those would fight with HMR and serve stale modules.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw")
      .catch((err) =>
        console.error("Service worker registration failed:", err),
      );
  });
}
