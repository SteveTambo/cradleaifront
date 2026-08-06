const normalizeText = (value) => String(value ?? "").trim().toLowerCase();

const normalizeCity = (value) => {
  const normalized = normalizeText(value);
  return normalized.replace(/[^a-z0-9]+/g, "");
};

export const matchesPostFilters = (post, filters = {}) => {
  const cityQuery = normalizeCity(filters.city);
  const cityValue = normalizeCity(post.city);

  if (filters.city) {
    const cityMatches =
      cityValue.includes(cityQuery) || cityQuery.includes(cityValue);

    if (!cityMatches) return false;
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
