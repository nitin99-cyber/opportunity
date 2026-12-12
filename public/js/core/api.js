export async function api(url, opt = {}) {
  const byok = sessionStorage.getItem("opp_radar_byok") || "";
  const headers = {
    "Content-Type": "application/json",
    ...(byok ? { "X-User-AI-Key": byok } : {}),
    ...(opt.headers || {})
  };
  const res = await fetch(url, { ...opt, headers });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}
