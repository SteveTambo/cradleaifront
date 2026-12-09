import { useState } from "react";
import "./filter.scss";
import { useSearchParams } from "react-router-dom";

// Same 24x24/currentColor/2px-stroke convention as MapPinIcon/PriceTagIcon
// in components/searchBar/SearchBar.jsx, so this filter bar reads as the
// same icon family rather than introducing a second visual language.
function MapPinIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function HomeIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9a1 1 0 0 0 1 1H17.5a1 1 0 0 0 1-1v-9" />
    </svg>
  );
}

function BuildingIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="4" y="3" width="10" height="18" rx="1" />
      <path d="M14 8h6v13" />
      <path d="M7.5 7h3M7.5 10.5h3M7.5 14h3M7.5 17.5h3" />
    </svg>
  );
}

function PriceTagIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12.6 2.6 21 11l-9.4 9.4a2 2 0 0 1-2.8 0L3 14.6a2 2 0 0 1 0-2.8L12.4 2H12.6Z" />
      <circle cx="16.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BedIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M2 18v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4" />
      <path d="M2 15V8a1 1 0 0 1 1-1h6v5" />
      <path d="M2 18v3" />
      <path d="M22 18v3" />
    </svg>
  );
}

// Decorative only — the real dropdown affordance is the <select> itself.
// Native select arrows look dated/inconsistent across browsers, so this
// sits on top of a matching CSS-hidden native arrow (see filter.scss).
function ChevronDownIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function Filter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState({
    type: searchParams.get("type") || "",
    city: searchParams.get("city") || "",
    property: searchParams.get("property") || "",
    minPrice: searchParams.get("minPrice") || "",
    maxPrice: searchParams.get("maxPrice") || "",
    bedroom: searchParams.get("bedroom") || "",
  });

  const handleChange = (e) => {
    setQuery({
      ...query,
      [e.target.name]: e.target.value,
    });
  };

  const handleFilter = () => {
    // Trim only on submit, not on every keystroke — otherwise a trailing
    // space would get stripped the instant it's typed, making it
    // impossible to type a multi-word city like "Cape Town". Trimming here
    // stops a stray trailing space (very easy to leave after typing a
    // city) from reaching the URL/backend query, where it was causing an
    // otherwise-valid city search to match nothing.
    setSearchParams({ ...query, city: query.city.trim() });
  };

  const typeLabel = {
    furnished: "Furnished",
    unfurnished: "Unfurnished",
  }[searchParams.get("type")];

  return (
    <div className="filter">
      <h1>
        Search results for <b>{searchParams.get("city") || "all locations"}</b>
      </h1>
      {typeLabel && (
        <p className="filterSubtitle">
          Showing {typeLabel.toLowerCase()} listings
        </p>
      )}
      <div className="top">
        <div className="item">
          <label htmlFor="city">Location</label>
          <div className="inputWrapper">
            <MapPinIcon className="fieldIcon" />
            <input
              type="text"
              id="city"
              name="city"
              placeholder="City Location"
              onChange={handleChange}
              defaultValue={query.city}
            />
          </div>
        </div>
      </div>
      <div className="bottom">
        <div className="item">
          <label htmlFor="type">Type</label>
          <div className="inputWrapper">
            <HomeIcon className="fieldIcon" />
            <select
              name="type"
              id="type"
              onChange={handleChange}
              defaultValue={query.type}
            >
              <option value="">any</option>
              <option value="furnished">Furnished</option>
              <option value="unfurnished">Unfurnished</option>
            </select>
            <ChevronDownIcon className="chevronIcon" />
          </div>
        </div>
        <div className="item">
          <label htmlFor="property">Property</label>
          <div className="inputWrapper">
            <BuildingIcon className="fieldIcon" />
            <select
              name="property"
              id="property"
              onChange={handleChange}
              defaultValue={query.property}
            >
              <option value="">any</option>
              <option value="apartment">Apartment</option>
              <option value="house">House</option>
              <option value="condo">Condo</option>
              <option value="land">Land</option>
            </select>
            <ChevronDownIcon className="chevronIcon" />
          </div>
        </div>
        <div className="item">
          <label htmlFor="minPrice">Min Price</label>
          <div className="inputWrapper">
            <PriceTagIcon className="fieldIcon" />
            <input
              type="number"
              id="minPrice"
              name="minPrice"
              min={0}
              placeholder="any"
              onChange={handleChange}
              defaultValue={query.minPrice}
            />
          </div>
        </div>
        <div className="item">
          <label htmlFor="maxPrice">Max Price</label>
          <div className="inputWrapper">
            <PriceTagIcon className="fieldIcon" />
            <input
              type="number"
              id="maxPrice"
              name="maxPrice"
              min={0}
              placeholder="any"
              onChange={handleChange}
              defaultValue={query.maxPrice}
            />
          </div>
        </div>
        <div className="item">
          <label htmlFor="bedroom">Bedroom</label>
          <div className="inputWrapper">
            <BedIcon className="fieldIcon" />
            <input
              type="number"
              id="bedroom"
              name="bedroom"
              min={0}
              placeholder="any"
              onChange={handleChange}
              defaultValue={query.bedroom}
            />
          </div>
        </div>
        <button
          type="button"
          className="searchButton"
          onClick={handleFilter}
          aria-label="Search listings"
        >
          <img src="/search.png" alt="" />
          <span className="searchButtonLabel">Search</span>
        </button>
      </div>
    </div>
  );
}

export default Filter;
