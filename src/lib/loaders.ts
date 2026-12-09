import { defer } from "react-router-dom";
import apiRequest from "./apiRequest";

// Must match (or stay under) MAX_POSTS_PAGE_SIZE in the backend's
// post.controller.js. Kept as one constant so listPage's card count and
// the actual API page size can't drift apart.
export const LISTINGS_PAGE_SIZE = 12;

// Matches MAX_POSTS_PAGE_SIZE in the backend's post.controller.js — the
// largest page the backend will ever return in one request. The map fetch
// below asks for this many so it can show every matching listing in one
// go; if matching listings ever exceed this (unlikely at current volume),
// the map would still only plot the first 50 — a backend-side "give me
// everything" mode would be needed to lift that ceiling.
export const MAP_PAGE_SIZE = 50;

export const singlePageLoader = async ({ params }) => {
  const path = params.shareToken
    ? `/posts/private/${encodeURIComponent(params.shareToken)}`
    : `/posts/${encodeURIComponent(params.id)}`;
  const res = await apiRequest(path);
  return res.data;
};
export const listPageLoader = async ({ request }) => {
  const searchParams = new URL(request.url).searchParams;
  // The backend now paginates /posts (default 24/page, max 50) instead of
  // returning every matching post. Forward the page the user is on (from
  // the URL, defaulting to 1) and pin our own page size explicitly so it
  // doesn't silently depend on the backend's default.
  const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);
  const params = new URLSearchParams(searchParams);
  params.set("page", String(page));
  params.set("limit", String(LISTINGS_PAGE_SIZE));

  const postPromise = apiRequest("/posts?" + params.toString());

  // Separate fetch for the map: same filters, but always page 1 at
  // MAP_PAGE_SIZE, so panning through the list's pages doesn't make
  // already-plotted pins disappear from the map.
  const mapParams = new URLSearchParams(searchParams);
  mapParams.delete("page");
  mapParams.set("limit", String(MAP_PAGE_SIZE));
  const mapPromise = apiRequest("/posts?" + mapParams.toString());

  return defer({
    postResponse: postPromise,
    mapResponse: mapPromise,
  });
};

const loadChats = async () => {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await apiRequest.get("/chats");
      // The API returns the array directly. Keep the Axios response shape
      // expected by <Await> and Chat, while tolerating an accidental
      // { data: [...] } wrapper from an older deployment.
      const chats = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
          ? res.data.data
          : [];
      return { ...res, data: chats };
    } catch (err) {
      lastError = err;
      // A short retry handles a waking Render instance without making the
      // profile page fail immediately.
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
    }
  }
  throw lastError;
};

export const profilePageLoader = async () => {
  const postPromise = apiRequest("/users/profilePosts");
  const chatPromise = loadChats();
  const bookingPromise = apiRequest.get("/deposits/bookings");
  return defer({
    postResponse: postPromise,
    chatResponse: chatPromise,
    bookingResponse: bookingPromise,
  });
};
