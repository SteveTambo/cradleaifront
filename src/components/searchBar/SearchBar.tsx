import { useState } from "react";
import "./searchBar.scss";
import { Link } from "react-router-dom";

const normalizeSearchValue = (value) =>
  String(value ?? "").trim().replace(/\s+/g, " ");

const types = [
  { value: "furnished", label: "Furnished" },
  { value: "unfurnished", label: "Unfurnished" },
];

// Matches the stroke-icon convention already used for FlagIcon/BlockIcon
// in components/chat/Chat.jsx — 24x24, currentColor, 2px stroke — so a
// new icon set doesn't introduce a second visual language.
function MapPinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function PriceTagIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12.6 2.6 21 11l-9.4 9.4a2 2 0 0 1-2.8 0L3 14.6a2 2 0 0 1 0-2.8L12.4 2H12.6Z" />
      <circle cx="16.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function SearchBar() {
  const [query, setQuery] = useState({
    type: "furnished",
    city: "",
    minPrice: "",
    maxPrice: "",
  });

  const switchType = (val) => {
    setQuery((prev) => ({ ...prev, type: val }));
  };

  const handleChange = (e) => {
    setQuery((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const searchUrl = `/list?type=${encodeURIComponent(
    query.type,
  )}&city=${encodeURIComponent(normalizeSearchValue(query.city))}&minPrice=${encodeURIComponent(
    query.minPrice,
  )}&maxPrice=${encodeURIComponent(query.maxPrice)}`;

  return (
    <>
      {/* Web: redesigned search card — icons, grouped price range, visible
          labels instead of placeholder-only fields, and a labeled CTA.
          Hidden below the sm breakpoint (searchBarPro.scss rule); the
          original mobile bar below is what renders there instead. */}
      <div className="searchBarPro">
        <div className="typeToggle" role="group" aria-label="Property type">
          {types.map((type) => (
            <button
              key={type.value}
              type="button"
              aria-pressed={query.type === type.value}
              onClick={() => switchType(type.value)}
              className={query.type === type.value ? "active" : ""}
            >
              {type.label}
            </button>
          ))}
        </div>
        <form className="fieldsRow">
          <div className="field">
            <MapPinIcon />
            <div className="fieldContent">
              <label htmlFor="searchProCity">Location</label>
              <input
                id="searchProCity"
                type="text"
                name="city"
                placeholder="Search a city or suburb"
                value={query.city}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="fieldDivider" aria-hidden="true" />

          <div className="field priceField">
            <PriceTagIcon />
            <div className="fieldContent">
              <label htmlFor="searchProMinPrice">Price range</label>
              <div className="priceInputs">
                <input
                  id="searchProMinPrice"
                  type="number"
                  name="minPrice"
                  min={0}
                  max={10000000}
                  placeholder="Min"
                  value={query.minPrice}
                  onChange={handleChange}
                  aria-label="Minimum price"
                />
                <span aria-hidden="true">–</span>
                <input
                  type="number"
                  name="maxPrice"
                  min={0}
                  max={10000000}
                  placeholder="Max"
                  value={query.maxPrice}
                  onChange={handleChange}
                  aria-label="Maximum price"
                />
              </div>
            </div>
          </div>

          <Link to={searchUrl} className="searchButtonPro">
            <SearchIcon />
            <span>Search</span>
          </Link>
        </form>
      </div>

      {/* Mobile: same stacked structure and class names as before (type
          row, city, min price, max price, button, in that order) — now
          with the same icon language as the web version instead of bare
          inputs. */}
      <div className="searchBar">
        <div className="type">
          {types.map((type) => (
            <button
              key={type.value}
              type="button"
              onClick={() => switchType(type.value)}
              className={query.type === type.value ? "active" : ""}
            >
              {type.label}
            </button>
          ))}
        </div>
        <form>
          <div className="inputField">
            <MapPinIcon />
            <input
              type="text"
              name="city"
              placeholder="City"
              value={query.city}
              onChange={handleChange}
            />
          </div>
          <div className="inputField">
            <PriceTagIcon />
            <input
              type="number"
              name="minPrice"
              min={0}
              max={10000000}
              placeholder="Min Price"
              value={query.minPrice}
              onChange={handleChange}
            />
          </div>
          <div className="inputField">
            <PriceTagIcon />
            <input
              type="number"
              name="maxPrice"
              min={0}
              max={10000000}
              placeholder="Max Price"
              value={query.maxPrice}
              onChange={handleChange}
            />
          </div>
          <Link to={searchUrl} className="searchButton">
            <SearchIcon />
            <span>Search</span>
          </Link>
        </form>
      </div>
    </>
  );
}

export default SearchBar;
