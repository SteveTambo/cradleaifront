// Central source of truth for the suburb coordinates used by the "Add
// Listing" form (see NewPostPage) and for centering the search-results map
// (see ListPage / Map). Kept in one place so both stay in sync instead of
// drifting apart if a suburb is added/edited in only one spot.
export const LOCATION_SUBURBS = {
  Nairobi: {
    Westlands: { latitude: -1.2674, longitude: 36.807 },
    Karen: { latitude: -1.3197, longitude: 36.7089 },
    Kilimani: { latitude: -1.2921, longitude: 36.782 },
    Lavington: { latitude: -1.2797, longitude: 36.7675 },
    Parklands: { latitude: -1.2634, longitude: 36.8304 },
    Runda: { latitude: -1.2147, longitude: 36.7978 },
    Kileleshwa: { latitude: -1.2876, longitude: 36.7827 },
    Eastleigh: { latitude: -1.2833, longitude: 36.85 },
    CBD: { latitude: -1.2864, longitude: 36.8172 },
    // High-end additions: Muthaiga, Kitisuru, and Gigiri (UN/diplomatic
    // quarter) round out the Westlands-side upmarket cluster; Spring Valley
    // and Loresho cover Lower Kabete Road; Upper Hill is Nairobi's premium
    // office/apartment district just southwest of CBD.
    Muthaiga: { latitude: -1.2492, longitude: 36.8317 },
    Kitisuru: { latitude: -1.24, longitude: 36.7688 },
    Gigiri: { latitude: -1.2325, longitude: 36.8073 },
    "Spring Valley": { latitude: -1.2458, longitude: 36.7811 },
    Loresho: { latitude: -1.2472, longitude: 36.7619 },
    "Upper Hill": { latitude: -1.2997, longitude: 36.8161 },
  },
  "Cape Town": {
    "Sea Point": { latitude: -33.9178, longitude: 18.3866 },
    "Camps Bay": { latitude: -33.9561, longitude: 18.3769 },
    "Green Point": { latitude: -33.9072, longitude: 18.4056 },
    Claremont: { latitude: -33.9806, longitude: 18.4653 },
    Rondebosch: { latitude: -33.9631, longitude: 18.4764 },
    Constantia: { latitude: -34.0236, longitude: 18.4241 },
    Woodstock: { latitude: -33.9278, longitude: 18.437 },
    CBD: { latitude: -33.9249, longitude: 18.4241 },
    Bellville: { latitude: -33.8947, longitude: 18.6292 },
    Durbanville: { latitude: -33.8322, longitude: 18.6483 },
    // High-end additions: Clifton, Bantry Bay, and Fresnaye complete the
    // Atlantic Seaboard "Riviera" strip alongside Camps Bay/Sea Point;
    // Bishopscourt and Newlands are the Southern Suburbs' most exclusive
    // addresses; Hout Bay is the upscale harbour suburb further south.
    Clifton: { latitude: -33.9399, longitude: 18.3759 },
    "Bantry Bay": { latitude: -33.9275, longitude: 18.3803 },
    Fresnaye: { latitude: -33.925, longitude: 18.3875 },
    Bishopscourt: { latitude: -33.9903, longitude: 18.4458 },
    Newlands: { latitude: -33.9792, longitude: 18.45 },
    "Hout Bay": { latitude: -34.0333, longitude: 18.35 },
  },
  Lagos: {
    Ikoyi: { latitude: 6.4548, longitude: 3.4347 },
    "Victoria Island": { latitude: 6.4291, longitude: 3.4157 },
    "Lekki Phase 1": { latitude: 6.4531, longitude: 3.3958 },
    "Banana Island": { latitude: 6.467, longitude: 3.45 },
    "Ikeja GRA": { latitude: 6.5965, longitude: 3.3421 },
    Osborne: { latitude: 6.4614, longitude: 3.4195 },
    "Parkview Estate": { latitude: 6.4501, longitude: 3.4295 },
    Oniru: { latitude: 6.425, longitude: 3.435 },
    Yaba: { latitude: 6.5084, longitude: 3.3842 },
    Surulere: { latitude: 6.5, longitude: 3.35 },
  },
  "San Francisco": {
    Mission: { latitude: 37.7599, longitude: -122.4148 },
    "Pacific Heights": { latitude: 37.7925, longitude: -122.4382 },
    "Nob Hill": { latitude: 37.793, longitude: -122.4161 },
    SoMa: { latitude: 37.7785, longitude: -122.4056 },
    Marina: { latitude: 37.803, longitude: -122.4377 },
    Castro: { latitude: 37.7609, longitude: -122.435 },
    "Haight-Ashbury": { latitude: 37.7692, longitude: -122.4481 },
    "Noe Valley": { latitude: 37.7502, longitude: -122.4337 },
    "Russian Hill": { latitude: 37.8021, longitude: -122.4187 },
    "North Beach": { latitude: 37.806, longitude: -122.4103 },
    Sunset: { latitude: 37.7524, longitude: -122.4876 },
    Richmond: { latitude: 37.7806, longitude: -122.4644 },
    "Bernal Heights": { latitude: 37.7398, longitude: -122.4155 },
    "Potrero Hill": { latitude: 37.7605, longitude: -122.3985 },
    "Hayes Valley": { latitude: 37.7759, longitude: -122.4245 },
    "Financial District": { latitude: 37.7946, longitude: -122.4003 },
    "Presidio Heights": { latitude: 37.7864, longitude: -122.4522 },
    "Glen Park": { latitude: 37.7337, longitude: -122.4335 },
    Excelsior: { latitude: 37.7244, longitude: -122.4327 },
    Bayview: { latitude: 37.73, longitude: -122.3826 },
  },
  Dubai: {
    "Dubai Marina": { latitude: 25.0805, longitude: 55.1403 },
    "Downtown Dubai": { latitude: 25.1972, longitude: 55.2744 },
    "Business Bay": { latitude: 25.1857, longitude: 55.2708 },
    "Palm Jumeirah": { latitude: 25.1124, longitude: 55.139 },
    JBR: { latitude: 25.0783, longitude: 55.1339 },
    Jumeirah: { latitude: 25.2048, longitude: 55.2412 },
    "Al Barsha": { latitude: 25.1121, longitude: 55.2003 },
    Deira: { latitude: 25.2697, longitude: 55.3095 },
    "Bur Dubai": { latitude: 25.2582, longitude: 55.3047 },
    "Dubai Silicon Oasis": { latitude: 25.1264, longitude: 55.3773 },
    "Arabian Ranches": { latitude: 25.0559, longitude: 55.2604 },
    Mirdif: { latitude: 25.2167, longitude: 55.4167 },
    "Dubai Hills Estate": { latitude: 25.1073, longitude: 55.2551 },
    JLT: { latitude: 25.0693, longitude: 55.1414 },
    "Al Quoz": { latitude: 25.1424, longitude: 55.2318 },
    "Umm Suqeim": { latitude: 25.15, longitude: 55.2333 },
  },
};

