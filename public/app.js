import { applySavedTheme, state, checkSession } from "./js/core/state.js";
import { initRouter, navigate } from "./js/core/router.js";
import { renderPublicHome } from "./js/pages/public-home.js";
import { renderPublicExplore } from "./js/pages/public-explore.js";
import { renderPublicFeatures } from "./js/pages/public-features.js";
import { renderPublicHow } from "./js/pages/public-how.js";
import { renderPublicAbout } from "./js/pages/public-about.js";
import { renderSignIn } from "./js/pages/public-auth.js";
import { renderOnboarding } from "./js/pages/onboarding.js";
import { renderDashOverview } from "./js/pages/dash-overview.js";
import { renderDashExplorer } from "./js/pages/dash-explorer.js";
import { renderDashVerify } from "./js/pages/dash-verify.js";
import { renderDashMyOpps } from "./js/pages/dash-my-opps.js";
import { renderDashResearchers } from "./js/pages/dash-researchers.js";
import { renderDashApplications } from "./js/pages/dash-applications.js";
import { renderDashStudio } from "./js/pages/dash-studio.js";
import { renderDashInterview } from "./js/pages/dash-interview.js";
import { renderDashProfile } from "./js/pages/dash-profile.js";
import { renderDashNotifications } from "./js/pages/dash-notifications.js";
import { renderDashOutreach } from "./js/pages/dash-outreach.js";
import { renderDashSettings } from "./js/pages/dash-settings.js";
import { renderDashHelp } from "./js/pages/dash-help.js";

const root = document.getElementById("app-root");

const ROUTES = {
  "/": renderPublicHome,
  "/explore": renderPublicExplore,
  "/features": renderPublicFeatures,
  "/how-it-works": renderPublicHow,
  "/about": renderPublicAbout,
  "/signin": renderSignIn,
  "/get-started": () => navigate("/signin"),
  "/onboarding": renderOnboarding,
  "/dashboard": renderDashOverview,
  "/dashboard/explore": renderDashExplorer,
  "/dashboard/verify": renderDashVerify,
  "/dashboard/my-opportunities": renderDashMyOpps,
  "/dashboard/researchers": renderDashResearchers,
  "/dashboard/applications": renderDashApplications,
  "/dashboard/application-studio": renderDashStudio,
  "/dashboard/interview-prep": renderDashInterview,
  "/dashboard/profile": renderDashProfile,
  "/dashboard/notifications": renderDashNotifications,
  "/dashboard/outreach": renderDashOutreach,
  "/dashboard/settings": renderDashSettings,
  "/dashboard/help": renderDashHelp
};

async function handleRoute(path) {
  const requiresAuth = path.startsWith("/dashboard") || path === "/onboarding";
  if (requiresAuth && !state.authChecked) {
    await checkSession();
  }
  if (requiresAuth && !state.signedIn) {
    sessionStorage.setItem("opp_radar_after_signin", path);
    return navigate("/signin");
  }

  const renderer = ROUTES[path] || renderPublicHome;
  renderer(root);
}

window.addEventListener("keydown", e => {
  if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
    const cmd = document.getElementById("dash-global-search") || document.getElementById("pub-q");
    if (cmd) {
      e.preventDefault();
      cmd.focus();
    }
  }
});

applySavedTheme();
initRouter(handleRoute);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
