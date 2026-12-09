import "./verifiedBadge.scss";

// A small blue "verified" checkmark badge — shown next to a property
// owner's name wherever it appears (chat rows, the chat header, and a
// listing's title) once an admin has marked them as verified.
function VerifiedBadge({ className = "", title = "Verified property owner" }) {
  return (
    <svg
      className={`verifiedBadge ${className}`.trim()}
      viewBox="0 0 20 20"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <circle cx="10" cy="10" r="10" fill="#1877f2" />
      <path
        d="M8.3 13.4 5 10.1l1.4-1.4 1.9 1.9 4.3-4.3L14 7.7z"
        fill="#fff"
      />
    </svg>
  );
}

export default VerifiedBadge;
