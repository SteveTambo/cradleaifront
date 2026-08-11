import { Component } from "react";
// Reuses RouteError's fallback styling so a top-level crash looks
// consistent with an in-router one, rather than introducing a second
// visual language for "something broke."
import "../routeError/routeError.scss";

// RouteError (routeError/RouteError.jsx) already covers render errors
// thrown *inside* a route's element via react-router's errorElement —
// but AuthContextProvider, SocketContextProvider, Toast, and
// ChatwootWidget in main.jsx/App.jsx all render outside the router, so a
// crash in any of them was previously uncaught and white-screened the
// entire app. This wraps the whole tree (see main.jsx) as the last line
// of defense.
//
// Class component because getDerivedStateFromError/componentDidCatch has
// no hook equivalent yet.
class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // TODO: once an error-tracking service (Sentry, etc.) is wired up,
    // report here instead of/in addition to console.error.
    console.error("Uncaught error in app root:", error, errorInfo);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    // Plain <a>/<button>, not react-router's <Link> — this boundary can
    // wrap outside the Router (it does, see main.jsx), so router context
    // isn't guaranteed to be available here.
    return (
      <div className="routeError">
        <svg
          className="routeError__icon"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 9v4.5M12 16.5h.01"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.29 3.86 1.82 18a1.5 1.5 0 0 0 1.29 2.25h17.78A1.5 1.5 0 0 0 22.18 18L13.71 3.86a1.5 1.5 0 0 0-2.42 0Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
        <h1>Something went wrong</h1>
        <p>
          The app hit an unexpected error. Try reloading — if it keeps
          happening, let us know.
        </p>
        <div className="routeError__actions">
          <button type="button" onClick={() => window.location.reload()}>
            Try again
          </button>
          <a href="/">Go home</a>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
