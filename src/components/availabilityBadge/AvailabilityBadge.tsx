import "./availabilityBadge.scss";

function AvailabilityBadge({ available, className = "" }) {
  return (
    <div
      className={`availabilityBadge ${available ? "availabilityBadge--available" : "availabilityBadge--unavailable"} ${className}`.trim()}
      title={available ? "This listing is available" : "This listing is currently unavailable"}
    >
      <span className="availabilityDot" aria-hidden="true" />
      <span className="availabilityText">
        {available ? "Available" : "Unavailable"}
      </span>
    </div>
  );
}

export default AvailabilityBadge;
