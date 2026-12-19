import { esc, initialsFromName } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, logoutSession } from "../core/state.js";

const SIDEBAR_GROUPS = [
  {
    title: "MY WORKSPACE",
    items: [
      { path: "/dashboard", label: "Overview", icon: ICON.home() },
      { path: "/dashboard/explore", label: "Explore Opportunities", icon: ICON.compass(), badgeKey: "opps" },
      { path: "/dashboard/verify", label: "Verify Link & Photo", icon: ICON.shield() },
      { path: "/dashboard/my-opportunities", label: "My Opportunities", icon: ICON.bookmark(false), badgeKey: "saved" },
      { path: "/dashboard/researchers", label: "Researchers & Labs", icon: ICON.flask() }
    ]
  },
  {
    title: "APPLICATION MANAGEMENT",
    items: [
      { path: "/dashboard/outreach", label: "Startup Outreach", icon: ICON.send(), badgeKey: "outreach" },
      { path: "/dashboard/applications", label: "My Applications", icon: ICON.kanban(), badgeKey: "apps" },
      { path: "/dashboard/application-studio", label: "Application Studio", icon: ICON.sparkles() },
      { path: "/dashboard/interview-prep", label: "Interview Preparation", icon: ICON.mic() }
    ]
  },
  {
    title: "PERSONALIZATION",
    items: [
      { path: "/dashboard/profile", label: "My Profile", icon: ICON.user() },
      { path: "/dashboard/notifications", label: "Notifications", icon: ICON.bell(), badgeKey: "notifs" }
    ]
  },
  {
    title: "PREFERENCES",
    items: [
      { path: "/dashboard/settings", label: "Settings", icon: ICON.settings() },
      { path: "/dashboard/help", label: "Help & Support", icon: ICON.help() }
    ]
  }
];

const PAGE_LABELS = {
  "/dashboard": "Overview",
  "/dashboard/explore": "Opportunity Explorer",
  "/dashboard/verify": "Verify Link & Photo",
  "/dashboard/my-opportunities": "My Opportunities",
  "/dashboard/researchers": "Researchers & Labs",
  "/dashboard/outreach": "Weekly Startup Outreach",
  "/dashboard/applications": "My Applications",
  "/dashboard/application-studio": "Application Studio",
  "/dashboard/interview-prep": "Interview Preparation",
  "/dashboard/profile": "My Profile",
  "/dashboard/notifications": "Notifications",
  "/dashboard/settings": "Settings",
  "/dashboard/help": "Help & Support"
};

export function renderDashboardShell(activePath, contentHtml) {
  const stats = state.dashboard?.stats || {};
  const prof = state.profile || {};
  const badges = {
    opps: stats.opportunities ?? "",
    saved: stats.saved ?? "",
    apps: stats.applications ?? "",
    outreach: stats.outreachGoal ? `${stats.outreachSentThisWeek ?? 0}/${stats.outreachGoal}` : "",
    notifs: stats.activeReminders ?? ""
  };
  const currentLabel = PAGE_LABELS[activePath] || "Dashboard";
  const initials = initialsFromName(prof.name);

  return `
    <div class="app-shell">
      <div class="sidebar-mobile-backdrop" id="sidebar-backdrop"></div>

      <aside class="app-sidebar ${state.sidebarCollapsed ? "collapsed" : ""}" id="app-sidebar" aria-label="My Opportunity Radar Navigation">
        <div class="sidebar-head">
          <a href="#/dashboard" class="brand-link" data-dash-nav="/dashboard">
            <span class="brand-mark">${ICON.radar()}</span>
            <span class="brand-name">OpportunityRadar</span>
          </a>
        </div>

        <div class="sidebar-scroll">
          ${SIDEBAR_GROUPS.map(g => `
            <div>
              <div class="sidebar-group-title">${g.title}</div>
              <nav class="sidebar-nav">
                ${g.items.map(item => `
                  <button type="button"
                    class="sidebar-item ${activePath === item.path ? "active" : ""}"
                    data-dash-nav="${item.path}"
                    title="${esc(item.label)}">
                    ${item.icon}
                    <span class="nav-label">${esc(item.label)}</span>
                    ${item.badgeKey && badges[item.badgeKey] !== "" && badges[item.badgeKey] !== 0
                      ? `<span class="sidebar-badge">${badges[item.badgeKey]}</span>`
                      : ""}
                  </button>
                `).join("")}
              </nav>
            </div>
          `).join("")}
        </div>

        <div class="sidebar-foot">
          <button type="button" class="sidebar-item" id="dash-public-home" title="View Public Website">
            ${ICON.arrowRight()}
            <span class="nav-label sidebar-foot-text">Public Website</span>
          </button>
        </div>
      </aside>

      <div class="app-workspace">
        <header class="app-topbar">
          <div class="topbar-left">
            <button type="button" class="icon-btn" id="sidebar-collapse-btn" aria-label="Toggle sidebar">
              ${ICON.sidebar()}
            </button>
            <div class="breadcrumb-trail" aria-label="Breadcrumb">
              <span>My Opportunity Radar</span>
              <span>/</span>
              <strong>${esc(currentLabel)}</strong>
            </div>
          </div>

          <div class="topbar-right">
            <div class="input-icon-wrap global-cmd-wrap">
              <span class="input-icon">${ICON.search("sm")}</span>
              <input type="search" id="dash-global-search" class="input" style="padding-top:7px; padding-bottom:7px; font-size:13px;" placeholder="Jump search (/)…">
            </div>

            <button type="button" class="icon-btn" id="dash-bell-btn" aria-label="Notifications" title="Notifications">
              ${ICON.bell()}
              ${(stats.activeReminders || 0) > 0 ? `<span class="notif-dot"></span>` : ""}
            </button>

            <div class="user-menu-wrap">
              <button type="button" class="avatar-btn" id="dash-user-menu-btn" aria-expanded="false">
                <span class="avatar-circle">${esc(initials)}</span>
                <span class="hidden-xs">${esc((prof.name || "Student").split(" ")[0])}</span>
              </button>
              <div class="dropdown-menu hidden" id="dash-user-dropdown">
                <div style="padding:6px 12px; font-size:12px; color:var(--text-muted); border-bottom:1px solid var(--border-subtle); margin-bottom:4px;">
                  <strong>${esc(state.user?.name || (prof.name || "Student"))}</strong><br>
                  <span>${esc(state.user?.email || "")}</span>
                </div>
                <button type="button" class="dropdown-item" data-dash-nav="/dashboard/profile">${ICON.user("sm")} My Profile</button>
                <button type="button" class="dropdown-item" data-dash-nav="/dashboard/settings">${ICON.settings("sm")} Settings</button>
                <button type="button" class="dropdown-item" data-dash-nav="/onboarding">${ICON.sparkles("sm")} Re-run Onboarding</button>
                <hr style="border:none; border-top:1px solid var(--border-subtle); margin:4px 0;">
                <button type="button" class="dropdown-item" id="dash-signout-btn">${ICON.arrowRight("sm")} Sign Out</button>
              </div>
            </div>
          </div>
        </header>

        <main class="app-content" id="dash-main-content">${contentHtml}</main>
      </div>

      <!-- Mobile Bottom Thumb Bar (<= 820px) -->
      <nav class="mobile-bottom-nav" aria-label="Mobile Quick Navigation">
        <button type="button" class="mobile-nav-btn ${activePath === "/dashboard" ? "active" : ""}" data-dash-nav="/dashboard">
          ${ICON.home("sm")}<span>Home</span>
        </button>
        <button type="button" class="mobile-nav-btn ${activePath === "/dashboard/explore" ? "active" : ""}" data-dash-nav="/dashboard/explore">
          ${ICON.compass("sm")}<span>Explore</span>
        </button>
        <button type="button" class="mobile-nav-btn ${activePath === "/dashboard/outreach" ? "active" : ""}" data-dash-nav="/dashboard/outreach">
          ${ICON.send("sm")}<span>${badges.outreach || "Outreach"}</span>
        </button>
        <button type="button" class="mobile-nav-btn ${activePath === "/dashboard/applications" ? "active" : ""}" data-dash-nav="/dashboard/applications">
          ${ICON.kanban("sm")}<span>Apps</span>
        </button>
        <button type="button" class="mobile-nav-btn ${activePath === "/dashboard/notifications" ? "active" : ""}" data-dash-nav="/dashboard/notifications">
          ${ICON.bell("sm")}<span>Alerts</span>
        </button>
      </nav>
    </div>
  `;
}

