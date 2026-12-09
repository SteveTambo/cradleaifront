const normalizeText = (value) => String(value ?? "").trim().toLowerCase();

const normalizeCity = (value) => {
  const normalized = normalizeText(value);
  return normalized.replace(/[^a-z0-9]+/g, "");
};

export const matchesPostFilters = (post, filters = {}) => {
  const cityQuery = normalizeCity(filters.city);
  const cityValue = normalizeCity(post.city);

  if (filters.city) {
    // Only match when the post's city contains the search query (e.g.
    // "cape town" query matches "capetown" post). We intentionally do NOT
    // also check the reverse (query.includes(cityValue)) — that let short
    // or partial queries (a single stray letter, a truncated string) match
    // almost any city, since most city names contain common letters.
    if (!cityValue.includes(cityQuery)) return false;
  }

  // Suburb is a substring match against the free-text `suburb` (address)
  // field on a post (e.g. "Main Road, Sea Point"), the same way the bot's
  // own search does it server-side — an exact-equals check would never
  // match, since the canonical suburb name ("Sea Point") is only ever part
  // of that address string, not the whole thing.
  if (filters.suburb) {
    const suburbQuery = normalizeText(filters.suburb);
    const suburbValue = normalizeText(post.suburb);
    if (suburbQuery && !suburbValue.includes(suburbQuery)) return false;
  }

  if (filters.type) {
    const typeQuery = normalizeText(filters.type);
    const typeValue = normalizeText(post.type);
    if (typeValue && typeQuery && typeValue !== typeQuery) return false;
  }

  if (filters.minPrice !== undefined && filters.minPrice !== "") {
    const minPrice = Number(filters.minPrice);
    if (!Number.isNaN(minPrice) && Number(post.price) < minPrice) return false;
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== "") {
    const maxPrice = Number(filters.maxPrice);
    if (!Number.isNaN(maxPrice) && Number(post.price) > maxPrice) return false;
  }

  if (filters.bedroom !== undefined && filters.bedroom !== "") {
    const bedroom = Number(filters.bedroom);
    if (!Number.isNaN(bedroom) && Number(post.bedroom) !== bedroom) return false;
  }

  if (filters.property) {
    const propertyQuery = normalizeText(filters.property);
    const propertyValue = normalizeText(post.propertyType || post.property || post.type);
    if (propertyValue && propertyQuery && propertyValue !== propertyQuery) return false;
  }

  return true;
};
