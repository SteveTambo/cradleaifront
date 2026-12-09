import "./mostSoughtBadge.scss";

function MostSoughtBadge({ city, className = "" }) {
  return (
    <div
      className={`mostSoughtBadge ${className}`.trim()}
      title={`Most Sought Listing in ${city || "this city"}`}
    >
      <svg
        className="mostSoughtIcon"
        viewBox="0 0 24 24"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M12 17.27L18.18 21L16.54 13.97L22 9.24L14.81 8.63L12 2L9.19 8.63L2 9.24L7.46 13.97L5.82 21L12 17.27Z" />
      </svg>
      <span className="mostSoughtText">Most Sought in {city || "City"}</span>
    </div>
  );
}

export default MostSoughtBadge;
