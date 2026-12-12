const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

// ==========================================
// MONOCHROME & LIVE ANIMATED SVG ICONS
// ==========================================
const ICON = {
  arrowRight: (cls = "") => `
    <svg class="svg-icon icon-arrow ${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4"/>
    </svg>`,
  chevronDown: (cls = "") => `
    <svg class="svg-icon icon-chevron ${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 6l4 4 4-4"/>
    </svg>`,
  search: () => `
    <svg class="svg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>
    </svg>`,
  bookmark: (filled = false) => `
    <svg class="svg-icon" viewBox="0 0 16 16" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3.5 2.5h9v11l-4.5-3-4.5 3v-11z"/>
    </svg>`,
  external: () => `
    <svg class="svg-icon sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 3.5h6.5V10M12.5 3.5L6.5 9.5M10.5 12.5h-7v-7"/>
    </svg>`,
  globe: () => `
    <svg class="svg-icon lg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5"/>
      <ellipse cx="10" cy="10" rx="3.5" ry="7.5"/>
      <line x1="2.5" y1="10" x2="17.5" y2="10"/>
    </svg>`,
  campus: () => `
    <svg class="svg-icon lg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 16.5h14M5 16.5V8.5M10 16.5V8.5M15 16.5V8.5M3 8.5L10 3.5l7 5H3z"/>
    </svg>`,
  ledger: () => `
    <svg class="svg-icon lg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="13" height="13" rx="2"/>
      <path d="M7 8.5h6M7 12h4"/>
    </svg>`,
  radarDial: () => `
    <svg class="radar-svg" viewBox="0 0 156 156" fill="none" aria-hidden="true">
      <circle cx="78" cy="78" r="72" stroke="#ebe8e4" stroke-width="1"/>
      <circle cx="78" cy="78" r="48" stroke="#ebe8e4" stroke-width="1"/>
      <circle cx="78" cy="78" r="24" stroke="#ebe8e4" stroke-width="1"/>
      <line x1="78" y1="6" x2="78" y2="150" stroke="#ebe8e4" stroke-width="1"/>
      <line x1="6" y1="78" x2="150" y2="78" stroke="#ebe8e4" stroke-width="1"/>
      <g class="radar-sweep-arm">
        <line x1="78" y1="78" x2="78" y2="8" stroke="#000000" stroke-width="1.25" stroke-linecap="round"/>
        <path d="M78 78 L78 8 A70 70 0 0 1 128 29 Z" fill="#000000" fill-opacity="0.04"/>
      </g>
      <circle class="radar-blip" cx="106" cy="46" r="3" fill="#000000"/>
      <circle class="radar-blip delay-1" cx="48" cy="60" r="2.5" fill="#44403b"/>
      <circle class="radar-blip delay-2" cx="96" cy="112" r="2.5" fill="#777169"/>
      <circle cx="78" cy="78" r="2.5" fill="#000000"/>
    </svg>`,
  radarLive: () => `
    <svg class="svg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/>
      <circle class="radar-ring" cx="8" cy="8" r="5"/>
      <circle class="radar-ring-2" cx="8" cy="8" r="5"/>
    </svg>`,
  clockLive: () => `
    <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/>
      <line class="clock-hand" x1="12" y1="12" x2="12" y2="7"/>
      <line x1="12" y1="12" x2="15.5" y2="12"/>
    </svg>`,
  spinnerLive: () => `
    <svg class="svg-icon icon-spin" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke-opacity="0.2"/>
      <path d="M14 8a6 6 0 0 0-6-6"/>
    </svg>`,
  upload: () => `
    <svg class="svg-icon lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/>
    </svg>`,
  plus: () => `
    <svg class="svg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
      <path d="M8 3v10M3 8h10"/>
    </svg>`,
  check: () => `
    <svg class="svg-icon sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-6.5"/>
    </svg>`,
  shield: () => `
    <svg class="svg-icon sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M8 1.5l5 2v4.3c0 3.1-2.1 5.4-5 6.7-2.9-1.3-5-3.6-5-6.7V3.5l5-2z"/>
    </svg>`
};

// ==========================================
// NETWORK & STATE HELPERS
// ==========================================
async function api(url, opt = {}) {
  const byok = sessionStorage.getItem("opp_radar_byok") || "";
  const headers = { "Content-Type": "application/json", ...(opt.headers || {}) };
  if (byok) headers["X-User-AI-Key"] = byok;
  const r = await fetch(url, { ...opt, headers });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d;
}

let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

let currentPage = "frontier";
let frontierTab = "search"; // search | verify | tracks | resume | deadlines
let lastExternalEval = null;
let evalImagePayload = null;
let frontierQuickFilter = {
  q: "",
  region: "Worldwide",
  funding: "FULLY_FUNDED_PREFERRED",
  season: "Summer 2027"
};
let activeTrackId = "global";

const DEFAULT_EXPLORER_FILTERS = {
  region: "Worldwide",
  institution_type: "ALL",
  category: "ALL",
  funding: "FULLY_FUNDED_PREFERRED",
  work_mode: "ALL",
  season: "Summer 2027",
  sort: "score",
  q: ""
};
let explorerFilters = { ...DEFAULT_EXPLORER_FILTERS };

// ==========================================
// NAVIGATION & GLOBAL ACTIONS
// ==========================================
function toggleMobileNav(forceClose = false) {
  const m = $("#mobile-nav");
  if (!m) return;
  if (forceClose) m.classList.add("hidden");
  else m.classList.toggle("hidden");
}

function initNav() {
  $$(".nav-link, .mobile-nav-link").forEach(btn => {
    btn.onclick = () => {
      toggleMobileNav(true);
      loadPage(btn.dataset.page);
    };
  });

  window.addEventListener("scroll", () => {
    const nav = $("#top-nav");
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 8);
  });

  const sweepIcon = $("#nav-sweep-icon");
  if (sweepIcon) sweepIcon.innerHTML = ICON.radarLive();
}

async function quickCheckSources() {
  try {
    toast("Verifying source health...");
    const res = await api("/api/jobs/run", {
      method: "POST",
      body: JSON.stringify({ job_type: "VERIFICATION" })
    });
    toast(res.summary || "Verification complete");
    loadPage(currentPage);
  } catch (err) {
    toast(err.message);
  }
}

async function quickDiscoveryRun() {
  const iconEl = $("#nav-sweep-icon");
  if (iconEl) iconEl.innerHTML = ICON.spinnerLive();
  try {
    toast("Searching IITs, NITs, IIITs & Govt portals...");
    const res = await api("/api/discovery/run", {
      method: "POST",
      body: JSON.stringify({ run_type: "SEARCH", autoIngest: true, ingestLimit: 12 })
    });
    toast(`Sweep complete — ${res.urlsFound} URLs, ${res.opportunitiesCreated} created / ${res.opportunitiesUpdated} updated`);
    loadPage(currentPage);
  } catch (err) {
    toast(err.message);
  } finally {
    if (iconEl) iconEl.innerHTML = ICON.radarLive();
  }
}

async function refreshGlobalBadges() {
  try {
    const [d, prof] = await Promise.all([
      api("/api/dashboard"),
      api("/api/profile")
    ]);
    if (d?.stats) {
      const oppsBadge = $("#nav-opps-badge");
      if (oppsBadge) oppsBadge.textContent = d.stats.opportunities;
      const remBadge = $("#footer-rem-count");
      if (remBadge) remBadge.textContent = d.stats.activeReminders || 0;
    }
    if (prof) {
      const pLabel = $("#nav-profile-label");
      if (pLabel) pLabel.textContent = `${prof.degree} · ${prof.branch.split(" ")[0]}`;
    }
  } catch {}
}

