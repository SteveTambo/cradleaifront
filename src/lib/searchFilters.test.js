import { test } from "vitest";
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

// Regression test: the assistant's "Open Filtered Listings Page" link (see
// buildListUrl in the backend's lib/botReplies.js) includes a `suburb`
// param whenever it detects a neighborhood, e.g. /list?city=Nairobi&suburb=Kilimani.
// Without suburb support here, that link silently widened to the whole
// city instead of the neighborhood the bot said it was showing.
test("matches suburb filters against the post's free-text address", () => {
  const post = {
    city: "Nairobi",
    suburb: "Argwings Kodhek Road, Kilimani",
    type: "furnished",
    price: 145000,
    bedroom: 2,
  };

  assert.equal(matchesPostFilters(post, { city: "nairobi", suburb: "kilimani" }), true);
  assert.equal(
    matchesPostFilters(post, { city: "nairobi", suburb: "westlands" }),
    false,
  );
});

test("suburb filter is case-insensitive and ignored when empty", () => {
  const post = { city: "Cape Town", suburb: "Main Road, Sea Point" };

  assert.equal(matchesPostFilters(post, { suburb: "SEA POINT" }), true);
  assert.equal(matchesPostFilters(post, { suburb: "" }), true);
  assert.equal(matchesPostFilters(post, {}), true);
});
