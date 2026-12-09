// Pure, component-free helpers used by Map.jsx. Split into their own file
// so Map.jsx only exports the component -- react-refresh (Vite's Fast
// Refresh) only preserves component state across an edit when a file
// exports exclusively components; a file mixing a component with plain
// functions falls back to a full reload on every edit to that file.

export const SINGLE_ITEM_ZOOM = 15;
export const SEARCH_LOCATION_ZOOM = 11;
export const DEFAULT_CENTER = [1.2921, 36.8219];
export const DEFAULT_ZOOM = 7;

// Post coordinates aren't reliably numbers -- they can come back from the
// API as numeric strings (e.g. "-1.2921"), so a strict `typeof === "number"`
// check silently drops perfectly valid listings. Coerce first, then check
// the result is an actual finite number.
const toCoord = (value) => {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
};

export const getCoords = (item) => {
  const latitude = toCoord(item?.latitude);
  const longitude = toCoord(item?.longitude);
  return latitude !== null && longitude !== null
    ? { latitude, longitude }
    : null;
};

// Pure decision logic for where ChangeMapView should point the map, pulled
// out from the useEffect in Map.jsx so the geocoding-fallback behavior
// (what happens when a searched city/area has zero current listings) can
// be unit tested without mounting Leaflet/react-leaflet. Mirrors the
// priority order in that effect exactly: one matching pin > multiple
// matching pins > the searched-for location (even with zero pins) > the
// app default.
export function resolveMapView(items, searchLocation) {
  const validItems = items
    .map((item) => ({ item, coords: getCoords(item) }))
    .filter(({ coords }) => coords !== null);

  if (validItems.length === 1) {
    const { latitude, longitude } = validItems[0].coords;
    return {
      type: "single",
      center: [latitude, longitude],
      zoom: SINGLE_ITEM_ZOOM,
    };
  }

  if (validItems.length > 1) {
    return {
      type: "bounds",
      bounds: validItems.map(({ coords }) => [
        coords.latitude,
        coords.longitude,
      ]),
    };
  }

  // No pins to show (e.g. a searched city/area with no current listings)
  // -- still move the map to the place that was searched for, rather than
  // stranding it on the default view.
  if (searchLocation) {
    return {
      type: "searchLocation",
      center: [searchLocation.latitude, searchLocation.longitude],
      zoom: SEARCH_LOCATION_ZOOM,
    };
  }

  return { type: "default", center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM };
}
