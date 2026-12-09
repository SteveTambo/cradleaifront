// Maps the `city` a listing was posted under (see LOCATION_SUBURBS in
// newPostPage.jsx) to that country's currency abbreviation, so listing
// prices can be shown as "$ 1000 KES" instead of a bare "$ 1000".
const CITY_CURRENCY = {
  Nairobi: "KES",
  "Cape Town": "ZAR",
  Lagos: "NGN",
  "San Francisco": "USD",
  "San Diego": "USD",
  "New York": "USD",
  "Los Angeles": "USD",
  Dubai: "AED",
};

const normalizeCity = (city) => String(city ?? "").trim().toLowerCase();

// Falls back to an empty string for unmapped/unknown cities so callers can
// just do `${item.price} ${getCurrencyAbbr(item.city)}`.trim()` safely.
export const getCurrencyAbbr = (city) => {
  if (!city) return "";

  const normalizedCity = normalizeCity(city);
  const directMatch = Object.entries(CITY_CURRENCY).find(
    ([key]) => normalizeCity(key) === normalizedCity
  );

  if (directMatch) return directMatch[1];

  const partialMatch = Object.entries(CITY_CURRENCY).find(([key]) =>
    normalizedCity.includes(normalizeCity(key))
  );

  return partialMatch ? partialMatch[1] : "";
};

export default CITY_CURRENCY;
