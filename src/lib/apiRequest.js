import axios from "axios";

// Points at the cradleapirender backend. Set VITE_API_URL in your .env to
// override — e.g. your Render service's URL in production. Falls back to
// the local dev server (matches cradleapirender's default PORT=8800).
const apiRequest = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8800/api",
  withCredentials: true,
});

export default apiRequest;
