const BASE = import.meta.env.VITE_API_BASE || "/api";
export const tokenStore = {
  get: () => localStorage.getItem("token"),
  set: (t) => localStorage.setItem("token", t),
  clear: () => localStorage.removeItem("token"),
};

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(tokenStore.get() ? { Authorization: `Bearer ${tokenStore.get()}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && tokenStore.get() && !path.startsWith("/auth/login")) {
    tokenStore.clear();
    window.location.assign("/login");
  }
  const contentType = res.headers.get("content-type") || "";
  const data = res.status === 204 || !contentType.includes("application/json")
    ? null
    : await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data && (data.detail || Object.values(data).flat().join(" "));
    throw new Error(msg || `Request failed (${res.status})`);
  }
  if (res.status !== 204 && !contentType.includes("application/json")) {
    throw new Error("The API returned a web page instead of JSON. Set VITE_API_BASE to your backend URL ending in /api, then redeploy.");
  }
  if (res.status !== 204 && data === null) {
    throw new Error("The API returned invalid JSON. Check the backend response and try again.");
  }
  return data;
}
