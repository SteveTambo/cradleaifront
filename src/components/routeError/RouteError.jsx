import { Link, useRouteError, isRouteErrorResponse } from "react-router-dom";
import { useEffect } from "react";
import "./routeError.scss";
import { captureError } from "../../lib/monitoring.js";

// Set as the errorElement on routes with a loader (singlePageLoader,
// listPageLoader, profilePageLoader) and on the two top-level route groups
// in App.jsx, so a thrown loader error or an unmatched URL renders this
// instead of react-router's bare, unstyled default error screen. Routes
// with their own errorElement keep their parent layout (navbar) in place —
// only the top-level fallback loses it, since there's nothing left to wrap.
function RouteError({ notFound }) {
  const error = useRouteError();

  const status = isRouteErrorResponse(error)
    ? error.status
    : error?.response?.status;

  const isNotFound = notFound || status === 404;

  useEffect(() => {
    // Skip 404s -- someone hitting a bad/old URL isn't a bug in the app,
    // and reporting every one would bury real errors in noise.
    if (!isNotFound) {
      captureError(error, { where: "route", status });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const title = isNotFound ? "Page not found" : "Something went wrong";
  const message = isNotFound
    ? "The page you're looking for doesn't exist or may have been moved."
    : "We hit an unexpected error loading this page. Check your connection and try again.";

  return (
    <div className="routeError">
      <svg
        className="routeError__icon"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {isNotFound ? (
          <>
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.7" />
            <path
              d="M21 21l-4.3-4.3"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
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
          </>
        )}
      </svg>
      <h1>{title}</h1>
      <p>{message}</p>
      <div className="routeError__actions">
        <button type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
        <Link to="/">Go home</Link>
      </div>
    </div>
  );
}

export default RouteError;