async function loadPage(name) {
  currentPage = name;
  const workspacePages = ["workspace", "saved", "deadlines", "sources", "discovery"];
  const activeNavKey = workspacePages.includes(name) ? "workspace" : name;

  $$(".nav-link, .mobile-nav-link").forEach(b => {
    b.classList.toggle("active", b.dataset.page === activeNavKey);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
  refreshGlobalBadges();

  const content = $("#content");
  if (name === "frontier" || name === "dashboard") return renderFrontier(content);
  if (name === "opportunities") return renderOpportunities(content);
  if (name === "researchers") return renderResearchers(content);
  if (name === "institutions") return renderInstitutions(content);
  if (name === "applications") return renderApplications(content);
  if (name === "profile") return renderProfile(content);
  if (workspacePages.includes(name)) {
    const subTab = name === "workspace" ? "saved" : name;
    return renderWorkspace(content, subTab);
  }
}

// ==========================================
// 1. FRONTIER LANDING & INSTANT SERVICE
// ==========================================
async function renderFrontier(container) {
  container.innerHTML = `<div class="empty-panel">Loading editorial index...</div>`;
  const [d, opps] = await Promise.all([
    api("/api/dashboard"),
    api("/api/opportunities?sort=score")
  ]);

  const trustMarks = [
    { name: "IIT Bombay", loc: "Mumbai" },
    { name: "IIT Delhi", loc: "New Delhi" },
    { name: "IIT Madras", loc: "Chennai" },
    { name: "IIT Kanpur", loc: "Kanpur" },
    { name: "IISc Bengaluru", loc: "Bengaluru" },
    { name: "CERN", loc: "Geneva" },
    { name: "ETH Zurich", loc: "Zurich" },
    { name: "ISRO", loc: "India" },
    { name: "DRDO", loc: "India" },
    { name: "CSIR", loc: "India" },
    { name: "TIFR", loc: "Mumbai" },
    { name: "Max Planck", loc: "Germany" }
  ];

  container.innerHTML = `
    <!-- Asymmetric Editorial Hero -->
    <section class="frontier-hero">
      <div class="hero-left">
        <h1 class="display-xl">Research openings, verified at the source.</h1>
        <div class="hero-actions">
          <button class="pill-btn filled" onclick="jumpToFrontierService('search')">
            <span>Explore openings</span>
            ${ICON.arrowRight()}
          </button>
          <button class="pill-btn outline" onclick="jumpToFrontierService('verify')">
            <span>${ICON.shield()} Verify any internship</span>
          </button>
          <button class="pill-btn outline" onclick="jumpToFrontierService('resume')">
            <span>Match my resume</span>
          </button>
        </div>
      </div>

      <div class="hero-right">
        <p class="body-copy">
          Direct internship and fellowship signals across 23 IITs, 31 NITs, 26 IIITs, national laboratories, and global research groups.
        </p>
        <div class="hero-metrics-inline">
          <div class="hero-metric-item">
            <strong>${d.stats.opportunities}</strong>
            <span>Tracked</span>
          </div>
          <div class="hero-metric-item">
            <strong>${d.stats.fullyFunded ?? 0}</strong>
            <span>Fully funded</span>
          </div>
          <div class="hero-metric-item">
            <strong>${d.stats.sourcesApproved}</strong>
            <span>Verified portals</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Tab Pills + Large Taupe Feature Showcase -->
    <section class="showcase-section" id="frontier-service">
      <div class="tab-pills-row">
        <div class="tab-pills-group" role="tablist">
          <button class="tab-pill ${frontierTab === 'search' ? 'active' : ''}" data-tab="search" onclick="switchFrontierTab('search')">
            <span class="tab-dot ink"></span>
            <span>Instant Search</span>
          </button>
          <button class="tab-pill ${frontierTab === 'verify' ? 'active' : ''}" data-tab="verify" onclick="switchFrontierTab('verify')">
            <span class="tab-dot"></span>
            <span>Verify &amp; Check Fit</span>
          </button>
          <button class="tab-pill ${frontierTab === 'tracks' ? 'active' : ''}" data-tab="tracks" onclick="switchFrontierTab('tracks')">
            <span class="tab-dot"></span>
            <span>Curated Tracks</span>
          </button>
          <button class="tab-pill ${frontierTab === 'resume' ? 'active' : ''}" data-tab="resume" onclick="switchFrontierTab('resume')">
            <span class="tab-dot"></span>
            <span>Resume Match</span>
          </button>
          <button class="tab-pill ${frontierTab === 'deadlines' ? 'active' : ''}" data-tab="deadlines" onclick="switchFrontierTab('deadlines')">
            <span class="tab-dot"></span>
            <span>Deadlines &amp; Saved</span>
          </button>
        </div>

        <button class="ghost-link" onclick="loadPage('opportunities')">
          <span>Full explorer</span>
          ${ICON.arrowRight()}
        </button>
      </div>

      <div class="large-feature-card" id="frontier-panel-body"></div>
    </section>

    <hr class="hairline-divider">

    <!-- Quiet Two-Column Editorial Bands -->
    <section class="editorial-two-col">
      <div class="taupe-card">
        <div class="section-bar">
          <div>
            <span class="caption-label">Faculty &amp; Labs</span>
            <h2 class="heading-sm" style="margin-top:6px;">Active research leads</h2>
          </div>
          <button class="pill-btn outline sm" onclick="loadPage('researchers')">
            <span>All ${d.stats.researchers}</span>
            ${ICON.arrowRight()}
          </button>
        </div>
        <div class="card-stack">
          ${(d.researcherLeads || []).slice(0, 3).map(r => `
            <div class="row-card" style="padding:14px 18px; box-shadow:none;">
              <div class="row-card-head">
                <div>
                  <div class="row-card-title">${esc(r.name)}</div>
                  <div class="row-card-sub">${esc(r.organization)} · ${esc(r.department || "Research")}</div>
                </div>
                <span class="tag-pill mono">${esc(r.signal_status.replace(/_/g, " "))}</span>
              </div>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="taupe-card">
        <div class="section-bar">
          <div>
            <span class="caption-label">Applications</span>
            <h2 class="heading-sm" style="margin-top:6px;">Submission pipeline</h2>
          </div>
          <button class="pill-btn outline sm" onclick="loadPage('applications')">
            <span>Open board</span>
            ${ICON.arrowRight()}
          </button>
        </div>
        <div class="metrics-5-grid" style="grid-template-columns: repeat(2, 1fr); gap:12px;">
          <div class="metric-cell" style="background:var(--surface-eggshell-canvas);">
            <span>Active applications</span>
            <strong>${d.stats.applications}</strong>
          </div>
          <div class="metric-cell" style="background:var(--surface-eggshell-canvas);">
            <span>Shortlisted</span>
            <strong>${d.stats.saved}</strong>
          </div>
          <div class="metric-cell" style="background:var(--surface-eggshell-canvas);">
            <span>Upcoming deadlines</span>
            <strong>${(d.upcomingDeadlines || []).length}</strong>
          </div>
          <div class="metric-cell" style="background:var(--surface-eggshell-canvas);">
            <span>Active reminders</span>
            <strong>${d.stats.activeReminders || 0}</strong>
          </div>
        </div>
        <div style="margin-top:16px; display:flex; gap:8px; flex-wrap:wrap;">
          <button class="pill-btn filled sm" onclick="loadPage('applications')">Manage applications</button>
          <button class="pill-btn outline sm" onclick="loadPage('saved')">View shortlist</button>
        </div>
      </div>
    </section>

    <hr class="hairline-divider">

    <!-- Low-Contrast Institution Trust Grid -->
    <section>
      <div class="section-bar">
        <h2 class="heading-sm">Tracked across official portals.</h2>
        <button class="pill-btn outline sm" onclick="loadPage('institutions')">
          <span>All institutions</span>
          ${ICON.arrowRight()}
        </button>
      </div>
      <div class="trust-grid">
        ${trustMarks.map(m => `
          <button class="trust-logo-btn" onclick="filterByOrg('${esc(m.name)}')">
            <span class="trust-logo-mark">${esc(m.name)}</span>
            <span class="trust-logo-loc">${esc(m.loc)}</span>
          </button>
        `).join("")}
      </div>
    </section>
  `;

  window.__frontierCache = { d, opps };
  renderFrontierPanel();
}

function jumpToFrontierService(tab) {
  frontierTab = tab;
  const el = $("#frontier-service");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  switchFrontierTab(tab);
}

function switchFrontierTab(tab) {
  frontierTab = tab;
  $$("#frontier-service .tab-pill").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  renderFrontierPanel();
}

function renderFrontierPanel() {
  const host = $("#frontier-panel-body");
  if (!host || !window.__frontierCache) return;
  const { d, opps } = window.__frontierCache;

  if (frontierTab === "search") {
    const filtered = filterFrontierOpps(opps);
    host.innerHTML = `
      <div class="frontier-console">
        <div class="console-left">
          <div class="search-bar-wrap">
            ${ICON.search()}
            <input type="text" id="frontier-q" placeholder="Search IIT, CERN, ML, systems, country..." value="${esc(frontierQuickFilter.q)}">
            ${frontierQuickFilter.q ? `<button class="ghost-link" style="padding:4px 8px;" onclick="setFrontierFilter('q', '')">Clear</button>` : ""}
          </div>

          <div class="quick-filter-pills">
            <button class="filter-pill ${frontierQuickFilter.region === 'Worldwide' ? 'active' : ''}" onclick="setFrontierFilter('region', 'Worldwide')">Worldwide</button>
            <button class="filter-pill ${frontierQuickFilter.region === 'India' ? 'active' : ''}" onclick="setFrontierFilter('region', 'India')">India</button>
            <button class="filter-pill ${frontierQuickFilter.region === 'Europe' ? 'active' : ''}" onclick="setFrontierFilter('region', 'Europe')">Europe</button>
            <button class="filter-pill ${frontierQuickFilter.funding === 'FULLY_FUNDED' ? 'active' : ''}" onclick="toggleFrontierFunding()">Fully Funded Only</button>
            <button class="filter-pill ${frontierQuickFilter.season === 'Summer 2027' ? 'active' : ''}" onclick="toggleFrontierSeason()">Summer 2027</button>
          </div>

          <div class="card-stack" id="frontier-results">
            ${filtered.length
              ? filtered.slice(0, 4).map(o => renderMinimalOppCard(o, { compact: true })).join("")
              : `<div class="empty-panel" style="background:var(--surface-eggshell-canvas);">No matching openings for this quick filter. <button class="ghost-link" onclick="resetFrontierQuick()">Reset filters</button></div>`
            }
          </div>

          ${filtered.length > 4 ? `
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:4px;">
              <span class="mono-meta">${filtered.length} matching opportunities</span>
              <button class="pill-btn outline sm" onclick="openFilteredExplorer()">
                <span>See all ${filtered.length}</span>
                ${ICON.arrowRight()}
              </button>
            </div>
          ` : ""}
        </div>

        <!-- Hairline Geometric Radar Panel -->
        <div class="radar-panel">
          <div class="radar-dial-wrap" onclick="switchFrontierTab('tracks')" title="Explore curated tracks">
            ${ICON.radarDial()}
          </div>
          <div class="radar-caption">
            <strong>Live Index Radar</strong>
            <span>${opps.length} openings · ${d.stats.sourcesApproved} sources</span>
          </div>
          <div style="width:100%; border-top:1px solid var(--color-stone); padding-top:14px; display:flex; justify-content:space-between; align-items:center;">
            <span class="body-sm">Instant match filter</span>
            <button class="pill-btn filled xs" onclick="quickDiscoveryRun()">Refresh index</button>
          </div>
        </div>
      </div>
    `;

    const qInput = $("#frontier-q");
    if (qInput) {
      qInput.oninput = e => {
        frontierQuickFilter.q = e.target.value;
        updateFrontierSearchResults();
      };
    }
    return;
  }

  if (frontierTab === "verify") {
    host.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:var(--spacing-20);">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
          <div>
            <h3 class="heading-sm">Verify &amp; evaluate any third-party internship</h3>
            <p class="body-sm" style="margin-top:4px;">
              Upload a screenshot/poster, paste an external URL, or paste a WhatsApp/LinkedIn description. The engine verifies authenticity, looks up official portal details, compares against your saved profile, and advises if it is suitable.
            </p>
          </div>
          ${lastExternalEval ? `<button class="pill-btn outline sm" onclick="clearExternalEval()">New check</button>` : ""}
        </div>

        <form id="external-eval-form" class="form-grid" style="background:var(--surface-eggshell-canvas); border:1px solid var(--color-stone); border-radius:var(--radius-lg); padding:18px;">
          <div class="form-field full">
            <label>Third-Party or Portal Link (Optional)</label>
            <input type="url" id="eval-url" class="input-field" placeholder="https://... (LinkedIn, Unstop, blog post, or .ac.in / .gov.in portal)">
          </div>

          <div class="form-field full">
            <label>Internship Description / Caption / Post Text (Optional)</label>
            <textarea id="eval-desc" class="textarea-field" style="min-height:96px;" placeholder="Paste the full internship notice, forwarded message, eligibility, stipend, or deadline..."></textarea>
          </div>

          <div class="form-field full">
            <label>Upload Screenshot / Flyer Image (Optional — PNG, JPG, WEBP)</label>
            <div class="dropzone-editorial" id="eval-dropzone" onclick="$('#eval-image-input').click()" style="padding:18px;">
              <div style="margin-bottom:6px; color:var(--color-ink);">${ICON.upload()}</div>
              <div style="font-size:14px; font-weight:500; color:var(--color-ink);">Drop screenshot or click to upload poster</div>
              <div class="body-sm" style="margin-top:2px;">Tip: Include a caption or link if available for instant cross-verification</div>
              <input type="file" id="eval-image-input" accept="image/png,image/jpeg,image/webp,image/*" style="display:none">
            </div>
            <div id="eval-image-preview-wrap" style="margin-top:10px; display:${evalImagePayload ? "flex" : "none"}; align-items:center; gap:12px;">
              ${evalImagePayload ? `<img src="${evalImagePayload.dataUrl}" class="eval-image-preview" alt="Uploaded internship poster">` : ""}
              ${evalImagePayload ? `<button type="button" class="pill-btn outline xs" onclick="clearEvalImage()">Remove image</button>` : ""}
            </div>
          </div>

          <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:10px; align-items:center;">
            <span class="body-sm" id="eval-loading-msg" style="display:none; align-items:center; gap:6px;">${ICON.spinnerLive()} Verifying source &amp; comparing with your profile...</span>
            <button type="submit" class="pill-btn filled sm" id="eval-submit-btn">
              <span>${ICON.shield()} Verify &amp; check suitability</span>
            </button>
          </div>
        </form>

        <div id="eval-result-host">${lastExternalEval ? renderExternalEvalReport(lastExternalEval) : ""}</div>
      </div>
    `;

    bindEvalDropzone();
    $("#external-eval-form").onsubmit = submitExternalInternshipCheck;
    return;
  }

  if (frontierTab === "tracks") {
    const tracks = [
      { id: "india", title: "India · IITs & Labs", sub: "23 IITs & Govt Centers", icon: ICON.campus(), filter: { region: "India", funding: "ALL" } },
      { id: "global", title: "Global · Summer 2027", sub: "CERN, ETH, MIT, Max Planck", icon: ICON.globe(), filter: { region: "Worldwide", season: "Summer 2027" } },
      { id: "funded", title: "Fully Funded", sub: "Stipend, travel & housing", icon: ICON.ledger(), filter: { funding: "FULLY_FUNDED" } }
    ];

    const matchTrack = (t, o) => {
      if (t.filter.region && t.filter.region !== "Worldwide" && o.region !== t.filter.region) return false;
      if (t.filter.season && o.season !== t.filter.season) return false;
      if (t.filter.funding === "FULLY_FUNDED" && o.funding_classification !== "FULLY_FUNDED") return false;
      return true;
    };

    const selected = tracks.find(t => t.id === activeTrackId) || tracks[1];
    const trackOpps = opps.filter(o => matchTrack(selected, o));

    host.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:var(--spacing-24);">
        <div class="track-trio">
          ${tracks.map(t => {
            const count = opps.filter(o => matchTrack(t, o)).length;
            return `
              <button class="track-card ${activeTrackId === t.id ? 'active' : ''}" onclick="selectTrack('${t.id}')">
                <div class="track-card-top">
                  <div class="track-icon-plate">${t.icon}</div>
                  <span class="tag-pill mono">${count} openings</span>
                </div>
                <div>
                  <strong>${esc(t.title)}</strong>
                  <span class="track-sub">${esc(t.sub)}</span>
                </div>
              </button>
            `;
          }).join("")}
        </div>

        <div style="border-top:1px solid var(--color-stone); padding-top:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span class="mono-meta">${esc(selected.title)} — ${trackOpps.length} matches</span>
            <button class="ghost-link" onclick="loadPage('opportunities')">Open explorer ${ICON.arrowRight()}</button>
          </div>
          <div class="card-stack">
            ${trackOpps.slice(0, 3).map(o => renderMinimalOppCard(o, { compact: true })).join("")}
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (frontierTab === "resume") {
    host.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:var(--spacing-20);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <h3 class="heading-sm">Auto-calibrate matches from your resume</h3>
            <p class="body-sm" style="margin-top:4px;">Drop a PDF or paste plain text to extract skills, CGPA, and research focus immediately.</p>
          </div>
          <button class="pill-btn outline sm" onclick="togglePasteResume('frontier-paste-box')">Paste raw text</button>
        </div>

        <div class="dropzone-editorial" id="frontier-dropzone" onclick="$('#frontier-resume-input').click()">
          <div style="margin-bottom:8px; color:var(--color-ink);">${ICON.upload()}</div>
          <div style="font-size:15px; font-weight:500; color:var(--color-ink);">Drop PDF or click to browse</div>
          <div class="body-sm" style="margin-top:4px;">Local parsing · Immediately updates opportunity scores</div>
          <input type="file" id="frontier-resume-input" accept=".pdf,application/pdf,.txt,text/plain" style="display:none">
        </div>

        <div id="frontier-paste-box" style="display:none;">
          <textarea id="frontier-paste-text" class="textarea-field" placeholder="Paste resume text..."></textarea>
          <div style="margin-top:10px; display:flex; justify-content:flex-end;">
            <button class="pill-btn filled sm" onclick="submitPastedResume('frontier-paste-text', 'frontier-resume-status')">Extract &amp; calibrate</button>
          </div>
        </div>

        <div id="frontier-resume-status" style="display:none;"></div>
      </div>
    `;

    bindDropzone("frontier-dropzone", "frontier-resume-input", "frontier-resume-status");
    return;
  }

  if (frontierTab === "deadlines") {
    const deadlines = d.upcomingDeadlines || [];
    const reminders = d.reminders || [];
    host.innerHTML = `
      <div class="editorial-two-col">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span class="caption-label">Upcoming Deadlines</span>
            <button class="ghost-link" onclick="loadPage('deadlines')">All ${ICON.arrowRight()}</button>
          </div>
          <div class="card-stack">
            ${deadlines.length ? deadlines.slice(0, 4).map(o => `
              <div class="row-card" style="padding:14px 18px; box-shadow:none;">
                <div class="row-card-head">
                  <div>
                    <div class="row-card-title">${esc(o.title)}</div>
                    <div class="row-card-sub">${esc(o.organization)}</div>
                  </div>
                  <span class="tag-pill mono">${ICON.clockLive()} ${esc(o.deadline)}</span>
                </div>
              </div>
            `).join("") : `<div class="empty-panel" style="background:var(--surface-eggshell-canvas);">No immediate deadlines.</div>`}
          </div>
        </div>

        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span class="caption-label">Active Reminders</span>
            <button class="ghost-link" onclick="loadPage('saved')">Shortlist (${d.stats.saved}) ${ICON.arrowRight()}</button>
          </div>
          <div class="card-stack">
            ${reminders.length ? reminders.slice(0, 4).map(r => `
              <div class="row-card" style="padding:14px 18px; box-shadow:none;">
                <div class="row-card-head">
                  <div>
                    <div class="row-card-title">${esc(r.title)}</div>
                    <div class="row-card-sub mono-inline">Due ${esc(r.due_date)}</div>
                  </div>
                  <button class="pill-btn outline xs" onclick="dismissReminder(${r.id})">Dismiss</button>
                </div>
              </div>
            `).join("") : `<div class="empty-panel" style="background:var(--surface-eggshell-canvas);">No active reminders.</div>`}
          </div>
        </div>
      </div>
    `;
  }
}

function selectTrack(id) {
  activeTrackId = id;
  renderFrontierPanel();
}

function filterFrontierOpps(opps) {
  return opps.filter(o => {
    if (frontierQuickFilter.region !== "Worldwide" && o.region !== frontierQuickFilter.region) return false;
    if (frontierQuickFilter.funding === "FULLY_FUNDED" && o.funding_classification !== "FULLY_FUNDED") return false;
    if (frontierQuickFilter.season !== "ALL" && o.season && o.season !== frontierQuickFilter.season) return false;
    if (frontierQuickFilter.q) {
      const q = frontierQuickFilter.q.toLowerCase();
      const hay = `${o.title} ${o.organization} ${o.location || ""} ${o.skills_required || ""} ${o.department || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateFrontierSearchResults() {
  const resultsEl = $("#frontier-results");
  if (!resultsEl || !window.__frontierCache) return;
  const filtered = filterFrontierOpps(window.__frontierCache.opps);
  resultsEl.innerHTML = filtered.length
    ? filtered.slice(0, 4).map(o => renderMinimalOppCard(o, { compact: true })).join("")
    : `<div class="empty-panel" style="background:var(--surface-eggshell-canvas);">No matching openings. <button class="ghost-link" onclick="resetFrontierQuick()">Reset</button></div>`;
}

function setFrontierFilter(key, val) {
  frontierQuickFilter[key] = val;
  renderFrontierPanel();
}

function toggleFrontierFunding() {
  frontierQuickFilter.funding = frontierQuickFilter.funding === "FULLY_FUNDED" ? "FULLY_FUNDED_PREFERRED" : "FULLY_FUNDED";
  renderFrontierPanel();
}

function toggleFrontierSeason() {
  frontierQuickFilter.season = frontierQuickFilter.season === "Summer 2027" ? "ALL" : "Summer 2027";
  renderFrontierPanel();
}

function resetFrontierQuick() {
  frontierQuickFilter = { q: "", region: "Worldwide", funding: "FULLY_FUNDED_PREFERRED", season: "Summer 2027" };
  renderFrontierPanel();
}

function openFilteredExplorer() {
  explorerFilters = {
    ...DEFAULT_EXPLORER_FILTERS,
    q: frontierQuickFilter.q,
    region: frontierQuickFilter.region,
    funding: frontierQuickFilter.funding,
    season: frontierQuickFilter.season
  };
  loadPage("opportunities");
}

// ==========================================
// EXTERNAL INTERNSHIP VERIFIER & EVALUATOR HELPERS
// ==========================================
function bindEvalDropzone() {
  const zone = $("#eval-dropzone");
  const input = $("#eval-image-input");
  if (!zone || !input) return;

  zone.ondragover = e => { e.preventDefault(); zone.classList.add("dragover"); };
  zone.ondragleave = () => zone.classList.remove("dragover");
  zone.ondrop = e => {
    e.preventDefault();
    zone.classList.remove("dragover");
    if (e.dataTransfer.files?.[0]) handleEvalImageFile(e.dataTransfer.files[0]);
  };
  input.onchange = e => {
    if (e.target.files?.[0]) handleEvalImageFile(e.target.files[0]);
  };
}

function handleEvalImageFile(file) {
  if (!file.type.startsWith("image/")) {
    return toast("Please upload a valid PNG, JPEG, or WEBP image.");
  }
  const reader = new FileReader();
  reader.onload = () => {
    evalImagePayload = {
      name: file.name,
      mimeType: file.type || "image/png",
      dataUrl: reader.result
    };
    const wrap = $("#eval-image-preview-wrap");
    if (wrap) {
      wrap.style.display = "flex";
      wrap.innerHTML = `
        <img src="${evalImagePayload.dataUrl}" class="eval-image-preview" alt="Uploaded internship poster">
        <button type="button" class="pill-btn outline xs" onclick="clearEvalImage()">Remove (${esc(file.name)})</button>
      `;
    }
  };
  reader.readAsDataURL(file);
}

function clearEvalImage() {
  evalImagePayload = null;
  const wrap = $("#eval-image-preview-wrap");
  if (wrap) { wrap.style.display = "none"; wrap.innerHTML = ""; }
  const input = $("#eval-image-input");
  if (input) input.value = "";
}

function clearExternalEval() {
  lastExternalEval = null;
  clearEvalImage();
  renderFrontierPanel();
}

async function submitExternalInternshipCheck(e) {
  e.preventDefault();
  const url = ($("#eval-url")?.value || "").trim();
  const description = ($("#eval-desc")?.value || "").trim();
  const imageBase64 = evalImagePayload ? evalImagePayload.dataUrl : "";
  const imageMimeType = evalImagePayload ? evalImagePayload.mimeType : "image/png";

  if (!url && !description && !imageBase64) {
    return toast("Provide an image, link, or description to verify.");
  }

  const loading = $("#eval-loading-msg");
  const btn = $("#eval-submit-btn");
  if (loading) loading.style.display = "inline-flex";
  if (btn) btn.disabled = true;

  try {
    const byok = sessionStorage.getItem("opp_radar_byok") || "";
    const reqHeaders = { "Content-Type": "application/json" };
    if (byok) reqHeaders["X-User-AI-Key"] = byok;
    const res = await fetch("/api/evaluate-internship", {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify({ url, description, imageBase64, imageMimeType })
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.needs_manual_text) {
        const host = $("#eval-result-host");
        if (host) host.innerHTML = `<div class="verdict-banner tone-amber"><div><strong>Vision OCR needs text fallback</strong><p class="body-sm" style="margin-top:4px;">${esc(data.error)}</p></div></div>`;
        return;
      }
      throw new Error(data.error || "Verification failed");
    }
    lastExternalEval = data;
    const host = $("#eval-result-host");
    if (host) host.innerHTML = renderExternalEvalReport(data);
    toast(`Verification complete: ${data.recommendation.verdict.replace(/_/g, " ")}`);
  } catch (err) {
    toast(err.message);
  } finally {
    if (loading) loading.style.display = "none";
    if (btn) btn.disabled = false;
  }
}

async function saveEvaluatedOpportunity() {
  if (!lastExternalEval || !lastExternalEval.extracted) return;
  try {
    await api("/api/opportunities", {
      method: "POST",
      body: JSON.stringify(lastExternalEval.extracted)
    });
    toast("Saved opportunity to your Explorer catalog!");
    refreshGlobalBadges();
  } catch (err) {
    toast(err.message);
  }
}

function renderExternalEvalReport(r) {
  const o = r.extracted || {};
  const ver = r.verification || {};
  const rec = r.recommendation || {};
  const comp = r.comparison || {};
  const elig = r.eligibility || {};
  const prof = r.profile_snapshot || {};

  const statusDot = s => {
    const cls = s === "MATCH" ? "match" : s === "MISMATCH" ? "mismatch" : "review";
    return `<span class="status-dot ${cls}">${esc(s)}</span>`;
  };

  return `
    <div style="display:flex; flex-direction:column; gap:16px; margin-top:6px;">
      <!-- 1. Suitability Verdict Banner -->
      <div class="verdict-banner tone-${esc(rec.tone || "amber")}">
        <div style="flex:1; min-width:240px;">
          <span class="caption-label">Suitability Verdict</span>
          <h4 style="font-size:18px; font-weight:600; margin-top:4px; color:var(--color-ink);">${esc(rec.label)}</h4>
          <p class="body-sm" style="margin-top:6px; color:var(--color-graphite);">${esc(rec.summary)}</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="pill-btn filled xs" onclick="saveEvaluatedOpportunity()">${ICON.plus()} Save to Explorer</button>
          ${ver.official_counterpart?.url ? `<a class="pill-btn outline xs" href="${esc(ver.official_counterpart.url)}" target="_blank" rel="noopener">Official Portal ${ICON.external()}</a>` : ""}
        </div>
      </div>

      <!-- 2. 5 Metrics Summary -->
      <div class="metrics-5-grid">
        <div class="metric-cell">
          <span>Overall Fit</span>
          <strong>${comp.scores?.overall_match ?? 0}%</strong>
        </div>
        <div class="metric-cell">
          <span>Relevance</span>
          <strong>${comp.scores?.relevance ?? 0}%</strong>
        </div>
        <div class="metric-cell">
          <span>Eligibility</span>
          <strong>${esc(formatEnum(elig.status || "UNKNOWN"))}</strong>
        </div>
        <div class="metric-cell">
          <span>Funding Score</span>
          <strong>${comp.scores?.funding ?? 0}/100</strong>
        </div>
        <div class="metric-cell">
          <span>Source Trust</span>
          <strong>${ver.authenticity_score ?? 0}% (${ver.is_official ? "Official" : "3rd Party"})</strong>
        </div>
      </div>

      <!-- 3. Authenticity Verification, Red Flags & Official Lookup -->
      <div class="row-card" style="padding:16px 18px; box-shadow:none;">
        <span class="caption-label">Source Verification &amp; Detail Lookup</span>
        <div class="body-sm" style="margin-top:6px;">
          <strong>Domain Check:</strong> ${esc(ver.reasoning || "")}
        </div>
        ${ver.ocr_source ? `
          <div class="body-sm" style="margin-top:6px;">
            <strong>Image OCR Engine:</strong> <span class="tag-pill">${esc(ver.ocr_source)}</span>
            ${ver.ocr_text_preview ? `<span class="body-sm" style="color:var(--color-muted); display:block; margin-top:4px;">OCR Read: &ldquo;${esc(ver.ocr_text_preview)}${ver.ocr_text_preview.length >= 320 ? "..." : ""}&rdquo;</span>` : ""}
          </div>
        ` : ""}
        ${ver.image_ocr_warning ? `
          <div class="body-sm" style="margin-top:6px; color:#92400e;">
            <strong>OCR Note:</strong> ${esc(ver.image_ocr_warning)}
          </div>
        ` : ""}
        ${ver.official_counterpart ? `
          <div class="body-sm" style="margin-top:6px;">
            <strong>Official Counterpart Found (${esc(ver.official_counterpart.source)}):</strong>
            <a href="${esc(ver.official_counterpart.url)}" target="_blank" rel="noopener" style="text-decoration:underline; color:var(--color-violet-spark);">
              ${esc(ver.official_counterpart.url)} ${ICON.external()}
            </a>
          </div>
        ` : ""}
        ${ver.red_flags && ver.red_flags.length > 0 ? `
          <div style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">
            ${ver.red_flags.map(f => `
              <div style="background:#fee2e2; color:#991b1b; padding:8px 12px; border-radius:6px; font-size:12px;">
                <strong>[${esc(f.severity)} RISK]</strong> ${esc(f.message)}
              </div>
            `).join("")}
          </div>
        ` : `<div class="body-sm" style="margin-top:6px; color:#166534;">${ICON.check()} No fee-for-internship or scam red flags detected.</div>`}
        ${ver.missing_details && ver.missing_details.length > 0 ? `
          <div class="body-sm" style="margin-top:6px; color:#92400e;">
            <strong>Missing Necessary Details:</strong> ${esc(ver.missing_details.join(" · "))}
          </div>
        ` : ""}
      </div>

      <!-- 4. Complete Extracted Internship Details -->
      <div class="row-card" style="padding:16px 18px; box-shadow:none;">
        <span class="caption-label">Complete Extracted Details</span>
        <h4 style="font-size:16px; font-weight:600; margin:6px 0 4px;">${esc(o.title || "Untitled Opportunity")}</h4>
        <div class="body-sm" style="margin-bottom:12px;">
          <strong>${esc(o.organization || "Unknown Org")}</strong>
          ${o.institution_type && o.institution_type !== "OTHER" ? `<span class="tag-pill mono">${esc(o.institution_type)}</span>` : ""}
          &middot; ${esc(o.location || o.country || "India")} &middot; ${esc(formatEnum(o.work_mode || "ON_SITE"))} &middot; ${esc(o.season || "Summer 2027")}
        </div>
        <div class="compare-grid">
          <div class="compare-cell"><strong>Funding:</strong> ${esc(formatFundingShort(o.funding_classification))} ${o.stipend_amount ? `(${esc(o.stipend_amount)})` : ""}</div>
          <div class="compare-cell"><strong>Deadline:</strong> ${esc(o.deadline || "Not stated")} ${o.is_predicted_date ? "(Projected cycle)" : ""}</div>
          <div class="compare-cell"><strong>Duration:</strong> ${esc(o.duration || "Not stated")}</div>
          <div class="compare-cell"><strong>Required Skills:</strong> ${esc(o.skills_required || "General computing")}</div>
        </div>
        ${o.eligibility ? `<p class="body-sm" style="margin-top:10px;"><strong>Eligibility Statement:</strong> ${esc(o.eligibility)}</p>` : ""}
      </div>

      <!-- 5. Comparison Against Your Saved Profile -->
      <div class="row-card" style="padding:16px 18px; box-shadow:none;">
        <span class="caption-label">Comparison With Your Saved Profile (${esc(prof.degree || "B.Tech")} ${esc(prof.branch || "")}, Year ${prof.current_year || 2}, CGPA ${prof.cgpa || "8.5"})</span>
        <div class="compare-grid" style="margin-top:10px;">
          <div class="compare-cell">
            <div class="compare-cell-head"><strong>Degree</strong> ${statusDot(comp.degree_check?.status)}</div>
            <div class="body-sm">Yours: ${esc(comp.degree_check?.user_value)}<br>Req: ${esc(comp.degree_check?.required)}</div>
          </div>
          <div class="compare-cell">
            <div class="compare-cell-head"><strong>Branch / Discipline</strong> ${statusDot(comp.branch_check?.status)}</div>
            <div class="body-sm">Yours: ${esc(comp.branch_check?.user_value)}<br>Req: ${esc(comp.branch_check?.required)}</div>
          </div>
          <div class="compare-cell">
            <div class="compare-cell-head"><strong>Year of Study</strong> ${statusDot(comp.year_check?.status)}</div>
            <div class="body-sm">Yours: ${esc(comp.year_check?.user_value)}<br>Req: ${esc(comp.year_check?.required)}</div>
          </div>
          <div class="compare-cell">
            <div class="compare-cell-head"><strong>CGPA Cutoff</strong> ${statusDot(comp.cgpa_check?.status)}</div>
            <div class="body-sm">Yours: ${esc(comp.cgpa_check?.user_value)}<br>Req: ${esc(comp.cgpa_check?.required)}</div>
          </div>
          <div class="compare-cell">
            <div class="compare-cell-head"><strong>Funding Fit</strong> ${statusDot(comp.funding_check?.status)}</div>
            <div class="body-sm">Pref: ${esc(formatEnum(comp.funding_check?.user_preference))}<br>Opp: ${esc(comp.funding_check?.opportunity_funding)}</div>
          </div>
          <div class="compare-cell">
            <div class="compare-cell-head"><strong>Location &amp; Mode</strong> ${statusDot(comp.location_mode_check?.status)}</div>
            <div class="body-sm">${esc(comp.location_mode_check?.opportunity_location)}</div>
          </div>
        </div>

        <div style="margin-top:12px; display:flex; flex-direction:column; gap:6px; font-size:13px;">
          <div><strong>Matched Skills:</strong> ${comp.matched_skills?.length ? comp.matched_skills.map(s => `<span class="tag-pill">${esc(s)}</span>`).join(" ") : "<span class='body-sm'>No exact overlap found — highlight transferable coursework</span>"}</div>
          ${comp.missing_skills?.length ? `<div><strong>Skills to Prepare:</strong> ${comp.missing_skills.map(s => `<span class="tag-pill mono">${esc(s)}</span>`).join(" ")}</div>` : ""}
        </div>

        ${rec.action_items?.length ? `
          <div style="margin-top:12px; border-top:1px solid var(--color-stone); padding-top:10px;">
            <span class="caption-label">Recommended Next Steps</span>
            <ul style="margin:6px 0 0 18px; font-size:13px; color:var(--color-graphite);">
              ${rec.action_items.map(a => `<li>${esc(a)}</li>`).join("")}
            </ul>
          </div>
        ` : ""}
      </div>
    </div>
  `;
}

// ==========================================
// MINIMAL EDITORIAL OPPORTUNITY CARD + INLINE ACCORDION
// ==========================================
function renderMinimalOppCard(o, opts = {}) {
  const uid = `opp-${opts.compact ? "f" : "e"}-${o.id}`;
  const fundingText = formatFundingShort(o.funding_classification);
  const deadlineText = o.is_predicted_date
    ? `Projected · ${o.deadline || "TBA"}`
    : (o.deadline || "Rolling");

  return `
    <article class="row-card" id="${uid}">
      <div class="row-card-head">
        <div style="flex:1; min-width:0;">
          <div class="row-card-title">${esc(o.title)}</div>
          <div class="row-card-sub">
            ${esc(o.organization)} · ${esc(o.location || o.country || o.region || "Worldwide")}
          </div>

          <div class="row-card-meta">
            <span class="tag-pill ink mono">${o.match_score}% match</span>
            ${o.application_status === "CLOSED" || o.verification_status === "STALE" ? `<span class="tag-pill mono" style="background:#fee2e2; color:#991b1b;">Closed · ${esc(o.season || "Expired")}</span>` : ""}
            <span class="tag-pill">${esc(fundingText)}</span>
            <span class="tag-pill mono">${esc(deadlineText)}</span>
            ${o.eligibility_status ? `<span class="tag-pill">${esc(formatEnum(o.eligibility_status))}</span>` : ""}
            ${!opts.compact && o.verification_status ? `<span class="tag-pill">${ICON.shield()} ${esc(formatEnum(o.verification_status))}</span>` : ""}
          </div>
        </div>

        <div class="row-card-actions">
          <button class="pill-btn outline xs" onclick="toggleSaveOpp(${o.id}, ${o.saved ? 0 : 1})" title="${o.saved ? 'Remove from saved' : 'Save opening'}">
            ${ICON.bookmark(!!o.saved)}
            <span>${o.saved ? "Saved" : "Save"}</span>
          </button>

          <button class="pill-btn outline xs" id="${uid}-toggle" onclick="toggleOppDrawer(${o.id}, '${uid}')">
            <span>Inspect</span>
            ${ICON.chevronDown()}
          </button>

          ${o.official_url ? `
            <a class="pill-btn filled xs" href="${esc(o.official_url)}" target="_blank" rel="noopener">
              <span>Portal</span>
              ${ICON.external()}
            </a>
          ` : ""}
        </div>
      </div>

      <!-- Inline Expandable Drawer (Zero Modal!) -->
      <div class="inline-drawer" id="${uid}-drawer">
        <div class="inline-drawer-inner">
          <div class="inline-drawer-body" id="${uid}-body"></div>
        </div>
      </div>
    </article>
  `;
}

async function toggleOppDrawer(oppId, uid) {
  const drawer = $(`#${uid}-drawer`);
  const toggleBtn = $(`#${uid}-toggle`);
  const body = $(`#${uid}-body`);
  if (!drawer || !body) return;

  const isOpen = drawer.classList.contains("open");
  if (isOpen) {
    drawer.classList.remove("open");
    toggleBtn?.classList.remove("is-open");
    return;
  }

  drawer.classList.add("open");
  toggleBtn?.classList.add("is-open");

  if (body.dataset.loaded === "1") return;
  body.innerHTML = `<div class="body-sm" style="display:flex; align-items:center; gap:8px;">${ICON.spinnerLive()} Loading verified evidence...</div>`;

  try {
    const o = await api("/api/opportunities/" + oppId);
    const comps = o.funding_components || [];
    const app = o.application;
    const fundPct = o.funding_score
      ? (o.funding_score <= 1 ? Math.round(o.funding_score * 100) : Math.round(o.funding_score))
      : 0;

    body.innerHTML = `
      ${o.description ? `<p class="body-sm" style="color:var(--color-graphite);">${esc(o.description)}</p>` : ""}

      <div class="metrics-5-grid">
        <div class="metric-cell">
          <span>Relevance</span>
          <strong>${o.relevance_score || o.match_score}%</strong>
        </div>
        <div class="metric-cell">
          <span>Eligibility</span>
          <strong>${esc(formatEnum(o.eligibility_status || "UNKNOWN"))}</strong>
        </div>
        <div class="metric-cell">
          <span>Funding</span>
          <strong>${fundPct}/100</strong>
        </div>
        <div class="metric-cell">
          <span>Feasibility</span>
          <strong>${o.feasibility_score || 0}% · ${esc(formatEnum(o.work_mode || "ON_SITE"))}</strong>
        </div>
        <div class="metric-cell">
          <span>Verification</span>
          <strong>${esc(formatEnum(o.verification_status || "UNVERIFIED"))}</strong>
        </div>
      </div>

      ${comps.length > 0 ? `
        <div>
          <span class="caption-label" style="display:block; margin-bottom:8px;">Funding Components</span>
          <table class="clean-table">
            <thead>
              <tr><th>Component</th><th>Status</th><th>Terms</th><th>Evidence</th></tr>
            </thead>
            <tbody>
              ${comps.map(c => `
                <tr>
                  <td><strong>${esc(formatEnum(c.component))}</strong></td>
                  <td>${c.is_covered ? "Covered" : (c.is_unknown ? "Unstated" : "Not covered")}</td>
                  <td class="mono-inline">${esc(c.amount ? `${c.amount} ${c.currency || ""} ${c.frequency ? `(${c.frequency})` : ""}` : (c.is_covered ? "Provided" : "—"))}</td>
                  <td>${esc(c.evidence_snippet || "Official announcement")}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : ""}

      <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:12px; color:var(--color-smoke);">
        <div><strong style="color:var(--color-ink);">Degree:</strong> ${esc(o.degree_requirements || "Unstated")}</div>
        <div><strong style="color:var(--color-ink);">Branch:</strong> ${esc(o.branch_requirements || "Unstated")}</div>
        <div><strong style="color:var(--color-ink);">Visa:</strong> ${esc(o.visa_support || (o.is_international ? "Invitation check advised" : "Domestic"))}</div>
      </div>

      <div style="background:rgba(245,244,242,0.7); border:1px solid var(--color-stone); border-radius:var(--radius-md); padding:10px 12px; font-size:12px;">
        <div style="display:flex; flex-wrap:wrap; gap:12px;">
          <span><strong>Matched Skills:</strong> ${(o.matched_skills || []).length ? esc(o.matched_skills.join(", ")) : "None directly"}</span>
          ${(o.related_skills || []).length ? `<span><strong>Related Concepts:</strong> ${esc(o.related_skills.join(", "))}</span>` : ""}
          ${(o.missing_skills || []).length ? `<span style="color:#92400e;"><strong>Missing:</strong> ${esc(o.missing_skills.join(", "))}</span>` : ""}
        </div>
        ${(o.unknown_requirements || []).length ? `<div style="margin-top:4px; color:var(--color-ash);"><strong>Unstated / Unknown:</strong> ${esc(o.unknown_requirements.join(" · "))}</div>` : ""}
        <div style="margin-top:4px; color:var(--color-muted); font-size:11px;">${esc(o.match_disclaimer || "Suitability indicator based on published requirements — not admission probability.")}</div>
      </div>

      ${o.evidence && o.evidence.length > 0 ? `
        <div style="display:flex; flex-direction:column; gap:8px;">
          <span class="caption-label">Verbatim Source Citations</span>
          ${o.evidence.map(ev => `
            <div class="evidence-quote-block">
              <div class="ev-field">${esc(ev.field_name)}</div>
              <div class="ev-text">"${esc(ev.snippet)}"</div>
            </div>
          `).join("")}
        </div>
      ` : ""}

      <!-- Inline Application Stage Tracker (No Modal) -->
      <div style="background:var(--surface-warm-taupe); border:1px solid var(--color-stone); border-radius:var(--radius-lg); padding:14px;">
        <form onsubmit="saveInlineApplication(event, ${o.id}, ${app ? app.id : "null"})" style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
          <span style="font-size:12px; font-weight:500; color:var(--color-ink);">Track stage:</span>
          <select name="status" class="select-field" style="padding:6px 10px;">
            <option value="INTERESTED" ${app?.status === "INTERESTED" ? "selected" : ""}>Interested</option>
            <option value="PREPARING" ${app?.status === "PREPARING" ? "selected" : ""}>Preparing</option>
            <option value="APPLIED" ${app?.status === "APPLIED" ? "selected" : ""}>Applied</option>
            <option value="INTERVIEW" ${app?.status === "INTERVIEW" ? "selected" : ""}>Interview</option>
            <option value="ACCEPTED" ${app?.status === "ACCEPTED" ? "selected" : ""}>Accepted</option>
            <option value="REJECTED" ${app?.status === "REJECTED" ? "selected" : ""}>Rejected</option>
          </select>
          <input type="date" name="follow_up_date" class="input-field" style="padding:5px 10px;" value="${esc(app?.follow_up_date || "")}" title="Follow-up date">
          <input type="text" name="notes" class="input-field" style="flex:1; min-width:160px; padding:6px 10px;" placeholder="Notes or correspondence..." value="${esc(app?.notes || "")}">
          <button type="submit" class="pill-btn filled xs">${app ? "Update stage" : "Add to pipeline"}</button>
          <button type="button" class="pill-btn outline xs" onclick="generateAndShowKit(${o.id})">Prepare Application Kit</button>
        </form>
        <div id="opp-kit-${o.id}" style="margin-top:10px;"></div>
      </div>
    `;
    body.dataset.loaded = "1";
    // Load existing draft kit if already generated previously (read-only, never auto-generates)
    api(`/api/opportunities/${o.id}/kits`).then(kits => {
      if (Array.isArray(kits) && kits.length > 0) renderKitWorkspace(o.id, kits[0]);
    }).catch(() => {});
  } catch (err) {
    body.innerHTML = `<div class="body-sm">Failed to load details: ${esc(err.message)}</div>`;
  }
}

async function generateAndShowKit(oppId) {
  const host = $(`#opp-kit-${oppId}`);
  if (host) host.innerHTML = `<div class="body-sm">${ICON.spinnerLive()} Preparing grounded application kit drafts...</div>`;
  try {
    const kit = await api(`/api/opportunities/${oppId}/kit`, { method: "POST", body: JSON.stringify({}) });
    renderKitWorkspace(oppId, kit);
    toast("Application Kit draft generated — review before using");
  } catch (err) {
    if (host) host.innerHTML = `<div class="body-sm" style="color:#991b1b;">${esc(err.message)}</div>`;
    toast(err.message);
  }
}

function renderKitWorkspace(oppId, kit) {
  const host = $(`#opp-kit-${oppId}`);
  if (!host || !kit) return;
  host.innerHTML = `
    <div style="background:var(--color-alabaster); border:1px solid var(--color-stone); border-radius:var(--radius-md); padding:12px; font-size:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
        <span class="caption-label">Application Kit · ${esc(kit.status)} · v${esc(kit.template_version)}</span>
        <span class="tag-pill mono">${esc(kit.provider_model || "template")}</span>
      </div>
      <div style="margin-bottom:8px;">
        <strong>Checklist:</strong>
        <ul style="margin:4px 0 0 18px;">
          ${(kit.checklist || []).map(c => `<li>${esc(c.item)}</li>`).join("")}
        </ul>
      </div>
      <div style="margin-bottom:8px;">
        <label style="font-weight:600; display:block; margin-bottom:4px;">Editable SOP / Motivation Draft</label>
        <textarea id="kit-sop-${kit.id}" class="textarea-field" style="min-height:110px; font-size:12px;">${esc(kit.sop_draft || "")}</textarea>
      </div>
      <div style="margin-bottom:8px;">
        <label style="font-weight:600; display:block; margin-bottom:4px;">Editable Outreach Draft (Manual Send Only)</label>
        <textarea id="kit-outreach-${kit.id}" class="textarea-field" style="min-height:85px; font-size:12px;">${esc(kit.outreach_draft || "")}</textarea>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="pill-btn outline xs" onclick="saveKitEdits(${kit.id}, ${oppId}, 'DRAFT')">Save Draft</button>
        <button type="button" class="pill-btn filled xs" onclick="saveKitEdits(${kit.id}, ${oppId}, 'REVIEWED')">${ICON.check()} Mark Reviewed</button>
      </div>
    </div>
  `;
}

async function saveKitEdits(kitId, oppId, status) {
  try {
    const updated = await api(`/api/kits/${kitId}`, {
      method: "PATCH",
      body: JSON.stringify({
        sop_draft: $(`#kit-sop-${kitId}`)?.value || "",
        outreach_draft: $(`#kit-outreach-${kitId}`)?.value || "",
        status
      })
    });
    renderKitWorkspace(oppId, updated);
    toast(`Application Kit saved (${updated.status})`);
  } catch (err) {
    toast(err.message);
  }
}

async function saveInlineApplication(e, oppId, appId) {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  data.opportunity_id = oppId;
  if (data.status === "APPLIED") {
    if (!confirm("Have you officially submitted this application on the portal? Confirming will stamp today's applied date.")) {
      return;
    }
    data.user_confirmed_submission = true;
  }
  try {
    if (appId) {
      await api("/api/applications/" + appId, { method: "PATCH", body: JSON.stringify(data) });
    } else {
      await api("/api/applications", { method: "POST", body: JSON.stringify(data) });
    }
    toast("Application stage saved");
    loadPage(currentPage);
  } catch (err) {
    toast(err.message);
  }
}

// ==========================================
// 2. OPPORTUNITIES EXPLORER VIEW
// ==========================================
function resetExplorerFilters() {
  explorerFilters = { ...DEFAULT_EXPLORER_FILTERS };
  renderOpportunities($("#content"), explorerFilters);
  toast("Filters reset");
}

async function renderOpportunities(container, filters = null) {
  if (filters) explorerFilters = { ...explorerFilters, ...filters };
  container.innerHTML = `<div class="empty-panel">Loading opportunities...</div>`;

  const qp = new URLSearchParams();
  if (explorerFilters.q) qp.set("q", explorerFilters.q);
  if (explorerFilters.region && explorerFilters.region !== "Worldwide") qp.set("region", explorerFilters.region);
  if (explorerFilters.institution_type && explorerFilters.institution_type !== "ALL") qp.set("institution_type", explorerFilters.institution_type);
  if (explorerFilters.category && explorerFilters.category !== "ALL") qp.set("category", explorerFilters.category);
  if (explorerFilters.funding) qp.set("funding", explorerFilters.funding);
  if (explorerFilters.work_mode && explorerFilters.work_mode !== "ALL") qp.set("work_mode", explorerFilters.work_mode);
  if (explorerFilters.season && explorerFilters.season !== "ALL") qp.set("season", explorerFilters.season);
  if (explorerFilters.sort) qp.set("sort", explorerFilters.sort);
  if (explorerFilters.organization) qp.set("organization", explorerFilters.organization);

  const opps = await api("/api/opportunities?" + qp.toString());

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="caption-label">Discovery Index</span>
        <h1 class="heading-lg" style="margin-top:6px;">Opportunities</h1>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <button class="pill-btn outline sm" onclick="resetExplorerFilters()">Reset filters</button>
        <button class="pill-btn filled sm" onclick="toggleInlinePanel('add-opp-inline')">
          ${ICON.plus()}
          <span>Add opening</span>
        </button>
      </div>
    </div>

    <!-- Inline Add Opportunity Panel (No Modal) -->
    <div id="add-opp-inline" style="display:none; margin-bottom:20px;">
      <div class="taupe-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h3 class="heading-sm">Register opportunity</h3>
          <button class="ghost-link" onclick="toggleInlinePanel('add-opp-inline')">Close</button>
        </div>
        <form id="inline-add-opp-form" class="form-grid">
          <div class="form-field full">
            <label>Title *</label>
            <input class="input-field" name="title" required placeholder="e.g. Summer Research Fellowship in Systems">
          </div>
          <div class="form-field">
            <label>Organization *</label>
            <input class="input-field" name="organization" required placeholder="e.g. IIT Bombay">
          </div>
          <div class="form-field">
            <label>Department</label>
            <input class="input-field" name="department" placeholder="Computer Science & Engineering">
          </div>
          <div class="form-field">
            <label>Region</label>
            <select class="select-field" name="region">
              <option value="Worldwide">Worldwide</option>
              <option value="India">India</option>
              <option value="Europe">Europe</option>
              <option value="North America">North America</option>
              <option value="Asia">Asia</option>
            </select>
          </div>
          <div class="form-field">
            <label>Funding</label>
            <select class="select-field" name="funding_classification">
              <option value="FULLY_FUNDED">Fully Funded</option>
              <option value="SUBSTANTIALLY_FUNDED">Substantially Funded</option>
              <option value="PARTIALLY_FUNDED">Partially Funded</option>
              <option value="STIPEND_ONLY">Stipend Only</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
          </div>
          <div class="form-field">
            <label>Season</label>
            <input class="input-field" name="season" value="Summer 2027">
          </div>
          <div class="form-field">
            <label>Deadline</label>
            <input class="input-field" type="date" name="deadline">
          </div>
          <div class="form-field full">
            <label>Official URL</label>
            <input class="input-field" type="url" name="official_url" placeholder="https://...">
          </div>
          <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
            <button type="button" class="pill-btn outline sm" onclick="toggleInlinePanel('add-opp-inline')">Cancel</button>
            <button type="submit" class="pill-btn filled sm">Save opening</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Clean Filter Bar -->
    <div class="filter-bar">
      <input type="text" id="opp-search" class="input-field" style="flex:1; min-width:190px;" placeholder="Search title, institution, skills..." value="${esc(explorerFilters.q || "")}">

      <select id="opp-region" class="select-field">
        <option value="Worldwide" ${explorerFilters.region === "Worldwide" ? "selected" : ""}>Worldwide</option>
        <option value="India" ${explorerFilters.region === "India" ? "selected" : ""}>India</option>
        <option value="Europe" ${explorerFilters.region === "Europe" ? "selected" : ""}>Europe</option>
        <option value="North America" ${explorerFilters.region === "North America" ? "selected" : ""}>North America</option>
        <option value="Asia" ${explorerFilters.region === "Asia" ? "selected" : ""}>Asia</option>
      </select>

      <select id="opp-inst-type" class="select-field">
        <option value="ALL" ${explorerFilters.institution_type === "ALL" ? "selected" : ""}>All Institutions</option>
        <option value="IIT" ${explorerFilters.institution_type === "IIT" ? "selected" : ""}>IITs (All 23)</option>
        <option value="NIT" ${explorerFilters.institution_type === "NIT" ? "selected" : ""}>NITs (All 31)</option>
        <option value="IIIT" ${explorerFilters.institution_type === "IIIT" ? "selected" : ""}>IIITs (All 26)</option>
        <option value="GOV_RESEARCH" ${explorerFilters.institution_type === "GOV_RESEARCH" ? "selected" : ""}>Govt &amp; National Labs</option>
        <option value="INTERNATIONAL" ${explorerFilters.institution_type === "INTERNATIONAL" ? "selected" : ""}>International</option>
      </select>

      <select id="opp-category" class="select-field">
        <option value="ALL" ${explorerFilters.category === "ALL" ? "selected" : ""}>All Types</option>
        <option value="SUMMER_INTERNSHIP" ${explorerFilters.category === "SUMMER_INTERNSHIP" ? "selected" : ""}>Summer Internship</option>
        <option value="WINTER_INTERNSHIP" ${explorerFilters.category === "WINTER_INTERNSHIP" ? "selected" : ""}>Winter Internship</option>
        <option value="FELLOWSHIP" ${explorerFilters.category === "FELLOWSHIP" ? "selected" : ""}>Fellowship</option>
        <option value="RESEARCH_INTERNSHIP" ${explorerFilters.category === "RESEARCH_INTERNSHIP" ? "selected" : ""}>Research Internship</option>
        <option value="PROJECT_ASSISTANT" ${explorerFilters.category === "PROJECT_ASSISTANT" ? "selected" : ""}>Project Assistant</option>
        <option value="GOV_INTERNSHIP" ${explorerFilters.category === "GOV_INTERNSHIP" ? "selected" : ""}>Government</option>
      </select>

      <select id="opp-funding" class="select-field">
        <option value="FULLY_FUNDED_PREFERRED" ${explorerFilters.funding === "FULLY_FUNDED_PREFERRED" ? "selected" : ""}>Funded Preferred</option>
        <option value="FULLY_FUNDED" ${explorerFilters.funding === "FULLY_FUNDED" ? "selected" : ""}>Fully Funded</option>
        <option value="SUBSTANTIALLY_FUNDED" ${explorerFilters.funding === "SUBSTANTIALLY_FUNDED" ? "selected" : ""}>Substantially Funded+</option>
        <option value="PAID" ${explorerFilters.funding === "PAID" ? "selected" : ""}>Paid</option>
        <option value="ALL" ${explorerFilters.funding === "ALL" ? "selected" : ""}>All Funding</option>
      </select>

      <select id="opp-work-mode" class="select-field">
        <option value="ALL" ${explorerFilters.work_mode === "ALL" ? "selected" : ""}>All Modes</option>
        <option value="ON_SITE" ${explorerFilters.work_mode === "ON_SITE" ? "selected" : ""}>On-site</option>
        <option value="HYBRID" ${explorerFilters.work_mode === "HYBRID" ? "selected" : ""}>Hybrid</option>
        <option value="REMOTE" ${explorerFilters.work_mode === "REMOTE" ? "selected" : ""}>Remote</option>
      </select>

      <select id="opp-season" class="select-field">
        <option value="Summer 2027" ${explorerFilters.season === "Summer 2027" ? "selected" : ""}>Summer 2027</option>
        <option value="Winter 2026" ${explorerFilters.season === "Winter 2026" ? "selected" : ""}>Winter 2026</option>
        <option value="ALL" ${explorerFilters.season === "ALL" ? "selected" : ""}>All Seasons</option>
      </select>

      <select id="opp-sort" class="select-field">
        <option value="score" ${explorerFilters.sort === "score" ? "selected" : ""}>Top Match</option>
        <option value="relevance" ${explorerFilters.sort === "relevance" ? "selected" : ""}>Relevance</option>
        <option value="funding" ${explorerFilters.sort === "funding" ? "selected" : ""}>Funding</option>
        <option value="deadline" ${explorerFilters.sort === "deadline" ? "selected" : ""}>Deadline</option>
        <option value="newest" ${explorerFilters.sort === "newest" ? "selected" : ""}>Newest</option>
      </select>
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <span class="mono-meta">${opps.length} results${explorerFilters.organization ? ` · ${esc(explorerFilters.organization)}` : ""}</span>
      ${explorerFilters.organization ? `<button class="ghost-link" onclick="clearOrgFilter()">Clear organization</button>` : ""}
    </div>

    <div class="card-stack">
      ${opps.length ? opps.map(o => renderMinimalOppCard(o)).join("") : `<div class="empty-panel">No opportunities match the selected filters.</div>`}
    </div>
  `;

  const apply = () => {
    explorerFilters.q = $("#opp-search").value.trim();
    explorerFilters.region = $("#opp-region").value;
    explorerFilters.institution_type = $("#opp-inst-type").value;
    explorerFilters.category = $("#opp-category").value;
    explorerFilters.funding = $("#opp-funding").value;
    explorerFilters.work_mode = $("#opp-work-mode").value;
    explorerFilters.season = $("#opp-season").value;
    explorerFilters.sort = $("#opp-sort").value;
    renderOpportunities(container);
  };

  $("#opp-search").onkeydown = e => { if (e.key === "Enter") apply(); };
  ["#opp-region", "#opp-inst-type", "#opp-category", "#opp-funding", "#opp-work-mode", "#opp-season", "#opp-sort"].forEach(sel => {
    $(sel).onchange = apply;
  });

  $("#inline-add-opp-form").onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      await api("/api/opportunities", { method: "POST", body: JSON.stringify(data) });
      toast("Opening saved");
      renderOpportunities(container);
    } catch (err) {
      toast(err.message);
    }
  };
}

function clearOrgFilter() {
  delete explorerFilters.organization;
  renderOpportunities($("#content"));
}

async function toggleSaveOpp(id, saved) {
  try {
    await api("/api/opportunities/" + id, {
      method: "PATCH",
      body: JSON.stringify({ saved })
    });
    toast(saved ? "Saved to shortlist" : "Removed from shortlist");
    loadPage(currentPage);
  } catch (err) {
    toast(err.message);
  }
}

// ==========================================
// 3. RESEARCHERS & LABS VIEW
// ==========================================
async function renderResearchers(container, filters = {}) {
  container.innerHTML = `<div class="empty-panel">Loading researchers...</div>`;
  const researchers = await api("/api/researchers?" + new URLSearchParams(filters));

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="caption-label">Faculty &amp; Laboratories</span>
        <h1 class="heading-lg" style="margin-top:6px;">Researchers</h1>
      </div>
      <button class="pill-btn filled sm" onclick="toggleInlinePanel('add-res-inline')">
        ${ICON.plus()}
        <span>Add researcher</span>
      </button>
    </div>

    <div id="add-res-inline" style="display:none; margin-bottom:20px;">
      <div class="taupe-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h3 class="heading-sm">Register faculty profile</h3>
          <button class="ghost-link" onclick="toggleInlinePanel('add-res-inline')">Close</button>
        </div>
        <form id="inline-add-res-form" class="form-grid">
          <div class="form-field">
            <label>Name *</label>
            <input class="input-field" name="name" required placeholder="Prof. Jane Doe">
          </div>
          <div class="form-field">
            <label>Institution *</label>
            <input class="input-field" name="organization" required placeholder="IIT Kanpur">
          </div>
          <div class="form-field">
            <label>Department</label>
            <input class="input-field" name="department" placeholder="Computer Science">
          </div>
          <div class="form-field">
            <label>Signal Status</label>
            <select class="select-field" name="signal_status">
              <option value="RESEARCH_LEAD">Research Lead</option>
              <option value="POTENTIAL_OPENING">Potential Opening</option>
              <option value="CONFIRMED_OPEN">Confirmed Open</option>
            </select>
          </div>
          <div class="form-field full">
            <label>Research Areas</label>
            <input class="input-field" name="research_areas" placeholder="Systems, Security, ML">
          </div>
          <div class="form-field">
            <label>Email</label>
            <input class="input-field" type="email" name="email" placeholder="faculty@iit.ac.in">
          </div>
          <div class="form-field">
            <label>Profile URL</label>
            <input class="input-field" type="url" name="profile_url" placeholder="https://...">
          </div>
          <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
            <button type="button" class="pill-btn outline sm" onclick="toggleInlinePanel('add-res-inline')">Cancel</button>
            <button type="submit" class="pill-btn filled sm">Save profile</button>
          </div>
        </form>
      </div>
    </div>

    <div class="filter-bar">
      <input type="text" id="res-search" class="input-field" style="flex:1; min-width:200px;" placeholder="Search professor, lab, or domain..." value="${esc(filters.q || "")}">
      <select id="res-signal" class="select-field">
        <option value="">All Signals</option>
        <option value="CONFIRMED_OPEN" ${filters.signal_status === "CONFIRMED_OPEN" ? "selected" : ""}>Confirmed Open</option>
        <option value="POTENTIAL_OPENING" ${filters.signal_status === "POTENTIAL_OPENING" ? "selected" : ""}>Potential Opening</option>
        <option value="RESEARCH_LEAD" ${filters.signal_status === "RESEARCH_LEAD" ? "selected" : ""}>Research Lead</option>
      </select>
    </div>

    <div class="card-stack">
      ${researchers.length ? researchers.map(r => `
        <article class="row-card">
          <div class="row-card-head">
            <div style="flex:1;">
              <div class="row-card-title">${esc(r.name)}</div>
              <div class="row-card-sub">${esc(r.organization)} · ${esc(r.designation || "Faculty")} · ${esc(r.department || "Research")}</div>
              <div class="row-card-meta">
                <span class="tag-pill mono">${esc(formatEnum(r.signal_status))}</span>
                ${r.research_areas ? `<span class="tag-pill">${esc(r.research_areas)}</span>` : ""}
              </div>
              ${r.recruitment_evidence ? `
                <div class="evidence-quote-block" style="margin-top:12px;">
                  <div class="ev-text">"${esc(r.recruitment_evidence)}"</div>
                </div>
              ` : ""}
            </div>
            <div class="row-card-actions">
              ${r.profile_url ? `<a class="pill-btn outline xs" href="${esc(r.profile_url)}" target="_blank" rel="noopener">Profile ${ICON.external()}</a>` : ""}
              ${r.lab_url ? `<a class="pill-btn outline xs" href="${esc(r.lab_url)}" target="_blank" rel="noopener">Lab ${ICON.external()}</a>` : ""}
              ${r.email ? `<a class="pill-btn filled xs" href="mailto:${esc(r.email)}">Email</a>` : ""}
            </div>
          </div>
        </article>
      `).join("") : `<div class="empty-panel">No researchers match your query.</div>`}
    </div>
  `;

  const applyRes = () => renderResearchers(container, {
    q: $("#res-search").value.trim(),
    signal_status: $("#res-signal").value
  });
  $("#res-search").onkeydown = e => { if (e.key === "Enter") applyRes(); };
  $("#res-signal").onchange = applyRes;

  $("#inline-add-res-form").onsubmit = async e => {
    e.preventDefault();
    try {
      await api("/api/researchers", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      toast("Researcher added");
      renderResearchers(container);
    } catch (err) {
      toast(err.message);
    }
  };
}

// ==========================================
// 4. INSTITUTIONS DIRECTORY VIEW
// ==========================================
async function renderInstitutions(container) {
  container.innerHTML = `<div class="empty-panel">Loading institutions...</div>`;
  const orgs = await api("/api/organizations");

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="caption-label">Directory</span>
        <h1 class="heading-lg" style="margin-top:6px;">Institutions</h1>
      </div>
      <span class="mono-meta">${orgs.length} tracked institutions</span>
    </div>

    <div class="inst-editorial-grid">
      ${orgs.map(org => `
        <article class="row-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:16px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div class="row-card-title">${esc(org.name)}</div>
              <span class="tag-pill mono">${esc(org.organization_type)}</span>
            </div>
            <div class="row-card-sub">${esc(org.location || "India")}</div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; border-top:1px solid var(--color-stone); padding-top:12px;">
            <div>
              <span class="caption-label">Openings</span>
              <div class="mono-meta" style="color:var(--color-ink);">${org.stats.opportunities}</div>
            </div>
            <div>
              <span class="caption-label">Faculty</span>
              <div class="mono-meta" style="color:var(--color-ink);">${org.stats.researchers}</div>
            </div>
            <div>
              <span class="caption-label">Sources</span>
              <div class="mono-meta" style="color:var(--color-ink);">${org.stats.sources}</div>
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center;">
            ${org.website ? `<a class="ghost-link" href="${esc(org.website)}" target="_blank" rel="noopener">Portal ${ICON.external()}</a>` : "<span></span>"}
            <button class="pill-btn outline xs" onclick="filterByOrg('${esc(org.name)}')">
              <span>View openings</span>
              ${ICON.arrowRight()}
            </button>
          </div>
        </article>
      `).join("")}
    </div>
  `;
}

function filterByOrg(orgName) {
  explorerFilters = { ...DEFAULT_EXPLORER_FILTERS, organization: orgName, season: "ALL", funding: "ALL" };
  loadPage("opportunities");
}

// ==========================================
// 5. APPLICATIONS PIPELINE VIEW
// ==========================================
async function renderApplications(container) {
  container.innerHTML = `<div class="empty-panel">Loading pipeline...</div>`;
  const apps = await api("/api/applications");

  const stages = [
    { key: "INTERESTED", label: "Interested" },
    { key: "PREPARING", label: "Preparing" },
    { key: "APPLIED", label: "Applied" },
    { key: "INTERVIEW", label: "Interview" },
    { key: "ACCEPTED", label: "Accepted" },
    { key: "REJECTED", label: "Rejected" }
  ];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="caption-label">Tracking</span>
        <h1 class="heading-lg" style="margin-top:6px;">Pipeline</h1>
      </div>
      <button class="pill-btn filled sm" onclick="loadPage('opportunities')">
        ${ICON.plus()}
        <span>Track from opportunities</span>
      </button>
    </div>

    <div class="pipeline-grid">
      ${stages.map(st => {
        const stageApps = apps.filter(a => a.status === st.key);
        return `
          <div class="pipeline-col">
            <div class="pipeline-col-head">
              <span>${esc(st.label)}</span>
              <span class="mono-inline">${stageApps.length}</span>
            </div>
            ${stageApps.map(app => `
              <div class="pipeline-item">
                <div style="font-size:14px; font-weight:500; color:var(--color-ink);">${esc(app.title)}</div>
                <div class="body-sm" style="font-size:12px;">${esc(app.organization)} · ${app.deadline ? esc(app.deadline) : "Ongoing"}</div>
                ${app.notes ? `<div class="body-sm" style="font-size:12px; color:var(--color-ash);">${esc(app.notes)}</div>` : ""}
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:6px;">
                  <select class="select-field" style="padding:4px 8px; font-size:12px;" onchange="moveApplicationStage(${app.id}, this.value)">
                    ${stages.map(opt => `<option value="${opt.key}" ${opt.key === app.status ? "selected" : ""}>${esc(opt.label)}</option>`).join("")}
                  </select>
                  ${app.official_url ? `<a class="ghost-link" style="padding:4px 8px; font-size:12px;" href="${esc(app.official_url)}" target="_blank" rel="noopener">Portal ${ICON.external()}</a>` : ""}
                </div>
              </div>
            `).join("")}
            ${stageApps.length === 0 ? `<div class="body-sm" style="font-size:12px; color:var(--color-ash); padding:16px 0; text-align:center;">Empty stage</div>` : ""}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

async function moveApplicationStage(appId, status) {
  const payload = { status };
  if (status === "APPLIED") {
    if (!confirm("Have you officially submitted this application on the portal? Confirming will record your applied date.")) {
      return renderApplications($("#content"));
    }
    payload.user_confirmed_submission = true;
  }
  try {
    await api("/api/applications/" + appId, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    toast(`Moved to ${formatEnum(status)}`);
    renderApplications($("#content"));
  } catch (err) {
    toast(err.message);
    renderApplications($("#content"));
  }
}

// ==========================================
// 6. WORKSPACE (SAVED, DEADLINES, SOURCES, AUTOMATION)
// ==========================================
async function renderWorkspace(container, tab = "saved") {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="caption-label">Workspace</span>
        <h1 class="heading-lg" style="margin-top:6px;">${
          tab === "saved" ? "Shortlist" :
          tab === "deadlines" ? "Deadlines" :
          tab === "sources" ? "Sources" : "Automation"
        }</h1>
      </div>

      <div class="tab-pills-group">
        <button class="tab-pill ${tab === 'saved' ? 'active' : ''}" onclick="loadPage('saved')">
          <span class="tab-dot ${tab === 'saved' ? 'ink' : ''}"></span>Saved
        </button>
        <button class="tab-pill ${tab === 'deadlines' ? 'active' : ''}" onclick="loadPage('deadlines')">
          <span class="tab-dot ${tab === 'deadlines' ? 'ember' : ''}"></span>Deadlines
        </button>
        <button class="tab-pill ${tab === 'sources' ? 'active' : ''}" onclick="loadPage('sources')">
          <span class="tab-dot ${tab === 'sources' ? 'violet' : ''}"></span>Sources
        </button>
        <button class="tab-pill ${tab === 'discovery' ? 'active' : ''}" onclick="loadPage('discovery')">
          <span class="tab-dot ${tab === 'discovery' ? 'ink' : ''}"></span>Automation
        </button>
      </div>
    </div>

    <div id="workspace-body"><div class="empty-panel">Loading...</div></div>
  `;

  const body = $("#workspace-body");
  if (tab === "saved") return renderSaved(body);
  if (tab === "deadlines") return renderDeadlines(body);
  if (tab === "sources") return renderSources(body);
  if (tab === "discovery") return renderDiscovery(body);
}

async function renderSaved(container) {
  const saved = await api("/api/opportunities?saved=1");
  container.innerHTML = `
    <div class="card-stack">
      ${saved.length ? saved.map(o => renderMinimalOppCard(o)).join("") : `<div class="empty-panel">No shortlisted openings yet.</div>`}
    </div>
  `;
}

async function renderDeadlines(container) {
  const [reminders, opps] = await Promise.all([
    api("/api/reminders"),
    api("/api/opportunities?sort=deadline")
  ]);

  const today = new Date().toISOString().split("T")[0];
  const upcoming = opps.filter(o => o.deadline && o.deadline >= today);

  container.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <span class="mono-meta">${reminders.length} active reminders</span>
      <button class="pill-btn filled sm" onclick="toggleInlinePanel('add-rem-inline')">
        ${ICON.plus()}
        <span>Add reminder</span>
      </button>
    </div>

    <div id="add-rem-inline" style="display:none; margin-bottom:20px;">
      <div class="taupe-card">
        <form id="inline-add-rem-form" class="form-grid">
          <div class="form-field full">
            <label>Reminder Title *</label>
            <input class="input-field" name="title" required placeholder="e.g. Follow up with lab coordinator">
          </div>
          <div class="form-field">
            <label>Due Date *</label>
            <input class="input-field" type="date" name="due_date" required>
          </div>
          <div class="form-field">
            <label>Category</label>
            <select class="select-field" name="reminder_type">
              <option value="DEADLINE">Application Deadline</option>
              <option value="FOLLOW_UP">Follow-Up</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
          <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
            <button type="button" class="pill-btn outline sm" onclick="toggleInlinePanel('add-rem-inline')">Cancel</button>
            <button type="submit" class="pill-btn filled sm">Save reminder</button>
          </div>
        </form>
      </div>
    </div>

    <div class="card-stack" style="margin-bottom:36px;">
      ${reminders.length ? reminders.map(r => `
        <div class="row-card" style="padding:16px 20px;">
          <div class="row-card-head">
            <div>
              <div class="row-card-title">${esc(r.title)}</div>
              <div class="row-card-sub mono-inline">Due ${esc(r.due_date)} · ${esc(formatEnum(r.reminder_type))}</div>
            </div>
            <button class="pill-btn outline xs" onclick="dismissReminder(${r.id})">${ICON.check()} Dismiss</button>
          </div>
        </div>
      `).join("") : `<div class="empty-panel">No pending reminders.</div>`}
    </div>

    <hr class="hairline-divider tight">

    <h2 class="heading-sm" style="margin-bottom:16px;">Chronological closing dates</h2>
    <div class="card-stack">
      ${upcoming.length ? upcoming.map(o => renderMinimalOppCard(o)).join("") : `<div class="empty-panel">No upcoming deadlines scheduled.</div>`}
    </div>
  `;

  $("#inline-add-rem-form").onsubmit = async e => {
    e.preventDefault();
    try {
      await api("/api/reminders", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      toast("Reminder added");
      loadPage("deadlines");
    } catch (err) {
      toast(err.message);
    }
  };
}

async function dismissReminder(id) {
  try {
    await api(`/api/reminders/${id}/dismiss`, { method: "PATCH" });
    toast("Reminder dismissed");
    loadPage(currentPage);
  } catch (err) {
    toast(err.message);
  }
}

async function renderSources(container, statusFilter = "") {
  const sources = await api("/api/sources" + (statusFilter ? `?status=${statusFilter}` : ""));

  container.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
      <span class="mono-meta">${sources.length} registered portals</span>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="pill-btn outline sm" onclick="runSourceAudit()">Verify pending domains</button>
        <button class="pill-btn filled sm" onclick="toggleInlinePanel('add-src-inline')">${ICON.plus()} Register portal</button>
      </div>
    </div>

    <div id="add-src-inline" style="display:none; margin-bottom:20px;">
      <div class="taupe-card">
        <form id="inline-add-src-form" class="form-grid">
          <div class="form-field full">
            <label>Portal Name *</label>
            <input class="input-field" name="name" required placeholder="e.g. IIT Delhi CSE Notices">
          </div>
          <div class="form-field">
            <label>Organization *</label>
            <input class="input-field" name="organization" required placeholder="IIT Delhi">
          </div>
          <div class="form-field">
            <label>Source Type</label>
            <select class="select-field" name="source_type">
              <option value="INTERNSHIP_PAGE">Internship Page</option>
              <option value="DEPARTMENT_PAGE">Department Notice</option>
              <option value="FACULTY_DIRECTORY">Faculty Directory</option>
              <option value="LAB_PAGE">Laboratory Website</option>
              <option value="RSS_FEED">RSS Feed</option>
            </select>
          </div>
          <div class="form-field full">
            <label>Official URL *</label>
            <input class="input-field" type="url" name="url" required placeholder="https://...">
          </div>
          <div class="form-field">
            <label>Frequency</label>
            <select class="select-field" name="frequency">
              <option value="DAILY">Daily</option>
              <option value="WEEKLY" selected>Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </div>
          <div class="form-field">
            <label>Type</label>
            <select class="select-field" name="organization_type">
              <option value="IIT">IIT</option>
              <option value="GOV_RESEARCH">Govt Research Lab</option>
              <option value="OTHER">Other Academic</option>
            </select>
          </div>
          <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
            <button type="button" class="pill-btn outline sm" onclick="toggleInlinePanel('add-src-inline')">Cancel</button>
            <button type="submit" class="pill-btn filled sm">Register</button>
          </div>
        </form>
      </div>
    </div>

    <div class="filter-bar">
      <select id="source-status-sel" class="select-field">
        <option value="">All Statuses</option>
        <option value="PENDING_REVIEW" ${statusFilter === "PENDING_REVIEW" ? "selected" : ""}>Pending Review</option>
        <option value="APPROVED" ${statusFilter === "APPROVED" ? "selected" : ""}>Approved</option>
        <option value="PAUSED" ${statusFilter === "PAUSED" ? "selected" : ""}>Paused</option>
        <option value="REJECTED" ${statusFilter === "REJECTED" ? "selected" : ""}>Rejected</option>
      </select>
      <input type="text" id="source-search" class="input-field" style="flex:1; min-width:200px;" placeholder="Filter by institution or URL...">
    </div>

    <div class="card-stack">
      ${sources.map(s => `
        <article class="row-card source-card">
          <div class="row-card-head">
            <div style="flex:1; min-width:0;">
              <div class="row-card-title">${esc(s.name)}</div>
              <div class="mono-meta" style="font-size:12px; word-break:break-all;">${esc(s.url)}</div>
              <div class="row-card-meta">
                <span class="tag-pill mono">${esc(formatEnum(s.status))}</span>
                <span class="tag-pill">${esc(formatEnum(s.source_type))}</span>
                <span class="tag-pill mono">${esc(s.frequency)}</span>
              </div>
            </div>

            <div class="row-card-actions" style="flex-wrap:wrap; justify-content:flex-end;">
              <button class="pill-btn outline xs" onclick="verifySourceDomain(${s.id})">Verify</button>
              <button class="pill-btn outline xs" onclick="checkSourceNow(${s.id})">Check</button>
              ${s.status === "PENDING_REVIEW" ? `<button class="pill-btn filled xs" onclick="updateSourceStatus(${s.id}, 'APPROVED')">Approve</button>` : ""}
              ${s.status === "APPROVED" ? `<button class="pill-btn outline xs" onclick="updateSourceStatus(${s.id}, 'PAUSED')">Pause</button>` : ""}
              ${s.status === "PAUSED" ? `<button class="pill-btn filled xs" onclick="updateSourceStatus(${s.id}, 'APPROVED')">Resume</button>` : ""}
            </div>
          </div>
        </article>
      `).join("")}
    </div>
  `;

  $("#source-status-sel").onchange = e => renderSources(container, e.target.value);
  $("#source-search").oninput = e => {
    const q = e.target.value.toLowerCase();
    $$(".source-card").forEach(c => {
      c.style.display = c.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  };
  $("#inline-add-src-form").onsubmit = async e => {
    e.preventDefault();
    try {
      await api("/api/sources", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      toast("Source registered");
      renderSources(container);
    } catch (err) {
      toast(err.message);
    }
  };
}

async function runSourceAudit() {
  try {
    toast("Verifying pending domains...");
    const res = await api("/api/sources/ai-audit", { method: "POST" });
    toast(`Approved ${res.autoApprovedCount} · Pending ${res.pendingCount}`);
    renderSources($("#workspace-body"));
  } catch (err) {
    toast(err.message);
  }
}

async function verifySourceDomain(id) {
  try {
    toast("Checking domain authenticity...");
    const res = await api(`/api/sources/${id}/ai-verify`, { method: "POST" });
    const audit = res.ai_audit;
    toast(audit.auto_approved ? `Verified (${audit.authenticity_score}%)` : `Score ${audit.authenticity_score}% — Pending`);
    renderSources($("#workspace-body"));
  } catch (err) {
    toast(err.message);
  }
}

async function updateSourceStatus(id, status) {
  try {
    await api("/api/sources/" + id, { method: "PATCH", body: JSON.stringify({ status }) });
    toast(`Status updated: ${status}`);
    renderSources($("#workspace-body"));
  } catch (err) {
    toast(err.message);
  }
}

async function checkSourceNow(id) {
  try {
    toast("Checking source...");
    const res = await api(`/api/sources/${id}/check`, { method: "POST" });
    toast(`Status ${res.status} · ${res.newLinksFound} links`);
    renderSources($("#workspace-body"));
  } catch (err) {
    toast(err.message);
  }
}

let lastDiscoverySummary = null;

async function renderDiscovery(container) {
  const [stats, urls, jobs, config] = await Promise.all([
    api("/api/discovery/stats"),
    api("/api/discovery/urls"),
    api("/api/jobs"),
    api("/api/config")
  ]);

  container.innerHTML = `
    <div class="taupe-card" style="margin-bottom:24px;">
      <div style="margin-bottom:14px;">
        <span class="caption-label">Live Internet Search &amp; Refinement</span>
        <h3 style="font-size:18px; font-weight:500; margin-top:4px;">Broad Institutional Discovery</h3>
        <p class="body-sm" style="margin-top:4px;">Searches DuckDuckGo, Bing &amp; institutional portals across IITs, NITs, IIITs, Government Institutions &amp; Global Labs, then refines and classifies them for your profile.</p>
      </div>

      <div class="form-grid" style="margin-bottom:14px;">
        <div class="form-field full">
          <label>Keywords / Domain Specifications (optional — defaults to your profile)</label>
          <input type="text" id="disc-keywords" class="input-field" placeholder="e.g. cybersecurity AI systems computer science summer internship">
        </div>
        <div class="form-field">
          <label>Institution Scope</label>
          <select id="disc-scope" class="select-field">
            <option value="ALL">All (IITs + NITs + IIITs + Govt + Global)</option>
            <option value="IIT">All 23 IITs</option>
            <option value="NIT">All 31 NITs</option>
            <option value="IIIT">All 26 IIITs</option>
            <option value="GOV">Indian Govt Orgs (DRDO, ISRO, CSIR, IASc, IndiaAI, AICTE, IISc, IISERs)</option>
            <option value="INTERNATIONAL">International Research Labs</option>
          </select>
        </div>
        <div class="form-field">
          <label>Target Season</label>
          <select id="disc-season" class="select-field">
            <option value="Summer 2027">Summer 2027</option>
            <option value="Winter 2026">Winter 2026</option>
            <option value="2026 2027">All Current / Open Cycles</option>
          </select>
        </div>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button class="pill-btn filled sm" onclick="runSpecDiscovery()">Search internet &amp; refine</button>
        <button class="pill-btn outline sm" onclick="triggerDiscovery('RSS')">Scan RSS feeds</button>
        <button class="pill-btn outline sm" onclick="ingestQueuedUrls()">Refine queue (${stats.newUrls})</button>
        <button class="pill-btn outline sm" onclick="triggerJob('SOURCE_MONITOR')">Monitor sources</button>
        <button class="pill-btn outline sm" onclick="triggerJob('VERIFICATION')">Verify deadlines</button>
      </div>

      ${lastDiscoverySummary ? `
        <div class="row-card" style="margin-top:16px; padding:14px 18px; box-shadow:none;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <strong style="font-size:14px;">Sweep complete: ${esc(lastDiscoverySummary.query)}</strong>
            <button class="pill-btn outline xs" onclick="explorerFilters.season='ALL'; loadPage('opportunities');">Open in explorer ${ICON.arrowRight()}</button>
          </div>
          <div class="body-sm" style="margin-top:4px;">
            Providers: ${esc((lastDiscoverySummary.providersUsed || []).join(", ") || "Catalog")} &middot;
            ${lastDiscoverySummary.urlsFound} URLs found (${lastDiscoverySummary.newUrls} new) &middot;
            ${lastDiscoverySummary.opportunitiesCreated} created, ${lastDiscoverySummary.opportunitiesUpdated} updated
          </div>
        </div>
      ` : ""}
    </div>

    <div class="taupe-card" style="margin-bottom:24px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
        <div>
          <span class="caption-label">Multi-Provider AI &amp; Tester BYOK</span>
          <h3 style="font-size:18px; font-weight:500; margin-top:4px;">Your Optional Session API Key (Gemini / Groq / OpenRouter)</h3>
          <p class="body-sm" style="font-size:12px; margin-top:2px;">Stored only in this browser tab's sessionStorage and sent per request via X-User-AI-Key — never saved on server.</p>
        </div>
        <span class="tag-pill mono">${sessionStorage.getItem("opp_radar_byok") ? "BYOK Session Active" : (config.hasGeminiKey || config.hasGroqKey ? `Server AI (${esc(config.dbBackend || "sqlite")})` : "Offline Heuristic Mode")}</span>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <input type="password" id="gemini-key-input" class="input-field" style="flex:1; min-width:240px;" placeholder="Optional AIza... (Gemini), gsk_... (Groq), or sk-or-... (OpenRouter)">
        <button class="pill-btn filled sm" onclick="saveGeminiKey()">Use in Session</button>
        ${sessionStorage.getItem("opp_radar_byok") ? `<button class="pill-btn outline sm" onclick="clearSessionByok()">Clear Session Key</button>` : ""}
      </div>
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <span class="mono-meta">${stats.totalRuns} runs · ${stats.totalUrls} indexed · ${stats.extractedUrls || 0} extracted · ${stats.ignoredUrls || 0} filtered</span>
    </div>

    <div class="editorial-two-col">
      <div>
        <span class="caption-label" style="display:block; margin-bottom:10px;">Discovered Queue</span>
        <div class="card-stack" style="max-height:420px; overflow-y:auto;">
          ${urls.length ? urls.map(u => `
            <div class="row-card" style="padding:12px 16px; box-shadow:none;">
              <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
                <strong style="font-size:13px; font-weight:500;">${esc(u.title || u.url)}</strong>
                <div style="display:flex; gap:4px;">
                  ${u.institution_type && u.institution_type !== "OTHER" ? `<span class="tag-pill mono">${esc(u.institution_type)}</span>` : ""}
                  <span class="tag-pill mono">${esc(u.status)}</span>
                </div>
              </div>
              <div class="mono-inline" style="margin-top:4px; word-break:break-all;">${esc(u.url)}</div>
              ${u.status === "NEW" ? `<div style="margin-top:6px;"><button class="pill-btn outline xs" onclick="ingestSingleDiscoveredUrl(${u.id})">Fetch &amp; refine</button></div>` : ""}
            </div>
          `).join("") : `<div class="empty-panel">No URLs queued.</div>`}
        </div>
      </div>

      <div>
        <span class="caption-label" style="display:block; margin-bottom:10px;">Execution Log</span>
        <div class="card-stack" style="max-height:420px; overflow-y:auto;">
          ${jobs.length ? jobs.map(j => `
            <div class="row-card" style="padding:12px 16px; box-shadow:none;">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <strong style="font-size:13px; font-weight:500;">${esc(formatEnum(j.job_type))}</strong>
                <span class="tag-pill mono">${esc(j.status)}</span>
              </div>
              <div class="body-sm" style="font-size:12px; margin-top:4px;">${esc(j.summary || j.error_log || "Running")}</div>
              <div class="mono-inline" style="margin-top:4px;">${esc(j.started_at)}</div>
            </div>
          `).join("") : `<div class="empty-panel">No jobs logged yet.</div>`}
        </div>
      </div>
    </div>
  `;
}

async function runSpecDiscovery() {
  const keywords = ($("#disc-keywords")?.value || "").trim();
  const institution_scope = $("#disc-scope")?.value || "ALL";
  const season = $("#disc-season")?.value || "Summer 2027";
  try {
    toast("Searching internet & refining official portals...");
    const res = await api("/api/discovery/run", {
      method: "POST",
      body: JSON.stringify({ run_type: "SEARCH", autoIngest: true, ingestLimit: 15, specs: { keywords, institution_scope, season } })
    });
    lastDiscoverySummary = res;
    toast(`Found ${res.urlsFound} URLs · ${res.opportunitiesCreated} created, ${res.opportunitiesUpdated} updated`);
    loadPage("discovery");
  } catch (err) {
    toast(err.message);
  }
}

async function ingestQueuedUrls() {
  try {
    toast("Refining queued URLs...");
    const res = await api("/api/discovery/ingest", { method: "POST", body: JSON.stringify({ limit: 15 }) });
    toast(`Processed ${res.processed}: ${res.created} created, ${res.updated} updated`);
    loadPage("discovery");
  } catch (err) {
    toast(err.message);
  }
}

async function ingestSingleDiscoveredUrl(id) {
  try {
    toast("Fetching & refining URL...");
    const res = await api(`/api/discovery/urls/${id}/ingest`, { method: "POST" });
    toast(res.status === "EXTRACTED" ? `Extracted "${res.opportunity?.title}"` : `Filtered: ${res.reason}`);
    loadPage("discovery");
  } catch (err) {
    toast(err.message);
  }
}

async function saveGeminiKey() {
  const input = $("#gemini-key-input");
  const key = input ? input.value.trim() : "";
  if (!key) return toast("Enter a valid Gemini, Groq (gsk_), or OpenRouter (sk-or-) key");
  sessionStorage.setItem("opp_radar_byok", key);
  toast("Session BYOK key saved in browser memory (never persisted on server)");
  loadPage("discovery");
}

function clearSessionByok() {
  sessionStorage.removeItem("opp_radar_byok");
  toast("Cleared session BYOK key");
  loadPage("discovery");
}

async function triggerDiscovery(type) {
  try {
    toast(`Running ${type.toLowerCase()} sweep...`);
    const res = await api("/api/discovery/run", { method: "POST", body: JSON.stringify({ run_type: type }) });
    toast(`Found ${res.newUrls} new URLs`);
    loadPage("discovery");
  } catch (err) {
    toast(err.message);
  }
}

async function triggerJob(jobType) {
  try {
    toast(`Running ${formatEnum(jobType)}...`);
    const res = await api("/api/jobs/run", { method: "POST", body: JSON.stringify({ job_type: jobType }) });
    toast(res.summary || "Completed");
    loadPage("discovery");
  } catch (err) {
    toast(err.message);
  }
}

// ==========================================
// 7. CANDIDATE PROFILE VIEW
// ==========================================
let pendingResumeReview = null;

async function renderProfile(container) {
  container.innerHTML = `<div class="empty-panel">Loading profile...</div>`;
  const p = await api("/api/profile");
  const links = p.portfolio_links || {};

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="caption-label">Candidate</span>
        <h1 class="heading-lg" style="margin-top:6px;">Profile &amp; Calibration</h1>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="pill-btn outline sm" onclick="togglePasteResume('profile-paste-box')">Paste resume text</button>
        <button class="pill-btn outline sm" onclick="exportProfileData()">Export JSON</button>
        <button class="pill-btn outline sm" onclick="deleteResumeData()">Delete Resume Imports</button>
      </div>
    </div>

    <div class="taupe-card" style="margin-bottom:24px;">
      <div class="dropzone-editorial" id="resume-dropzone" onclick="$('#resume-file-input').click()">
        <div style="margin-bottom:8px;">${ICON.upload()}</div>
        <div style="font-size:15px; font-weight:500; color:var(--color-ink);">Upload PDF resume for review &amp; structured extraction</div>
        <div class="body-sm" style="margin-top:4px;">Supports PDF or plain text up to 10MB · Raw text is discarded by default; you review before saving.</div>
        <input type="file" id="resume-file-input" accept=".pdf,application/pdf,.txt,text/plain" style="display:none">
      </div>

      <div id="profile-paste-box" style="display:none; margin-top:14px;">
        <textarea id="profile-paste-text" class="textarea-field" placeholder="Paste resume text..."></textarea>
        <div style="margin-top:8px; display:flex; justify-content:flex-end;">
          <button class="pill-btn filled sm" onclick="submitPastedResume('profile-paste-text', 'resume-status')">Parse for review</button>
        </div>
      </div>

      <div id="resume-status" style="display:none; margin-top:12px;"></div>
    </div>

    <div class="row-card" style="padding:32px; box-shadow:none; margin-bottom:24px;">
      <form id="profile-form" class="form-grid">
        <div class="form-field">
          <label>Name</label>
          <input class="input-field" name="name" id="f-name" value="${esc(p.name)}">
        </div>
        <div class="form-field">
          <label>Institution</label>
          <input class="input-field" name="institution" id="f-institution" value="${esc(p.institution)}">
        </div>
        <div class="form-field">
          <label>Degree</label>
          <input class="input-field" name="degree" id="f-degree" value="${esc(p.degree)}">
        </div>
        <div class="form-field">
          <label>Branch</label>
          <input class="input-field" name="branch" id="f-branch" value="${esc(p.branch)}">
        </div>
        <div class="form-field">
          <label>Current Year</label>
          <input class="input-field" name="current_year" id="f-current-year" type="number" min="1" max="5" value="${p.current_year}">
        </div>
        <div class="form-field">
          <label>Graduation Year</label>
          <input class="input-field" name="graduation_year" id="f-grad-year" type="number" value="${p.graduation_year}">
        </div>
        <div class="form-field">
          <label>CGPA / CPI</label>
          <input class="input-field" name="cgpa" id="f-cgpa" type="number" step="0.01" min="0" max="10" value="${p.cgpa}">
        </div>
        <div class="form-field">
          <label>Funding Preference</label>
          <select class="select-field" name="funding_preference" id="f-funding-pref">
            <option value="PRIORITIZE_PAID" ${p.funding_preference === "PRIORITIZE_PAID" ? "selected" : ""}>Prioritize Paid</option>
            <option value="PAID_ONLY" ${p.funding_preference === "PAID_ONLY" ? "selected" : ""}>Paid Only</option>
            <option value="ALL" ${p.funding_preference === "ALL" ? "selected" : ""}>All Opportunities</option>
          </select>
        </div>
        <div class="form-field full">
          <label>Technical Skills</label>
          <input class="input-field" name="skills" id="f-skills" value="${esc(p.skills)}">
        </div>
        <div class="form-field full">
          <label>Languages</label>
          <input class="input-field" name="languages" id="f-languages" value="${esc(p.languages)}">
        </div>
        <div class="form-field full">
          <label>Relevant Coursework</label>
          <input class="input-field" name="coursework" id="f-coursework" value="${esc(p.coursework || "")}" placeholder="e.g. Data Structures, Operating Systems, Cryptography, Computer Networks">
        </div>
        <div class="form-field full">
          <label>Technical Interests</label>
          <textarea class="textarea-field" name="technical_interests" id="f-tech-interests">${esc(p.technical_interests)}</textarea>
        </div>
        <div class="form-field full">
          <label>Research Interests</label>
          <textarea class="textarea-field" name="research_interests" id="f-research-interests">${esc(p.research_interests)}</textarea>
        </div>
        <div class="form-field">
          <label>GitHub URL</label>
          <input class="input-field" id="f-link-github" value="${esc(links.github || "")}" placeholder="https://github.com/username">
        </div>
        <div class="form-field">
          <label>LinkedIn / Portfolio URL</label>
          <input class="input-field" id="f-link-linkedin" value="${esc(links.linkedin || links.website || "")}" placeholder="https://linkedin.com/in/username">
        </div>
        <div class="form-field">
          <label>Preferred Locations</label>
          <input class="input-field" name="preferred_locations" id="f-locations" value="${esc(p.preferred_locations || p.location_preference || "India, Worldwide, Remote")}">
        </div>
        <div class="form-field">
          <label>Target Season</label>
          <input class="input-field" name="target_season" id="f-season" value="${esc(p.target_season || "Summer 2027")}">
        </div>
        <div class="form-field">
          <label>International Fellowships</label>
          <select class="select-field" name="open_to_international" id="f-intl">
            <option value="1" ${p.open_to_international !== 0 ? "selected" : ""}>Open to International</option>
            <option value="0" ${p.open_to_international === 0 ? "selected" : ""}>Domestic Only</option>
          </select>
        </div>
        <div class="form-field">
          <label>Passport Held</label>
          <select class="select-field" name="passport_held" id="f-passport">
            <option value="1" ${p.passport_held !== 0 ? "selected" : ""}>Yes</option>
            <option value="0" ${p.passport_held === 0 ? "selected" : ""}>No</option>
          </select>
        </div>
        <div class="form-field">
          <label>Relocation</label>
          <select class="select-field" name="willing_to_relocate" id="f-relocate">
            <option value="1" ${p.willing_to_relocate ? "selected" : ""}>Willing to relocate</option>
            <option value="0" ${!p.willing_to_relocate ? "selected" : ""}>Prefer remote</option>
          </select>
        </div>
        <div class="form-field">
          <label>Preferred Duration</label>
          <input class="input-field" name="preferred_duration" id="f-duration" value="${esc(p.preferred_duration)}">
        </div>
        <div class="form-field">
          <label>Notification Email (Opt-In Alerts)</label>
          <input class="input-field" type="email" name="email" id="f-email" value="${esc(p.email || "")}" placeholder="Optional email for deadline digests">
        </div>
        <div class="form-field">
          <label>Email Notifications</label>
          <select class="select-field" name="email_notifications_enabled" id="f-email-optin">
            <option value="0" ${!p.email_notifications_enabled ? "selected" : ""}>Dashboard-Only (Default)</option>
            <option value="1" ${p.email_notifications_enabled ? "selected" : ""}>Opt-In Deadline Alerts Enabled</option>
          </select>
        </div>
        <div class="form-field full">
          <label>Availability</label>
          <input class="input-field" name="availability" id="f-availability" value="${esc(p.availability)}">
        </div>
        <div class="form-field full">
          <label>Directives</label>
          <textarea class="textarea-field" name="preferences" id="f-preferences">${esc(p.preferences)}</textarea>
        </div>
        <div class="form-field full" style="flex-direction:row; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span class="body-sm" style="color:var(--color-ash);">
            ${p.resume_uploaded_at ? `Structured resume last confirmed: ${esc(p.resume_uploaded_at)} (Raw text not stored)` : "Manual / baseline calibration"}
          </span>
          <div style="display:flex; gap:8px;">
            ${p.email && p.email_notifications_enabled ? `<button type="button" class="pill-btn outline sm" onclick="sendTestNotificationEmail()">Send Test Alert</button>` : ""}
            <button type="submit" class="pill-btn filled">Save &amp; recalculate</button>
          </div>
        </div>
      </form>
    </div>

    <!-- Structured Resume Provenance Sections -->
    <div class="editorial-two-col">
      <div class="row-card" style="padding:20px; box-shadow:none;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="caption-label">Projects (${(p.projects || []).length})</span>
          <button class="pill-btn outline xs" onclick="toggleInlinePanel('add-proj-inline')">${ICON.plus()} Add</button>
        </div>
        <div id="add-proj-inline" style="display:none; margin-bottom:12px;">
          <div class="form-grid">
            <div class="form-field full"><input class="input-field" id="np-title" placeholder="Project Title"></div>
            <div class="form-field full"><input class="input-field" id="np-tech" placeholder="Tech Stack (e.g. Python, Docker)"></div>
            <div class="form-field full"><textarea class="textarea-field" id="np-desc" placeholder="Concise factual description..."></textarea></div>
            <div class="form-field full" style="flex-direction:row; justify-content:flex-end;">
              <button type="button" class="pill-btn filled xs" onclick="addProfileSectionItem('projects')">Save Project</button>
            </div>
          </div>
        </div>
        <div class="card-stack">
          ${(p.projects || []).length ? p.projects.map(pr => `
            <div style="border-bottom:1px solid var(--color-stone); padding-bottom:10px;">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <strong style="font-size:13px;">${esc(pr.title)}</strong>
                <button class="ghost-link" style="font-size:11px;" onclick="deleteProfileSectionItem('projects', ${pr.id})">Remove</button>
              </div>
              ${pr.tech_stack ? `<div class="mono-inline" style="font-size:11px;">${esc(pr.tech_stack)}</div>` : ""}
              ${pr.description ? `<div class="body-sm" style="font-size:12px; margin-top:4px;">${esc(pr.description)}</div>` : ""}
            </div>
          `).join("") : `<div class="body-sm" style="color:var(--color-ash);">No projects saved yet. Upload a resume or add one manually.</div>`}
        </div>
      </div>

      <div class="row-card" style="padding:20px; box-shadow:none;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="caption-label">Experience &amp; Publications (${(p.experiences || []).length + (p.publications || []).length})</span>
          <button class="pill-btn outline xs" onclick="toggleInlinePanel('add-exp-inline')">${ICON.plus()} Add</button>
        </div>
        <div id="add-exp-inline" style="display:none; margin-bottom:12px;">
          <div class="form-grid">
            <div class="form-field full"><input class="input-field" id="ne-org" placeholder="Organization / Lab"></div>
            <div class="form-field"><input class="input-field" id="ne-role" placeholder="Role (e.g. Research Intern)"></div>
            <div class="form-field"><input class="input-field" id="ne-dur" placeholder="Duration"></div>
            <div class="form-field full"><textarea class="textarea-field" id="ne-desc" placeholder="Work summary..."></textarea></div>
            <div class="form-field full" style="flex-direction:row; justify-content:flex-end;">
              <button type="button" class="pill-btn filled xs" onclick="addProfileSectionItem('experiences')">Save Experience</button>
            </div>
          </div>
        </div>
        <div class="card-stack">
          ${(p.experiences || []).map(ex => `
            <div style="border-bottom:1px solid var(--color-stone); padding-bottom:10px;">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <strong style="font-size:13px;">${esc(ex.role || "Member")} · ${esc(ex.organization)}</strong>
                <button class="ghost-link" style="font-size:11px;" onclick="deleteProfileSectionItem('experiences', ${ex.id})">Remove</button>
              </div>
              ${ex.duration ? `<div class="mono-inline" style="font-size:11px;">${esc(ex.duration)}</div>` : ""}
              ${ex.description ? `<div class="body-sm" style="font-size:12px; margin-top:4px;">${esc(ex.description)}</div>` : ""}
            </div>
          `).join("")}
          ${(p.publications || []).map(pub => `
            <div style="border-bottom:1px solid var(--color-stone); padding-bottom:10px;">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <strong style="font-size:13px;">Paper: ${esc(pub.title)}</strong>
                <button class="ghost-link" style="font-size:11px;" onclick="deleteProfileSectionItem('publications', ${pub.id})">Remove</button>
              </div>
              <div class="mono-inline" style="font-size:11px;">${esc([pub.venue, pub.year].filter(Boolean).join(" · "))}</div>
            </div>
          `).join("")}
          ${!(p.experiences || []).length && !(p.publications || []).length ? `<div class="body-sm" style="color:var(--color-ash);">No research experience or publications listed yet.</div>` : ""}
        </div>
      </div>
    </div>
  `;

  bindDropzone("resume-dropzone", "resume-file-input", "resume-status");

  $("#profile-form").onsubmit = async e => {
    e.preventDefault();
    try {
      const payload = Object.fromEntries(new FormData(e.target));
      payload.portfolio_links = {
        github: ($("#f-link-github")?.value || "").trim(),
        linkedin: ($("#f-link-linkedin")?.value || "").trim()
      };
      await api("/api/profile", { method: "PUT", body: JSON.stringify(payload) });
      toast("Profile saved — scores recalculated");
      loadPage("profile");
    } catch (err) {
      toast(err.message);
    }
  };
}

async function addProfileSectionItem(type) {
  try {
    let body = {};
    if (type === "projects") {
      body = {
        title: ($("#np-title")?.value || "").trim(),
        tech_stack: ($("#np-tech")?.value || "").trim(),
        description: ($("#np-desc")?.value || "").trim()
      };
    } else if (type === "experiences") {
      body = {
        organization: ($("#ne-org")?.value || "").trim(),
        role: ($("#ne-role")?.value || "").trim(),
        duration: ($("#ne-dur")?.value || "").trim(),
        description: ($("#ne-desc")?.value || "").trim()
      };
    }
    await api(`/api/profile/sections/${type}`, { method: "POST", body: JSON.stringify(body) });
    toast("Added to profile");
    loadPage("profile");
  } catch (err) {
    toast(err.message);
  }
}

async function deleteProfileSectionItem(type, id) {
  try {
    await api(`/api/profile/sections/${type}/${id}`, { method: "DELETE" });
    toast("Removed from profile");
    loadPage("profile");
  } catch (err) {
    toast(err.message);
  }
}

async function exportProfileData() {
  try {
    const data = await api("/api/profile/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `opportunity-radar-profile-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast("Profile JSON exported");
  } catch (err) {
    toast(err.message);
  }
}

async function deleteResumeData() {
  if (!confirm("Delete all resume-imported projects, experiences, and publications? Manually edited core fields will be kept.")) return;
  try {
    await api("/api/profile/resume-data", { method: "DELETE" });
    toast("Resume-imported data deleted");
    loadPage("profile");
  } catch (err) {
    toast(err.message);
  }
}

async function sendTestNotificationEmail() {
  try {
    const res = await api("/api/notifications/test-email", { method: "POST" });
    toast(res.sent ? "Test alert email sent!" : `Skipped: ${res.reason || "SMTP not configured"}`);
  } catch (err) {
    toast(err.message);
  }
}

// ==========================================
// SHARED RESUME & UI HELPERS
// ==========================================
function toggleInlinePanel(id) {
  const el = $("#" + id);
  if (el) el.style.display = el.style.display === "none" ? "block" : "none";
}

function togglePasteResume(id) {
  toggleInlinePanel(id);
}

function bindDropzone(zoneId, inputId, statusId) {
  const dropzone = $("#" + zoneId);
  const input = $("#" + inputId);
  if (!dropzone || !input) return;

  dropzone.ondragover = e => { e.preventDefault(); dropzone.classList.add("dragover"); };
  dropzone.ondragleave = () => dropzone.classList.remove("dragover");
  dropzone.ondrop = e => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files?.[0]) processResumeFile(e.dataTransfer.files[0], statusId);
  };
  input.onchange = e => {
    if (e.target.files?.[0]) processResumeFile(e.target.files[0], statusId);
  };
}

async function submitPastedResume(textareaId, statusId) {
  const text = ($("#" + textareaId)?.value || "").trim();
  if (text.length < 20) return toast("Paste at least 20 characters of resume text");
  await sendResumeData({ text }, statusId);
}

function processResumeFile(file, statusId) {
  const statusBox = $("#" + statusId);
  if (statusBox) {
    statusBox.style.display = "block";
    statusBox.innerHTML = `<div class="body-sm" style="display:flex; align-items:center; gap:8px;">${ICON.spinnerLive()} Reading ${esc(file.name)}...</div>`;
  }
  const reader = new FileReader();
  reader.onload = async () => {
    await sendResumeData({ filename: file.name, base64: reader.result }, statusId);
  };
  reader.onerror = () => {
    if (statusBox) statusBox.innerHTML = `<div class="body-sm">Failed to read file.</div>`;
  };
  reader.readAsDataURL(file);
}

async function sendResumeData(payload, statusId) {
  const statusBox = $("#" + statusId);
  if (statusBox) {
    statusBox.style.display = "block";
    statusBox.innerHTML = `<div class="body-sm" style="display:flex; align-items:center; gap:8px;">${ICON.spinnerLive()} Extracting education, projects &amp; skills for review...</div>`;
  }
  try {
    const res = await api("/api/profile/upload-resume", {
      method: "POST",
      body: JSON.stringify({ ...payload, previewOnly: true })
    });
    const ex = res.extracted || {};
    pendingResumeReview = ex;

    if (statusBox) {
      statusBox.innerHTML = `
        <div class="row-card" style="padding:18px; box-shadow:none; border:1px solid var(--color-stone);">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <span class="caption-label">Review Extracted Resume (Not Saved Yet · Raw Text Discarded)</span>
            <span class="tag-pill mono">${esc(ex.provenance?.parser || "parser")}</span>
          </div>
          <div class="compare-grid" style="margin-bottom:10px;">
            <div class="compare-cell"><strong>Name:</strong> ${esc(ex.name || "—")}</div>
            <div class="compare-cell"><strong>Degree / Branch:</strong> ${esc([ex.degree, ex.branch].filter(Boolean).join(" · ") || "—")}</div>
            <div class="compare-cell"><strong>Institution:</strong> ${esc(ex.institution || "—")}</div>
            <div class="compare-cell"><strong>CGPA / Grad:</strong> ${esc([ex.cgpa, ex.graduation_year].filter(Boolean).join(" · ") || "—")}</div>
          </div>
          <div class="body-sm" style="margin-bottom:8px;"><strong>Skills:</strong> ${esc(ex.skills || "None detected")}</div>
          <div class="body-sm" style="margin-bottom:8px;">
            <strong>Structured Sections Found:</strong>
            ${(ex.projects || []).length} project(s) · ${(ex.experiences || []).length} experience(s) · ${(ex.publications || []).length} publication(s)
          </div>
          <label style="display:flex; align-items:center; gap:8px; font-size:12px; color:var(--color-graphite); margin:10px 0;">
            <input type="checkbox" id="resume-consent-checkbox" checked>
            I confirm these extracted details are accurate and consent to storing only structured profile sections (raw PDF/text is discarded).
          </label>
          <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
            <button type="button" class="pill-btn outline xs" onclick="cancelResumeReview('${esc(statusId)}')">Discard</button>
            <button type="button" class="pill-btn filled xs" onclick="confirmResumeImport('${esc(statusId)}')">${ICON.check()} Confirm &amp; Import to Profile</button>
          </div>
        </div>
      `;
    }
    toast("Resume parsed — review extracted fields and confirm to save");
  } catch (err) {
    if (statusBox) statusBox.innerHTML = `<div class="body-sm" style="color:#991b1b;">Error: ${esc(err.message)}</div>`;
    toast(err.message);
  }
}

function cancelResumeReview(statusId) {
  pendingResumeReview = null;
  const statusBox = $("#" + statusId);
  if (statusBox) { statusBox.style.display = "none"; statusBox.innerHTML = ""; }
}

async function confirmResumeImport(statusId) {
  if (!pendingResumeReview) return;
  const consented = $("#resume-consent-checkbox")?.checked;
  if (!consented) return toast("Please confirm accuracy & consent checkbox before saving.");

  try {
    const res = await api("/api/profile/confirm-import", {
      method: "POST",
      body: JSON.stringify({ ...pendingResumeReview, consent: true })
    });
    const prof = res.profile;
    pendingResumeReview = null;
    const statusBox = $("#" + statusId);
    if (statusBox) {
      statusBox.innerHTML = `
        <div class="row-card" style="padding:14px 18px; box-shadow:none; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <span class="body-sm" style="color:var(--color-ink);">
            ${ICON.check()} Confirmed &amp; saved profile for <strong>${esc(prof.name)}</strong> (${(prof.projects || []).length} projects imported; raw text discarded)
          </span>
          <button class="pill-btn filled xs" onclick="loadPage('opportunities')">View matches ${ICON.arrowRight()}</button>
        </div>
      `;
    }
    refreshGlobalBadges();
    toast("Structured resume imported & scores recalculated");
    if (currentPage === "profile") loadPage("profile");
  } catch (err) {
    toast(err.message);
  }
}

function formatEnum(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

function formatFundingShort(val) {
  const map = {
    FULLY_FUNDED: "Fully Funded",
    SUBSTANTIALLY_FUNDED: "Substantially Funded",
    PARTIALLY_FUNDED: "Partially Funded",
    STIPEND_ONLY: "Stipend Only",
    UNFUNDED: "Unfunded",
    UNKNOWN: "Funding Unstated"
  };
  return map[val] || formatEnum(val || "Funding Unstated");
}

// ==========================================
// INITIALIZE
// ==========================================
window.addEventListener("DOMContentLoaded", () => {
  initNav();
  loadPage("frontier");
});
