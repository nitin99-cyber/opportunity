import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state } from "../core/state.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";
import { renderPublicOppCard } from "../components/opp-card.js";
import { openOpportunityDrawer } from "../components/opp-drawer.js";
import { renderEmptyState, renderLoadingSkeleton, renderErrorState } from "../components/empty-state.js";

export async function renderPublicExplore(root) {
  const f = state.publicFilters;

  const shellHtml = `
    <section class="band-paper" style="padding:36px 0;">
      <div class="container-xl stack-md">
        <div class="row-between">
          <div class="stack-sm">
            <span class="kicker">Public Catalogue</span>
            <h1 class="heading-lg">Explore Global Opportunities</h1>
            <p class="body-md">Browse publicly verified internship, fellowship, and laboratory calls without signing in. Sign in to score personalized eligibility and prepare application kits.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="pub-exp-signin">Sign in for personal match ${ICON.arrowRight("sm")}</button>
        </div>

        <div class="card-recessed grid-4" style="gap:12px;">
          <div class="field" style="grid-column:span 2;">
            <label>Keyword or Organization</label>
            <input type="search" id="pub-q" class="input" placeholder="Search title, IIT, CERN, lab, skill…" value="${esc(f.q)}">
          </div>
          <div class="field">
            <label>Region</label>
            <select id="pub-region" class="select">
              ${["Worldwide", "India", "Europe", "North America", "Asia"].map(r => `<option value="${r}" ${f.region === r ? "selected" : ""}>${r}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Country</label>
            <input type="text" id="pub-country" class="input" placeholder="All countries (e.g. India, Switzerland)" value="${f.country === "ALL" ? "" : esc(f.country)}">
          </div>
          <div class="field">
            <label>Opportunity Type</label>
            <select id="pub-category" class="select">
              <option value="ALL" ${f.category === "ALL" ? "selected" : ""}>All Types</option>
              <option value="SUMMER_INTERNSHIP" ${f.category === "SUMMER_INTERNSHIP" ? "selected" : ""}>Summer Internship</option>
              <option value="WINTER_INTERNSHIP" ${f.category === "WINTER_INTERNSHIP" ? "selected" : ""}>Winter Internship</option>
              <option value="FELLOWSHIP" ${f.category === "FELLOWSHIP" ? "selected" : ""}>Fellowship</option>
              <option value="RESEARCH_INTERNSHIP" ${f.category === "RESEARCH_INTERNSHIP" ? "selected" : ""}>Research Internship</option>
              <option value="PROJECT_ASSISTANT" ${f.category === "PROJECT_ASSISTANT" ? "selected" : ""}>Project Assistant</option>
              <option value="GOV_INTERNSHIP" ${f.category === "GOV_INTERNSHIP" ? "selected" : ""}>Government</option>
            </select>
          </div>
          <div class="field">
            <label>Funding</label>
            <select id="pub-funding" class="select">
              <option value="ALL" ${f.funding === "ALL" ? "selected" : ""}>All Funding</option>
              <option value="FULLY_FUNDED" ${f.funding === "FULLY_FUNDED" ? "selected" : ""}>Fully Funded</option>
              <option value="SUBSTANTIALLY_FUNDED" ${f.funding === "SUBSTANTIALLY_FUNDED" ? "selected" : ""}>Substantially Funded+</option>
              <option value="PAID" ${f.funding === "PAID" ? "selected" : ""}>Paid / Stipend</option>
            </select>
          </div>
          <div class="field">
            <label>Work Mode</label>
            <select id="pub-mode" class="select">
              <option value="ALL" ${f.work_mode === "ALL" ? "selected" : ""}>All Modes</option>
              <option value="ON_SITE" ${f.work_mode === "ON_SITE" ? "selected" : ""}>On-site</option>
              <option value="HYBRID" ${f.work_mode === "HYBRID" ? "selected" : ""}>Hybrid</option>
              <option value="REMOTE" ${f.work_mode === "REMOTE" ? "selected" : ""}>Remote</option>
            </select>
          </div>
          <div class="field">
            <label>Season &amp; Status</label>
            <div class="row-wrap" style="gap:6px;">
              <select id="pub-season" class="select" style="flex:1;">
                <option value="ALL" ${f.season === "ALL" ? "selected" : ""}>All Seasons</option>
                <option value="Summer 2027" ${f.season === "Summer 2027" ? "selected" : ""}>Summer 2027</option>
                <option value="Winter 2026" ${f.season === "Winter 2026" ? "selected" : ""}>Winter 2026</option>
              </select>
              <select id="pub-status" class="select" style="flex:1;">
                <option value="ALL" ${f.application_status === "ALL" ? "selected" : ""}>Any Status</option>
                <option value="OPEN" ${f.application_status === "OPEN" ? "selected" : ""}>Open</option>
                <option value="UPCOMING" ${f.application_status === "UPCOMING" ? "selected" : ""}>Upcoming</option>
                <option value="CLOSED" ${f.application_status === "CLOSED" ? "selected" : ""}>Closed</option>
              </select>
            </div>
          </div>
        </div>

        <div class="row-between">
          <span class="body-sm badge-mono" id="pub-count-label">Loading public catalogue…</span>
          <button type="button" class="btn btn-ghost btn-xs" id="pub-reset-btn">Reset filters</button>
        </div>

        <div id="pub-explore-results">${renderLoadingSkeleton(3)}</div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/explore", shellHtml);
  bindPublicShellEvents(root);

  root.querySelector("#pub-exp-signin").onclick = () => navigate(state.signedIn ? "/dashboard/explore" : "/signin");

  async function loadPublicList() {
    const host = root.querySelector("#pub-explore-results");
    const countLabel = root.querySelector("#pub-count-label");
    const qp = new URLSearchParams({ public: "1", sort: "newest" });
    if (f.q) qp.set("q", f.q);
    if (f.region && f.region !== "Worldwide") qp.set("region", f.region);
    if (f.country && f.country !== "ALL") qp.set("country", f.country);
    if (f.category && f.category !== "ALL") qp.set("category", f.category);
    if (f.funding && f.funding !== "ALL") qp.set("funding", f.funding);
    if (f.work_mode && f.work_mode !== "ALL") qp.set("work_mode", f.work_mode);
    if (f.season && f.season !== "ALL") qp.set("season", f.season);
    if (f.application_status && f.application_status !== "ALL") qp.set("application_status", f.application_status);

    try {
      const opps = await api(`/api/opportunities?${qp.toString()}`);
      countLabel.textContent = `${opps.length} public opportunities`;
      if (!opps.length) {
        host.innerHTML = renderEmptyState({
          title: "No public opportunities match these filters",
          description: "Broaden your region, season, or funding filter to browse the global database.",
          actionLabel: "Reset filters",
          actionId: "pub-empty-reset"
        });
        host.querySelector("#pub-empty-reset").onclick = () => {
          Object.assign(f, { q: "", region: "Worldwide", country: "ALL", category: "ALL", funding: "ALL", work_mode: "ALL", season: "ALL", application_status: "ALL" });
          renderPublicExplore(root);
        };
        return;
      }

      host.innerHTML = `<div class="grid-3">${opps.map(renderPublicOppCard).join("")}</div>`;
      host.querySelectorAll('[data-action="inspect-public"]').forEach(btn => {
        btn.onclick = () => openOpportunityDrawer(btn.dataset.id, { isPublic: true });
      });
      host.querySelectorAll('[data-action="match-in-dash"]').forEach(btn => {
        btn.onclick = () => navigate(state.signedIn ? "/dashboard/explore" : "/signin");
      });
    } catch (err) {
      host.innerHTML = renderErrorState(err.message, "pub-retry-btn");
      const retry = host.querySelector("#pub-retry-btn");
      if (retry) retry.onclick = loadPublicList;
    }
  }

  const syncAndLoad = () => {
    f.q = root.querySelector("#pub-q").value.trim();
    f.region = root.querySelector("#pub-region").value;
    f.country = root.querySelector("#pub-country").value.trim() || "ALL";
    f.category = root.querySelector("#pub-category").value;
    f.funding = root.querySelector("#pub-funding").value;
    f.work_mode = root.querySelector("#pub-mode").value;
    f.season = root.querySelector("#pub-season").value;
    f.application_status = root.querySelector("#pub-status").value;
    loadPublicList();
  };

  root.querySelector("#pub-q").onkeydown = e => { if (e.key === "Enter") syncAndLoad(); };
  root.querySelector("#pub-country").onkeydown = e => { if (e.key === "Enter") syncAndLoad(); };
  ["#pub-region", "#pub-category", "#pub-funding", "#pub-mode", "#pub-season", "#pub-status"].forEach(id => {
    root.querySelector(id).onchange = syncAndLoad;
  });
  root.querySelector("#pub-reset-btn").onclick = () => {
    Object.assign(f, { q: "", region: "Worldwide", country: "ALL", category: "ALL", funding: "ALL", work_mode: "ALL", season: "ALL", application_status: "ALL" });
    renderPublicExplore(root);
  };

  loadPublicList();
}
