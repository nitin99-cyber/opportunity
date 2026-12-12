import { api } from "../core/api.js";
import { navigate } from "../core/router.js";
import { refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderDashboardOppCard } from "../components/opp-card.js";
import { openOpportunityDrawer } from "../components/opp-drawer.js";
import { renderEmptyState, renderLoadingSkeleton, renderErrorState } from "../components/empty-state.js";
import { showToast } from "../components/toast.js";

let activeSubtab = "saved";

export async function renderDashMyOpps(root) {
  root.innerHTML = renderDashboardShell("/dashboard/my-opportunities", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const [allOpps, ignoredOpps, apps] = await Promise.all([
      api("/api/opportunities?sort=score"),
      api("/api/opportunities?ignored=1"),
      api("/api/applications")
    ]);

    const interestedIds = new Set(apps.filter(a => a.status === "INTERESTED").map(a => a.opportunity_id));
    const groups = {
      saved: allOpps.filter(o => o.saved === 1),
      interested: allOpps.filter(o => interestedIds.has(o.id)),
      recommended: allOpps.filter(o => o.match_score >= 60),
      viewed: allOpps.filter(o => Boolean(o.last_viewed_at)).sort((a, b) => String(b.last_viewed_at).localeCompare(String(a.last_viewed_at))),
      ignored: ignoredOpps
    };

    const list = groups[activeSubtab] || [];

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Personal Curation</span>
          <h1 class="heading-lg">My Opportunities</h1>
          <p class="body-md">Saved items stay separate from submitted applications. Move any shortlisted call into My Applications when ready to prepare.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="mo-explore-btn">Explore Worldwide</button>
      </section>

      <div class="tabs-bar">
        <button type="button" class="tab-chip ${activeSubtab === "saved" ? "active" : ""}" data-tab="saved">Saved (${groups.saved.length})</button>
        <button type="button" class="tab-chip ${activeSubtab === "interested" ? "active" : ""}" data-tab="interested">Interested (${groups.interested.length})</button>
        <button type="button" class="tab-chip ${activeSubtab === "recommended" ? "active" : ""}" data-tab="recommended">Recommended (${groups.recommended.length})</button>
        <button type="button" class="tab-chip ${activeSubtab === "viewed" ? "active" : ""}" data-tab="viewed">Recently Viewed (${groups.viewed.length})</button>
        <button type="button" class="tab-chip ${activeSubtab === "ignored" ? "active" : ""}" data-tab="ignored">Ignored (${groups.ignored.length})</button>
      </div>

      <div id="mo-list" class="stack-md">
        ${list.length
          ? list.map(o => renderDashboardOppCard(o)).join("")
          : renderEmptyState({
              title: activeSubtab === "saved" ? "You haven't saved any opportunities yet." : `No items in ${activeSubtab}`,
              description: "Explore opportunities worldwide and save the ones that interest you.",
              actionLabel: "Explore Opportunities",
              actionId: "mo-empty-go"
            })}
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/my-opportunities", html);
    bindDashboardShellEvents(root);

    root.querySelector("#mo-explore-btn").onclick = () => navigate("/dashboard/explore");
    const emptyGo = root.querySelector("#mo-empty-go");
    if (emptyGo) emptyGo.onclick = () => navigate("/dashboard/explore");

    root.querySelectorAll("[data-tab]").forEach(btn => {
      btn.onclick = () => {
        activeSubtab = btn.dataset.tab;
        renderDashMyOpps(root);
      };
    });

    root.querySelectorAll('[data-action="inspect-dash"]').forEach(btn => {
      btn.onclick = () => openOpportunityDrawer(btn.dataset.id, { onChange: () => renderDashMyOpps(root) });
    });
    root.querySelectorAll('[data-action="toggle-save"]').forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/opportunities/${btn.dataset.id}`, { method: "PATCH", body: JSON.stringify({ saved: Number(btn.dataset.next) }) });
        showToast(Number(btn.dataset.next) ? "Saved" : "Removed from saved");
        renderDashMyOpps(root);
      };
    });
    root.querySelectorAll('[data-action="toggle-ignore"]').forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/opportunities/${btn.dataset.id}`, { method: "PATCH", body: JSON.stringify({ ignored: Number(btn.dataset.next) }) });
        showToast(Number(btn.dataset.next) ? "Ignored" : "Restored to explorer");
        renderDashMyOpps(root);
      };
    });
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/my-opportunities", renderErrorState(err.message, "mo-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#mo-retry");
    if (r) r.onclick = () => renderDashMyOpps(root);
  }
}
