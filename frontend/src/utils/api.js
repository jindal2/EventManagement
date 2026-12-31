/**
 * Backend base URL:
 * - In local dev (Vite proxy), leave VITE_API_URL unset so requests use relative paths.
 * - In production (Vercel), set VITE_API_URL to your Render backend URL.
 */
export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

/**
 * Wrapper around fetch that auto-logs out when the server
 * returns { expired: true } (token expired after 15 minutes).
 */
export async function apiFetch(url, options = {}) {
  const token = localStorage.getItem("token");
  const fullUrl = url.startsWith("http") ? url : `${API_BASE}${url}`;

  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(fullUrl, { ...options, headers });

  // If token expired, auto-logout and reload to landing page
  if (res.status === 401) {
    const data = await res.clone().json().catch(() => ({}));
    if (data.expired) {
      localStorage.clear();
      window.location.href = "/?session=expired";
      return res; // won't be used
    }
  }

  return res;
}
