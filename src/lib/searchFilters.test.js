import test from "node:test";
import assert from "node:assert/strict";
import { matchesPostFilters } from "./searchFilters.js";

test("matches Cape Town listings for city searches", () => {
  const post = {
    city: "Cape Town",
    type: "furnished",
    price: 1200,
  };

  assert.equal(matchesPostFilters(post, { city: "cape town" }), true);
  assert.equal(matchesPostFilters(post, { city: "capetown" }), true);
});

test("matches San Francisco listings for city searches", () => {
  const post = {
    city: "San Francisco",
    type: "furnished",
    price: 2200,
  };

  assert.equal(matchesPostFilters(post, { city: "san francisco" }), true);
  assert.equal(matchesPostFilters(post, { city: "sanfrancisco" }), true);
});

test("applies type and price filters alongside location", () => {
  const post = {
    city: "Cape Town",
    type: "unfurnished",
    price: 1500,
  };

  assert.equal(matchesPostFilters(post, { city: "cape town", type: "unfurnished" }), true);
  assert.equal(matchesPostFilters(post, { city: "cape town", type: "furnished" }), false);
  assert.equal(matchesPostFilters(post, { city: "cape town", minPrice: 2000 }), false);
});
