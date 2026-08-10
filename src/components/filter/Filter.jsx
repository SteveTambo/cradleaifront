import { useState } from "react";
import "./filter.scss";
import { useSearchParams } from "react-router-dom";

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
      <div className="bottom">
        <div className="item">
          <label htmlFor="type">Type</label>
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
        </div>
        <div className="item">
          <label htmlFor="property">Property</label>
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
        </div>
        <div className="item">
          <label htmlFor="minPrice">Min Price</label>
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
        <div className="item">
          <label htmlFor="maxPrice">Max Price</label>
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
        <div className="item">
          <label htmlFor="bedroom">Bedroom</label>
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
