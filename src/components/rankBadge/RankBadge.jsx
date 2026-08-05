import "./rankBadge.scss";

function RankBadge({ rank, city, cityListingCount, className = "" }) {
  if (!rank || rank <= 0) return null;

  let badgeType = "neutral";

  if (rank === 1) {
    badgeType = "gold";
  } else if (rank === 2) {
    badgeType = "silver";
  } else if (rank === 3) {
    badgeType = "bronze";
  }

  const label = cityListingCount
    ? `#${rank} of ${cityListingCount} in ${city || "City"}`
    : `#${rank} in ${city || "City"}`;

  return (
    <div
      className={`rankBadge rankBadge--${badgeType} ${className}`.trim()}
      title={`Ranked ${label}`}
    >
      <svg
        className="rankBadgeIcon"
        viewBox="0 0 24 24"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
      >
        {rank <= 3 ? (
          <path d="M12 2C10.89 2 10 2.89 10 4V7.17L7.38 5.66C6.42 5.11 5.19 5.43 4.64 6.39L3.14 8.99C2.59 9.95 2.91 11.18 3.87 11.73L6.5 13.25V14C6.5 17.03 8.97 19.5 12 19.5C15.03 19.5 17.5 17.03 17.5 14V13.25L20.13 11.73C21.09 11.18 21.41 9.95 20.86 8.99L19.36 6.39C18.81 5.43 17.58 5.11 16.62 5.66L14 7.17V4C14 2.89 13.11 2 12 2ZM12 11C13.66 11 15 12.34 15 14C15 15.66 13.66 17 12 17C10.34 17 9 15.66 9 14C9 12.34 10.34 11 12 11Z" />
        ) : (
          <path d="M12 2A7 7 0 0 0 5 9C5 11.38 6.19 13.47 8 14.74V22L12 20L16 22V14.74C17.81 13.47 19 11.38 19 9A7 7 0 0 0 12 2ZM12 13A4 4 0 1 1 12 5A4 4 0 0 1 12 13Z" />
        )}
      </svg>
      <span className="rankBadgeText">{label}</span>
    </div>
  );
}

export default RankBadge;
