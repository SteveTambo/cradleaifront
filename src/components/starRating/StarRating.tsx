import "./starRating.scss";

const STAR_PATH =
  "M12 2L14.9 8.3L21.8 9.1L16.7 13.8L18.1 20.6L12 17.1L5.9 20.6L7.3 13.8L2.2 9.1L9.1 8.3L12 2Z";

function Star({ filled, size, onClick, onMouseEnter, interactive, label }) {
  return (
    <svg
      className={`star ${filled ? "star--filled" : "star--empty"} ${interactive ? "star--interactive" : ""}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      role={interactive ? "button" : undefined}
      aria-label={label}
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

// Two modes in one component: read-only display (average + count, e.g. on
// a listing card) and interactive input (click to pick 1-5, e.g. the
// review form on SinglePage) — kept together since they share the exact
// same star-rendering logic and only differ in whether clicks/hover do
// anything.
function StarRating({
  value = 0,
  count,
  size = 16,
  interactive = false,
  onChange,
}) {
  const rounded = Math.round(value || 0);

  if (!interactive && (!value || count === 0)) {
    return null;
  }

  return (
    <div className={`starRating ${interactive ? "starRating--interactive" : ""}`}>
      <div className="starRatingStars">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            filled={n <= rounded}
            size={size}
            interactive={interactive}
            label={interactive ? `Rate ${n} star${n === 1 ? "" : "s"}` : undefined}
            onClick={interactive ? () => onChange?.(n) : undefined}
          />
        ))}
      </div>
      {!interactive && (
        <span className="starRatingMeta">
          {value.toFixed(1)}
          {typeof count === "number" && ` (${count})`}
        </span>
      )}
    </div>
  );
}

export default StarRating;