export function bindDashboardShellEvents(root) {
  root.querySelectorAll("[data-dash-nav]").forEach(el => {
    el.onclick = e => {
      e.preventDefault();
      const target = el.getAttribute("data-dash-nav");
      root.querySelector("#app-sidebar")?.classList.remove("mobile-open");
      root.querySelector("#sidebar-backdrop")?.classList.remove("open");
      navigate(target);
    };
  });

  const collapseBtn = root.querySelector("#sidebar-collapse-btn");
  const sidebar = root.querySelector("#app-sidebar");
  const backdrop = root.querySelector("#sidebar-backdrop");
  if (collapseBtn && sidebar) {
    collapseBtn.onclick = () => {
      if (window.innerWidth <= 820) {
        sidebar.classList.toggle("mobile-open");
        backdrop?.classList.toggle("open");
      } else {
        state.sidebarCollapsed = !state.sidebarCollapsed;
        localStorage.setItem("opp_radar_sidebar_collapsed", state.sidebarCollapsed ? "1" : "0");
        sidebar.classList.toggle("collapsed", state.sidebarCollapsed);
      }
    };
  }
  if (backdrop && sidebar) {
    backdrop.onclick = () => {
      sidebar.classList.remove("mobile-open");
      backdrop.classList.remove("open");
    };
  }

  const bellBtn = root.querySelector("#dash-bell-btn");
  if (bellBtn) bellBtn.onclick = () => navigate("/dashboard/notifications");

  const pubHome = root.querySelector("#dash-public-home");
  if (pubHome) pubHome.onclick = () => navigate("/");

  const menuBtn = root.querySelector("#dash-user-menu-btn");
  const dropdown = root.querySelector("#dash-user-dropdown");
  if (menuBtn && dropdown) {
    menuBtn.onclick = e => {
      e.stopPropagation();
      const willOpen = dropdown.classList.contains("hidden");
      dropdown.classList.toggle("hidden", !willOpen);
      menuBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    };
    const closeHandler = e => {
      if (!root.contains(menuBtn)) {
        document.removeEventListener("click", closeHandler);
        return;
      }
      if (!dropdown.contains(e.target) && !menuBtn.contains(e.target)) {
        dropdown.classList.add("hidden");
        menuBtn.setAttribute("aria-expanded", "false");
      }
    };
    document.addEventListener("click", closeHandler);
  }

  const signOutBtn = root.querySelector("#dash-signout-btn");
  if (signOutBtn) {
    signOutBtn.onclick = async () => {
      await logoutSession();
      navigate("/signin");
    };
  }

  const globalSearch = root.querySelector("#dash-global-search");
  if (globalSearch) {
    globalSearch.onkeydown = e => {
      if (e.key === "Enter") {
        state.explorerFilters.q = globalSearch.value.trim();
        navigate("/dashboard/explore");
      }
    };
  }
}
