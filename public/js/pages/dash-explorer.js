import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { state, resetExplorerDefaults, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderDashboardOppCard } from "../components/opp-card.js";
import { openOpportunityDrawer } from "../components/opp-drawer.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

export async function renderDashExplorer(root) {
  root.innerHTML = renderDashboardShell("/dashboard/explore", renderLoadingSkeleton(4));
  bindDashboardShellEvents(root);
  await refreshDashboardState().catch(() => {});

  const f = state.explorerFilters;
  const advancedKeys = [
    f.country && f.country !== "ALL",
    f.work_mode && f.work_mode !== "ALL",
    f.institution_type && f.institution_type !== "ALL",
    f.application_status && f.application_status !== "ALL",
    f.eligibility && f.eligibility !== "ALL",
    f.verification && f.verification !== "ALL",
    f.sort && f.sort !== "score"
  ];
  const activeAdvancedCount = advancedKeys.filter(Boolean).length;
  let moreFiltersOpen = activeAdvancedCount > 0;

  const shellBody = `
    <section class="page-intro animate-reveal">
      <div class="stack-sm">
        <span class="kicker">Opportunity Explorer</span>
        <h1 class="heading-lg">Global Discovery Workspace</h1>
        <p class="body-md">Defaults: Worldwide · All types · Fully funded preferred · All modes · Summer 2027.</p>
      </div>
      <div class="row-wrap">
        <button type="button" class="btn btn-primary btn-sm" id="exp-live-scan-btn">${ICON.sparkles("sm")} Scan Live for My Resume</button>
        <button type="button" class="btn btn-secondary btn-sm" id="exp-launchers-btn">${ICON.external("sm")} LinkedIn &amp; Startup Search</button>
        <button type="button" class="btn btn-secondary btn-sm" id="exp-verify-btn">${ICON.shield("sm")} Verify Link / Photo</button>
        <button type="button" class="btn btn-secondary btn-sm" id="exp-reset-btn">Reset to Defaults</button>
        <button type="button" class="btn btn-secondary btn-sm" id="exp-add-btn">${ICON.plus("sm")} Add Opportunity</button>
      </div>
    </section>

    <section class="card row-between animate-reveal" style="padding:14px 18px; gap:12px;">
      <div class="stack-sm" style="flex:1; min-width:240px;">
        <strong style="font-size:13px;">Personalized Live Web Sweep (Uses Your Resume Skills &amp; Preferences)</strong>
        <span class="body-sm">Search MNC career portals, YC/startup ATS boards, LinkedIn hiring posts, or academic labs — not generic spam.</span>
      </div>
      <div class="row-wrap">
        <select id="exp-sweep-scope" class="select" style="width:auto; min-width:190px;">
          <option value="ALL">All Authentic Sources</option>
          <option value="TECH_MNC">Tech MNCs &amp; Big Tech</option>
          <option value="STARTUP">Startups (YC / ATS / Wellfound)</option>
          <option value="LINKEDIN_PEOPLE">LinkedIn Jobs &amp; Founder Posts</option>
          <option value="ACADEMIC">IIT / NIT / IIIT / Gov / Global</option>
        </select>
        <button type="button" class="btn btn-primary btn-xs" id="exp-sweep-go">Run Sweep</button>
      </div>
    </section>

    <section class="card-recessed stack-md animate-reveal animate-delay-1" aria-label="Search and filters">
      <div class="row-between">
        <h2 class="heading-sm" style="margin:0;">Search &amp; Essential Filters</h2>
        <button type="button" class="btn btn-secondary btn-sm" id="exp-more-toggle" aria-expanded="${moreFiltersOpen ? "true" : "false"}" aria-controls="exp-more-filters">
          <span>${moreFiltersOpen ? "Hide Extra Filters" : "More Filters"}</span>
          ${activeAdvancedCount > 0 ? `<span class="badge badge-primary">${activeAdvancedCount}</span>` : ""}
        </button>
      </div>

      <div class="grid-4" style="gap:12px;">
        <div class="field" style="grid-column:1 / -1;">
          <label for="exp-q">Search Opportunities (Keyword, Organization, Research Area, Skills)</label>
          <input type="search" id="exp-q" class="input" placeholder="e.g. cryptography, IIT Bombay, CERN, ML…" value="${esc(f.q)}">
        </div>

        <div class="field">
          <label for="exp-region">Region</label>
          <select id="exp-region" class="select">
            ${["Worldwide", "India", "Europe", "North America", "Asia"].map(r => `<option value="${r}" ${f.region === r ? "selected" : ""}>${r}</option>`).join("")}
          </select>
        </div>

        <div class="field">
          <label for="exp-cat">Opportunity Type</label>
          <select id="exp-cat" class="select">
            <option value="ALL" ${f.category === "ALL" ? "selected" : ""}>All Opportunities</option>
            <option value="SUMMER_INTERNSHIP" ${f.category === "SUMMER_INTERNSHIP" ? "selected" : ""}>Summer Internship</option>
            <option value="WINTER_INTERNSHIP" ${f.category === "WINTER_INTERNSHIP" ? "selected" : ""}>Winter Internship</option>
            <option value="FELLOWSHIP" ${f.category === "FELLOWSHIP" ? "selected" : ""}>Fellowship</option>
            <option value="RESEARCH_INTERNSHIP" ${f.category === "RESEARCH_INTERNSHIP" ? "selected" : ""}>Research Internship</option>
            <option value="PROJECT_ASSISTANT" ${f.category === "PROJECT_ASSISTANT" ? "selected" : ""}>Project Assistant</option>
            <option value="GOV_INTERNSHIP" ${f.category === "GOV_INTERNSHIP" ? "selected" : ""}>Government Internship</option>
          </select>
        </div>

        <div class="field">
          <label for="exp-fund">Funding Preference</label>
          <select id="exp-fund" class="select">
            <option value="FULLY_FUNDED_PREFERRED" ${f.funding === "FULLY_FUNDED_PREFERRED" ? "selected" : ""}>Fully Funded Preferred</option>
            <option value="FULLY_FUNDED" ${f.funding === "FULLY_FUNDED" ? "selected" : ""}>Fully Funded Only</option>
            <option value="SUBSTANTIALLY_FUNDED" ${f.funding === "SUBSTANTIALLY_FUNDED" ? "selected" : ""}>Substantially Funded+</option>
            <option value="PARTIALLY_FUNDED" ${f.funding === "PARTIALLY_FUNDED" ? "selected" : ""}>Partially Funded</option>
            <option value="STIPEND_ONLY" ${f.funding === "STIPEND_ONLY" ? "selected" : ""}>Stipend Only</option>
            <option value="UNFUNDED" ${f.funding === "UNFUNDED" ? "selected" : ""}>Unfunded</option>
            <option value="PAID" ${f.funding === "PAID" ? "selected" : ""}>Paid / Stipend</option>
            <option value="ALL" ${f.funding === "ALL" ? "selected" : ""}>All Funding</option>
          </select>
        </div>

        <div class="field">
          <label for="exp-season">Season</label>
          <select id="exp-season" class="select">
            <option value="Summer 2027" ${f.season === "Summer 2027" ? "selected" : ""}>Summer 2027</option>
            <option value="Winter 2026" ${f.season === "Winter 2026" ? "selected" : ""}>Winter 2026</option>
            <option value="ALL" ${f.season === "ALL" ? "selected" : ""}>All Seasons</option>
          </select>
        </div>
      </div>

      <div id="exp-more-filters" class="stack-md ${moreFiltersOpen ? "" : "hidden"}" style="padding-top:12px; border-top:1px solid var(--border-subtle);">
        <div class="stack-sm">
          <div class="label-sm-caps">Location, Organization &amp; Sort</div>
          <div class="grid-4" style="gap:12px;">
            <div class="field">
              <label for="exp-country">Country</label>
              <input type="text" id="exp-country" class="input" placeholder="All countries" value="${f.country === "ALL" ? "" : esc(f.country)}">
            </div>

            <div class="field">
              <label for="exp-mode">Work Mode</label>
              <select id="exp-mode" class="select">
                <option value="ALL" ${f.work_mode === "ALL" ? "selected" : ""}>All Modes</option>
                <option value="ON_SITE" ${f.work_mode === "ON_SITE" ? "selected" : ""}>On-site</option>
                <option value="HYBRID" ${f.work_mode === "HYBRID" ? "selected" : ""}>Hybrid</option>
                <option value="REMOTE" ${f.work_mode === "REMOTE" ? "selected" : ""}>Remote</option>
              </select>
            </div>

            <div class="field">
              <label for="exp-inst">Organization Type</label>
              <select id="exp-inst" class="select">
                <option value="ALL" ${f.institution_type === "ALL" ? "selected" : ""}>All Organizations</option>
                <option value="COMPANY" ${f.institution_type === "COMPANY" ? "selected" : ""}>Tech MNCs &amp; Companies</option>
                <option value="STARTUP" ${f.institution_type === "STARTUP" ? "selected" : ""}>Startups</option>
                <option value="IIT" ${f.institution_type === "IIT" ? "selected" : ""}>IITs (23)</option>
                <option value="NIT" ${f.institution_type === "NIT" ? "selected" : ""}>NITs (31)</option>
                <option value="IIIT" ${f.institution_type === "IIIT" ? "selected" : ""}>IIITs (26)</option>
                <option value="GOV_RESEARCH" ${f.institution_type === "GOV_RESEARCH" ? "selected" : ""}>Government Research Orgs</option>
                <option value="INTERNATIONAL" ${f.institution_type === "INTERNATIONAL" ? "selected" : ""}>International Universities &amp; Labs</option>
              </select>
            </div>

            <div class="field">
              <label for="exp-sort">Sort Order</label>
              <select id="exp-sort" class="select">
                <option value="score" ${f.sort === "score" ? "selected" : ""}>Recommended</option>
                <option value="relevance" ${f.sort === "relevance" ? "selected" : ""}>Relevance Score</option>
                <option value="funding" ${f.sort === "funding" ? "selected" : ""}>Funding Score</option>
                <option value="deadline" ${f.sort === "deadline" ? "selected" : ""}>Nearest Deadline</option>
                <option value="newest" ${f.sort === "newest" ? "selected" : ""}>Newest</option>
              </select>
            </div>
          </div>
        </div>

        <div class="stack-sm">
          <div class="label-sm-caps">Status, Eligibility &amp; Verification</div>
          <div class="grid-4" style="gap:12px;">
            <div class="field">
              <label for="exp-status">Application Status</label>
              <select id="exp-status" class="select">
                <option value="ALL" ${f.application_status === "ALL" ? "selected" : ""}>All Statuses</option>
                <option value="OPEN" ${f.application_status === "OPEN" ? "selected" : ""}>Open</option>
                <option value="UPCOMING" ${f.application_status === "UPCOMING" ? "selected" : ""}>Upcoming</option>
                <option value="PAUSED" ${f.application_status === "PAUSED" ? "selected" : ""}>Paused</option>
                <option value="CANCELLED" ${f.application_status === "CANCELLED" ? "selected" : ""}>Cancelled</option>
                <option value="CLOSED" ${f.application_status === "CLOSED" ? "selected" : ""}>Closed</option>
                <option value="UNKNOWN" ${f.application_status === "UNKNOWN" ? "selected" : ""}>Unknown</option>
              </select>
            </div>

            <div class="field">
              <label for="exp-elig">Eligibility</label>
              <select id="exp-elig" class="select">
                <option value="ALL" ${f.eligibility === "ALL" ? "selected" : ""}>All Eligibility</option>
                <option value="ELIGIBLE" ${f.eligibility === "ELIGIBLE" ? "selected" : ""}>Eligible</option>
                <option value="POSSIBLY_ELIGIBLE" ${f.eligibility === "POSSIBLY_ELIGIBLE" ? "selected" : ""}>Possibly Eligible</option>
                <option value="INSUFFICIENT_INFORMATION" ${f.eligibility === "INSUFFICIENT_INFORMATION" ? "selected" : ""}>Insufficient Info</option>
                <option value="INELIGIBLE" ${f.eligibility === "INELIGIBLE" ? "selected" : ""}>Ineligible</option>
              </select>
            </div>

            <div class="field">
              <label for="exp-verif">Verification State</label>
              <select id="exp-verif" class="select">
                <option value="ALL" ${f.verification === "ALL" ? "selected" : ""}>All Verification</option>
                <option value="VERIFIED" ${f.verification === "VERIFIED" ? "selected" : ""}>Verified</option>
                <option value="PARTIALLY_VERIFIED" ${f.verification === "PARTIALLY_VERIFIED" ? "selected" : ""}>Partially Verified</option>
                <option value="UNVERIFIED" ${f.verification === "UNVERIFIED" ? "selected" : ""}>Unverified</option>
                <option value="STALE" ${f.verification === "STALE" ? "selected" : ""}>Stale</option>
                <option value="CONFLICTED" ${f.verification === "CONFLICTED" ? "selected" : ""}>Conflicted</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="row-between">
      <h2 class="heading-sm" id="exp-count" style="margin:0;">Loading…</h2>
    </div>

    <div id="exp-list" class="stack-md">${renderLoadingSkeleton(4)}</div>
  `;

  root.innerHTML = renderDashboardShell("/dashboard/explore", shellBody);
  bindDashboardShellEvents(root);

  async function loadOpps() {
    const listHost = root.querySelector("#exp-list");
    const countEl = root.querySelector("#exp-count");
    const qp = new URLSearchParams();
    if (f.q) qp.set("q", f.q);
    if (f.region && f.region !== "Worldwide") qp.set("region", f.region);
    if (f.country && f.country !== "ALL") qp.set("country", f.country);
    if (f.institution_type && f.institution_type !== "ALL") qp.set("institution_type", f.institution_type);
    if (f.category && f.category !== "ALL") qp.set("category", f.category);
    if (f.funding) qp.set("funding", f.funding);
    if (f.work_mode && f.work_mode !== "ALL") qp.set("work_mode", f.work_mode);
    if (f.season && f.season !== "ALL") qp.set("season", f.season);
    if (f.application_status && f.application_status !== "ALL") qp.set("application_status", f.application_status);
    if (f.eligibility && f.eligibility !== "ALL") qp.set("eligibility", f.eligibility);
    if (f.verification && f.verification !== "ALL") qp.set("verification", f.verification);
    if (f.sort) qp.set("sort", f.sort);

    try {
      const opps = await api(`/api/opportunities?${qp.toString()}`);
      countEl.textContent = `${opps.length} matching opportunities`;
      if (!opps.length) {
        listHost.innerHTML = renderEmptyState({
          title: "No opportunities match your active filters",
          description: "Try resetting to the global defaults or broadening the season and funding filters.",
          actionLabel: "Reset to Defaults",
          actionId: "exp-empty-reset"
        });
        listHost.querySelector("#exp-empty-reset").onclick = () => {
          resetExplorerDefaults();
          renderDashExplorer(root);
        };
        return;
      }

      listHost.innerHTML = opps.map(o => renderDashboardOppCard(o)).join("");

      listHost.querySelectorAll('[data-action="inspect-dash"]').forEach(btn => {
        btn.onclick = () => openOpportunityDrawer(btn.dataset.id, { onChange: loadOpps });
      });
      listHost.querySelectorAll('[data-action="toggle-save"]').forEach(btn => {
        btn.onclick = async () => {
          await api(`/api/opportunities/${btn.dataset.id}`, { method: "PATCH", body: JSON.stringify({ saved: Number(btn.dataset.next) }) });
          showToast(Number(btn.dataset.next) ? "Saved to My Opportunities" : "Removed from saved");
          loadOpps();
        };
      });
      listHost.querySelectorAll('[data-action="toggle-ignore"]').forEach(btn => {
        btn.onclick = async () => {
          await api(`/api/opportunities/${btn.dataset.id}`, { method: "PATCH", body: JSON.stringify({ ignored: Number(btn.dataset.next) }) });
          showToast("Moved to Ignored in My Opportunities");
          loadOpps();
        };
      });
    } catch (err) {
      listHost.innerHTML = renderErrorState(err.message, "exp-retry");
      const r = listHost.querySelector("#exp-retry");
      if (r) r.onclick = loadOpps;
    }
  }

  const moreToggle = root.querySelector("#exp-more-toggle");
  const morePanel = root.querySelector("#exp-more-filters");

  const updateMoreToggleUi = () => {
    const activeCount = [
      f.country && f.country !== "ALL",
      f.work_mode && f.work_mode !== "ALL",
      f.institution_type && f.institution_type !== "ALL",
      f.application_status && f.application_status !== "ALL",
      f.eligibility && f.eligibility !== "ALL",
      f.verification && f.verification !== "ALL",
      f.sort && f.sort !== "score"
    ].filter(Boolean).length;
    if (!moreToggle || !morePanel) return;
    morePanel.classList.toggle("hidden", !moreFiltersOpen);
    moreToggle.setAttribute("aria-expanded", moreFiltersOpen ? "true" : "false");
    moreToggle.innerHTML = `<span>${moreFiltersOpen ? "Hide Extra Filters" : "More Filters"}</span>${activeCount > 0 ? `<span class="badge badge-primary">${activeCount}</span>` : ""}`;
  };

  if (moreToggle) {
    moreToggle.onclick = () => {
      moreFiltersOpen = !moreFiltersOpen;
      updateMoreToggleUi();
    };
  }

  const sync = () => {
    f.q = root.querySelector("#exp-q").value.trim();
    f.region = root.querySelector("#exp-region").value;
    f.country = root.querySelector("#exp-country").value.trim() || "ALL";
    f.institution_type = root.querySelector("#exp-inst").value;
    f.category = root.querySelector("#exp-cat").value;
    f.funding = root.querySelector("#exp-fund").value;
    f.work_mode = root.querySelector("#exp-mode").value;
    f.season = root.querySelector("#exp-season").value;
    f.application_status = root.querySelector("#exp-status").value;
    f.eligibility = root.querySelector("#exp-elig").value;
    f.verification = root.querySelector("#exp-verif").value;
    f.sort = root.querySelector("#exp-sort").value;
    updateMoreToggleUi();
    loadOpps();
  };

  root.querySelector("#exp-q").onkeydown = e => { if (e.key === "Enter") sync(); };
  root.querySelector("#exp-country").onkeydown = e => { if (e.key === "Enter") sync(); };
  ["#exp-region", "#exp-inst", "#exp-cat", "#exp-fund", "#exp-mode", "#exp-season", "#exp-status", "#exp-elig", "#exp-verif", "#exp-sort"].forEach(id => {
    root.querySelector(id).onchange = sync;
  });

  root.querySelector("#exp-verify-btn").onclick = () => { window.location.hash = "#/dashboard/verify"; };

  const runLiveSweep = async () => {
    const scope = root.querySelector("#exp-sweep-scope")?.value || "ALL";
    showToast(`Searching ${scope.replace(/_/g, " ")} tailored to your resume…`);
    try {
      const r = await api("/api/discovery/run", {
        method: "POST",
        body: JSON.stringify({
          run_type: "SEARCH",
          autoIngest: true,
          ingestLimit: 14,
          specs: { institution_scope: scope, keywords: f.q || "" }
        })
      });
      showToast(`Found ${r.urlsFound} URLs · +${r.opportunitiesCreated} added · ${r.opportunitiesUpdated} updated`);
      loadOpps();
    } catch (err) {
      showToast(err.message, "error");
    }
  };
  root.querySelector("#exp-live-scan-btn").onclick = runLiveSweep;
  root.querySelector("#exp-sweep-go").onclick = runLiveSweep;

  root.querySelector("#exp-launchers-btn").onclick = async () => {
    try {
      const res = await api("/api/discovery/launchers");
      const launchers = res.launchers || [];
      openModal({
        title: "Personalized LinkedIn, Startup & MNC Search",
        bodyHtml: `
          <div class="stack-md">
            <p class="body-sm">Pre-built live search links generated directly from your resume skills, target roles, and preferred locations. Opens verified portals without scraping walls.</p>
            ${launchers.map(l => `
              <div class="card-recessed row-between" style="padding:12px 14px;">
                <div style="flex:1; min-width:200px;">
                  <div class="row-wrap"><strong style="font-size:14px;">${esc(l.platform)}</strong> <span class="badge badge-verified" style="font-size:11px;">${esc(l.badge)}</span></div>
                  <p class="body-sm" style="margin-top:4px;">${esc(l.description)}</p>
                </div>
                <a class="btn btn-primary btn-xs" href="${esc(l.url)}" target="_blank" rel="noopener">Open Search ${ICON.external("sm")}</a>
              </div>
            `).join("")}
          </div>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="ln-close">Close</button>`,
        onMount: m => { m.querySelector("#ln-close").onclick = closeModal; }
      });
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  root.querySelector("#exp-reset-btn").onclick = () => {
    resetExplorerDefaults();
    showToast("Explorer filters reset to defaults");
    renderDashExplorer(root);
  };

  root.querySelector("#exp-add-btn").onclick = () => {
    openModal({
      title: "Add Opportunity Manually",
      bodyHtml: `
        <form id="add-opp-modal-form" class="grid-2" style="gap:12px;">
          <div class="field" style="grid-column:span 2;"><label>Title *</label><input name="title" class="input" required></div>
          <div class="field"><label>Organization *</label><input name="organization" class="input" required></div>
          <div class="field"><label>Country</label><input name="country" class="input" value="India"></div>
          <div class="field"><label>Region</label>
            <select name="region" class="select"><option>Worldwide</option><option>India</option><option>Europe</option><option>North America</option><option>Asia</option></select>
          </div>
          <div class="field"><label>Funding</label>
            <select name="funding_classification" class="select"><option value="FULLY_FUNDED">Fully Funded</option><option value="SUBSTANTIALLY_FUNDED">Substantially Funded</option><option value="STIPEND_ONLY">Stipend Only</option><option value="UNKNOWN">Unknown</option></select>
          </div>
          <div class="field"><label>Season</label><input name="season" class="input" value="Summer 2027"></div>
          <div class="field"><label>Deadline</label><input name="deadline" type="date" class="input"></div>
          <div class="field" style="grid-column:span 2;"><label>Official Portal URL</label><input name="official_url" type="url" class="input" placeholder="https://..."></div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="ao-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="ao-save">Save Opportunity</button>`,
      onMount: m => {
        m.querySelector("#ao-cancel").onclick = closeModal;
        m.querySelector("#ao-save").onclick = async () => {
          const form = m.querySelector("#add-opp-modal-form");
          if (!form.reportValidity()) return;
          try {
            await api("/api/opportunities", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
            showToast("Opportunity added");
            closeModal();
            loadOpps();
          } catch (err) {
            showToast(err.message, "error");
          }
        };
      }
    });
  };

  loadOpps();
}
