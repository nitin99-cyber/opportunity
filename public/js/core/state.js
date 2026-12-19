import { api } from "./api.js";

const DEFAULT_EXPLORER = {
  q: "",
  region: "Worldwide",
  country: "ALL",
  institution_type: "ALL",
  category: "ALL",
  funding: "FULLY_FUNDED_PREFERRED",
  work_mode: "ALL",
  season: "Summer 2027",
  application_status: "ALL",
  eligibility: "ALL",
  verification: "ALL",
  sort: "score"
};

export const state = {
  route: "/",
  signedIn: false,
  authChecked: false,
  needsOwnerSetup: false,
  user: null,
  onboardingDone: localStorage.getItem("opp_radar_onboarding_done") === "1",
  sidebarCollapsed: localStorage.getItem("opp_radar_sidebar_collapsed") === "1",
  theme: localStorage.getItem("opp_radar_theme") || "light",
  profile: null,
  dashboard: null,
  explorerFilters: { ...DEFAULT_EXPLORER },
  publicFilters: {
    q: "",
    region: "Worldwide",
    country: "ALL",
    organization: "",
    category: "ALL",
    funding: "ALL",
    work_mode: "ALL",
    season: "ALL",
    application_status: "ALL",
    sort: "newest"
  },
  selectedStudioOppId: null
};

export function resetExplorerDefaults() {
  state.explorerFilters = { ...DEFAULT_EXPLORER };
}

export function setSignedIn(val, user = null) {
  state.signedIn = Boolean(val);
  state.user = val ? (user || state.user) : null;
  state.authChecked = true;
  state.profile = null;
  state.dashboard = null;
  state.selectedStudioOppId = null;
  if (!val) {
    state.explorerFilters = { ...DEFAULT_EXPLORER };
    try { sessionStorage.removeItem("opp_radar_byok"); } catch {}
  }
}

export async function checkSession() {
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    const data = await res.json();
    state.authChecked = true;
    state.needsOwnerSetup = Boolean(data.needsOwnerSetup);
    state.signedIn = Boolean(data.authenticated && data.user);
    state.user = data.user || null;
    return data;
  } catch {
    state.authChecked = true;
    state.signedIn = false;
    state.user = null;
    return { authenticated: false, user: null, needsOwnerSetup: false };
  }
}

export async function logoutSession() {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch {}
  setSignedIn(false, null);
}

export function setOnboardingDone(val) {
  state.onboardingDone = Boolean(val);
  localStorage.setItem("opp_radar_onboarding_done", state.onboardingDone ? "1" : "0");
}

export function setTheme(theme) {
  state.theme = theme === "dark" ? "dark" : "light";
  localStorage.setItem("opp_radar_theme", state.theme);
  document.documentElement.setAttribute("data-theme", state.theme);
}

export function applySavedTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
}

export async function refreshDashboardState() {
  const [dash, prof] = await Promise.all([
    api("/api/dashboard"),
    api("/api/profile")
  ]);
  state.dashboard = dash;
  state.profile = prof;
  return { dash, prof };
}

export function computeProfileCompletion(p) {
  if (!p) return 0;
  const checks = [
    Boolean(p.name && p.name !== "Student Researcher"),
    Boolean(p.degree),
    Boolean(p.branch),
    Boolean(p.institution),
    Boolean(p.skills && p.skills.trim().length > 3),
    Boolean(p.research_interests && p.research_interests.trim().length > 5),
    Boolean(p.preferred_locations),
    Boolean(p.target_season),
    Boolean((p.projects || []).length > 0 || p.coursework),
    Boolean(p.portfolio_links && (p.portfolio_links.github || p.portfolio_links.linkedin))
  ];
  const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return Math.max(20, score);
}
