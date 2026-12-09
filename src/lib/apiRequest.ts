import axios from "axios";

// Points at the cradleapirender backend. Set VITE_API_URL in your .env to
// override — e.g. your Render service's URL in production. Falls back to
// the local dev server (matches cradleapirender's default PORT=8800).
const apiRequest = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8800/api",
  withCredentials: true,
});

// The Android build runs with CapacitorHttp enabled (see
// android/app/src/main/assets/capacitor.config.json), which routes every
// request through native OkHttp instead of the WebView's normal fetch/XHR.
// OkHttp does its own HTTP response caching on top of whatever this axios
// instance does — so a GET made right after a POST/DELETE (e.g. loading
// /users/profilePosts after saving a listing via /users/save) can be served
// straight out of that native cache and show pre-mutation data, even though
// the mutation itself genuinely succeeded. The Cache-Control/Pragma headers
// ask OkHttp not to do that; the cache-busting `_` param is the backstop in
// case a given OkHttp/Capacitor version doesn't fully honor those headers on
// requests it also intends to cache. Both are harmless on plain web (no
// native cache to defeat there) and for backends that just ignore unknown
// query params.
apiRequest.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (method === "get") {
    config.headers = {
      ...config.headers,
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
    };
    config.params = { ...(config.params || {}), _: Date.now() };
  }
  return config;
});

export default apiRequest;
