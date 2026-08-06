const normalizeText = (value) => String(value ?? "").trim().toLowerCase();

const normalizeCity = (value) => {
  const normalized = normalizeText(value);
  return normalized.replace(/[^a-z0-9]+/g, "");
};

export const matchesPostFilters = (post, filters = {}) => {
  const cityQuery = normalizeCity(filters.city);
  const cityValue = normalizeCity(post.city);

  if (cityQuery) {
    const cityMatches =
      cityValue.includes(cityQuery) || cityQuery.includes(cityValue);

    if (!cityMatches) return false;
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
