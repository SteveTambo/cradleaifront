import "./errorState.scss";

// Replaces bare `<p>Error loading X!</p>` fallbacks used as react-router
// Await's errorElement. Those had no styling hook at all (plain browser
// text) and gave the person nothing to do about it. This gives a titled,
// icon-led message plus a retry action, sized for a thumb tap on mobile.
function ErrorState({
  title = "Something went wrong",
  message = "We couldn't load this. Please try again.",
  onRetry,
}) {
  return (
    <div className="errorState">
      <svg
        className="errorState__icon"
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
      <p className="errorState__title">{title}</p>
      <p className="errorState__message">{message}</p>
      <button
        type="button"
        className="errorState__retry"
        onClick={onRetry || (() => window.location.reload())}
      >
        Try again
      </button>
    </div>
  );
}

export default ErrorState;