// A handful of cities appear elsewhere in the app (see CITY_CURRENCY in
// currency.js) without suburb-level data of their own. Their plain city
// centers are enough for map-search purposes even though there's no
// suburb picker for them yet in the "Add Listing" form.
const EXTRA_CITY_CENTERS = {
  "San Diego": { latitude: 32.7157, longitude: -117.1611 },
  "New York": { latitude: 40.7128, longitude: -74.006 },
  "Los Angeles": { latitude: 34.0522, longitude: -118.2437 },
};

const normalizeCity = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

// One computed center per known city — the average of its suburb
// coordinates — plus the extra cities above that have no suburb data.
const CITY_CENTERS = Object.keys(LOCATION_SUBURBS).reduce((acc, city) => {
  const suburbCoords = Object.values(LOCATION_SUBURBS[city]);
  const total = suburbCoords.reduce(
    (sum, { latitude, longitude }) => ({
      latitude: sum.latitude + latitude,
      longitude: sum.longitude + longitude,
    }),
    { latitude: 0, longitude: 0 },
  );
  acc[city] = {
    latitude: total.latitude / suburbCoords.length,
    longitude: total.longitude / suburbCoords.length,
  };
  return acc;
}, { ...EXTRA_CITY_CENTERS });

// Resolves a free-text city search (as typed into SearchBar/Filter, e.g.
// "cape town") to a known city's center coordinates, using the same
// substring match ListPage already uses to filter posts by city (see
// normalizeCity/matchesPostFilters in searchFilters.js) — so the map moves
// to the same city the list is actually being filtered to, partial input
// (e.g. "cape") included. Returns null for unrecognized input so callers
// can fall back to their own default view.
export const getCityCenter = (cityInput) => {
  const query = normalizeCity(cityInput);
  if (!query) return null;

  const match = Object.keys(CITY_CENTERS).find((city) =>
    normalizeCity(city).includes(query),
  );

  return match ? CITY_CENTERS[match] : null;
};
