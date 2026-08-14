import { defer } from "react-router-dom";
import apiRequest from "./apiRequest";

export const singlePageLoader = async ({ request, params }) => {
  const res = await apiRequest("/posts/" + params.id);
  return res.data;
};
export const listPageLoader = async ({ request, params }) => {
  const query = request.url.split("?")[1];
  const postPromise = apiRequest("/posts?" + query);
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
