import { describe, expect, test } from "vitest";
import { getCoords, resolveMapView } from "./mapUtils.js";

const SINGLE_ITEM_ZOOM = 15;
const SEARCH_LOCATION_ZOOM = 11;
const DEFAULT_ZOOM = 7;
const DEFAULT_CENTER = [1.2921, 36.8219]; // Nairobi

describe("getCoords", () => {
  test("returns null when latitude/longitude are missing", () => {
    expect(getCoords({})).toBeNull();
    expect(getCoords(undefined)).toBeNull();
  });

  test("coerces numeric-string coordinates from the API instead of dropping them", () => {
    // Regression: a strict `typeof === "number"` check silently drops
    // perfectly valid listings whose coords come back as strings.
    expect(getCoords({ latitude: "-1.2921", longitude: "36.8219" })).toEqual({
      latitude: -1.2921,
      longitude: 36.8219,
    });
  });

  test("returns null for non-finite coordinates (NaN, Infinity) rather than passing them through", () => {
    expect(getCoords({ latitude: "not-a-number", longitude: "36.8219" })).toBeNull();
    expect(getCoords({ latitude: Infinity, longitude: 36.8219 })).toBeNull();
  });
});

describe("resolveMapView (geocoding fallback priority)", () => {
  test("flies to the single pin at close zoom when exactly one listing has valid coords", () => {
    const items = [{ id: 1, latitude: -1.28, longitude: 36.82 }];

    const view = resolveMapView(items, null);

    expect(view).toEqual({
      type: "single",
      center: [-1.28, 36.82],
      zoom: SINGLE_ITEM_ZOOM,
    });
  });

  test("fits bounds around every pin when there are multiple valid listings", () => {
    const items = [
      { id: 1, latitude: -1.28, longitude: 36.82 },
      { id: 2, latitude: -1.3, longitude: 36.9 },
    ];

    const view = resolveMapView(items, null);

    expect(view.type).toBe("bounds");
    expect(view.bounds).toEqual([
      [-1.28, 36.82],
      [-1.3, 36.9],
    ]);
  });

  test("ignores listings with missing/invalid coords when deciding single vs. bounds", () => {
    const items = [
      { id: 1, latitude: -1.28, longitude: 36.82 },
      { id: 2, latitude: undefined, longitude: undefined },
    ];

    const view = resolveMapView(items, null);

    expect(view.type).toBe("single");
  });

  // Documents current, possibly-surprising behavior rather than asserting
  // what "should" happen: `Number(null)` is `0`, which is finite, so a
  // listing with an explicit `null` lat/long is NOT filtered out the way
  // `undefined` is -- it resolves to (0, 0) ("null island") and counts as
  // a valid pin. Flagging this here so a future coordinate-validation
  // change is a conscious choice, not an accidental behavior change.
  test("an explicit null latitude/longitude coerces to (0, 0) rather than being filtered out", () => {
    expect(getCoords({ latitude: null, longitude: null })).toEqual({
      latitude: 0,
      longitude: 0,
    });
  });

  // The core geocoding-fallback case: searching a city/area with zero
  // current listings must still move the map there, not strand it on the
  // default view (which used to make searches like "Lagos" or
  // "San Francisco" look like they silently did nothing).
  test("flies to the searched location when there are zero matching pins", () => {
    const searchLocation = { latitude: -33.9249, longitude: 18.4241 }; // Cape Town

    const view = resolveMapView([], searchLocation);

    expect(view).toEqual({
      type: "searchLocation",
      center: [-33.9249, 18.4241],
      zoom: SEARCH_LOCATION_ZOOM,
    });
  });

  test("falls back to the app default view when there are zero pins and no searched location", () => {
    const view = resolveMapView([], null);

    expect(view).toEqual({
      type: "default",
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
    });
  });

  test("prefers pins over the searched location even when both are present", () => {
    const items = [{ id: 1, latitude: -1.28, longitude: 36.82 }];
    const searchLocation = { latitude: -33.9249, longitude: 18.4241 };

    const view = resolveMapView(items, searchLocation);

    expect(view.type).toBe("single");
  });
});
