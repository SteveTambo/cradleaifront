import { defer } from "react-router-dom";
import apiRequest from "./apiRequest";

// Must match (or stay under) MAX_POSTS_PAGE_SIZE in the backend's
// post.controller.js. Kept as one constant so listPage's card count and
// the actual API page size can't drift apart.
export const LISTINGS_PAGE_SIZE = 12;

export const singlePageLoader = async ({ params }) => {
  const res = await apiRequest("/posts/" + params.id);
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
  return defer({
    postResponse: postPromise,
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
  return defer({
    postResponse: postPromise,
    chatResponse: chatPromise,
  });
};
