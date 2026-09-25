const API_BASE = "https://cradleaiback.habixgroup.top/api";
const LISTING_FIELDS = [
  "id",
  "title",
  "price",
  "images",
  "suburb",
  "city",
  "bedroom",
  "bathroom",
  "type",
  "property",
  "createdAt",
  "available",
  "averageRating",
  "reviewCount",
];
const LIST_QUERY_FIELDS = [
  "city",
  "suburb",
  "type",
  "property",
  "minPrice",
  "maxPrice",
  "bedroom",
  "page",
  "limit",
];
const CORS_ORIGIN = /^https:\/\/(?:[a-z0-9-]+\.)*muse\.ai$/i;
const rateBuckets = new Map();

function safeListing(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const listing = Object.fromEntries(
    LISTING_FIELDS.filter((field) => field in value).map((field) => [field, value[field]]),
  );
  listing.url = `https://cradlebeta.habixgroup.top/${encodeURIComponent(value.id)}`;
  return listing;
}

function corsHeaders(request) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  });
  const origin = request.headers.get("Origin");
  if (origin && CORS_ORIGIN.test(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function jsonResponse(body, request, status = 200) {
  const headers = corsHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "public, max-age=60, s-maxage=120");
  return new Response(JSON.stringify(body), { status, headers });
}

function allowRequest(request) {
  const clientIp = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const bucket = rateBuckets.get(clientIp);
  if (!bucket || now - bucket.startedAt >= 60_000) {
    rateBuckets.set(clientIp, { startedAt: now, count: 1 });
    return true;
  }
  if (bucket.count >= 60) return false;
  bucket.count += 1;
  return true;
}

function forwardedQuery(searchParams, names) {
  const result = new URLSearchParams();
  for (const name of names) {
    const value = searchParams.get(name);
    if (value !== null) result.set(name, value);
  }
  return result;
}

async function handleMuse(request) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, request, 405);
  }
  if (!allowRequest(request)) {
    return jsonResponse({ error: "Rate limit exceeded" }, request, 429);
  }

  let path;
  const suffix = url.pathname.slice("/muse/v1".length);
  if (suffix === "/listings") {
    path = "/posts";
  } else if (suffix.startsWith("/listings/")) {
    const id = suffix.slice("/listings/".length);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
      return jsonResponse({ error: "Not found" }, request, 404);
    }
    path = `/posts/${encodeURIComponent(id)}`;
  } else {
    return jsonResponse({ error: "Not found" }, request, 404);
  }

  const query = forwardedQuery(
    url.searchParams,
    suffix === "/listings" ? LIST_QUERY_FIELDS : [],
  );
  const target = new URL(`${API_BASE}${path}`);
  target.search = query.toString();
  try {
    const upstream = await fetch(target, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      const status = upstream.status === 404 ? 404 : 502;
      return jsonResponse(
        { error: status === 404 ? "Listing not found" : "Listings unavailable" },
        request,
        status,
      );
    }

    const payload = await upstream.json();
    if (suffix === "/listings") {
      const posts = Array.isArray(payload?.posts) ? payload.posts : [];
      return jsonResponse(
        {
          data: {
            listings: posts
              .filter((post) => post?.isPublic !== false)
              .map(safeListing)
              .filter(Boolean),
            pagination: payload?.pagination || null,
          },
        },
        request,
      );
    }

    // Direct ID lookups must also respect visibility. Private-link records
    // and owner-only fields never leave this proxy.
    if (payload?.isPublic !== true) {
      return jsonResponse({ error: "Listing not found" }, request, 404);
    }
    return jsonResponse({ data: safeListing(payload) }, request);
  } catch {
    return jsonResponse({ error: "Listings unavailable" }, request, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/muse/v1/")) return handleMuse(request);

    if (url.pathname === "/muse/openapi.json") {
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      const cors = corsHeaders(request);
      for (const [name, value] of cors) headers.set(name, value);
      headers.set("Cache-Control", "public, max-age=300, s-maxage=3600");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
