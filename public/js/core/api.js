export async function api(url, opt = {}) {
  const byok = sessionStorage.getItem("opp_radar_byok") || "";
  const headers = {
    "Content-Type": "application/json",
    ...(byok ? { "X-User-AI-Key": byok } : {}),
    ...(opt.headers || {})
  };
  const res = await fetch(url, { credentials: "same-origin", ...opt, headers });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    if (res.status === 401 && !String(url).startsWith("/api/auth/") && location.pathname.startsWith("/dashboard")) {
      window.history.replaceState({}, "", "/signin");
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}
