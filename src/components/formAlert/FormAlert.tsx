import "./formAlert.scss";

// Inline, persistent alert for form-level errors — e.g. "Incorrect username
// or password" on login, or a duplicate-email message on register. Distinct
// from Toast: a toast disappears on its own and can be missed, but a failed
// sign-in needs to stay visible next to the fields it's about until the
// person acts on it.
function FormAlert({ children, type = "error" }) {
  if (!children) return null;

  return (
    <div className={`formAlert formAlert--${type}`} role="alert">
      <svg
        className="formAlert__icon"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M10 6v4.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="10" cy="13.5" r="0.9" fill="currentColor" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export default FormAlert;
