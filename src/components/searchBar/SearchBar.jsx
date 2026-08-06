import { useState } from "react";
import "./searchBar.scss";
import { Link } from "react-router-dom";

const normalizeSearchValue = (value) =>
  String(value ?? "").trim().replace(/\s+/g, " ");

const types = [
  { value: "furnished", label: "Furnished" },
  { value: "unfurnished", label: "Unfurnished" },
];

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
        <input
          type="text"
          name="city"
          placeholder="City"
          onChange={handleChange}
        />
        <input
          type="number"
          name="minPrice"
          min={0}
          max={10000000}
          placeholder="Min Price"
          onChange={handleChange}
        />
        <input
          type="number"
          name="maxPrice"
          min={0}
          max={10000000}
          placeholder="Max Price"
          onChange={handleChange}
        />
        <Link to={searchUrl} className="searchButton">
          <img src="/search.png" alt="" />
        </Link>
      </form>
    </div>
  );
}

export default SearchBar;
