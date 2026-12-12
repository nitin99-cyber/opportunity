import { state } from "./state.js";

let routeHandler = null;

export function normalizeRoute(hashOrPath) {
  let raw = String(hashOrPath || window.location.hash || "#/").replace(/^#/, "");
  if (!raw.startsWith("/")) raw = "/" + raw;
  return raw.split("?")[0] || "/";
}

export function navigate(path) {
  const target = path.startsWith("/") ? path : "/" + path;
  if (window.location.hash !== "#" + target) {
    window.location.hash = "#" + target;
  } else if (routeHandler) {
    routeHandler(target);
  }
}

export function initRouter(handler) {
  routeHandler = handler;
  const dispatch = () => {
    const path = normalizeRoute(window.location.hash);
    state.route = path;
    window.scrollTo({ top: 0, behavior: "smooth" });
    handler(path);
  };
  window.addEventListener("hashchange", dispatch);
  dispatch();
}
