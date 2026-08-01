// Maps the `city` a listing was posted under (see LOCATION_SUBURBS in
// newPostPage.jsx) to that country's currency abbreviation, so listing
// prices can be shown as "$ 1000 KES" instead of a bare "$ 1000".
const CITY_CURRENCY = {
  Nairobi: "KES",
  "Cape Town": "ZAR",
  Lagos: "NGN",
};

// Falls back to an empty string for unmapped/unknown cities so callers can
// just do `${item.price} ${getCurrencyAbbr(item.city)}`.trim()` safely.
export const getCurrencyAbbr = (city) => CITY_CURRENCY[city] || "";

export default CITY_CURRENCY;
