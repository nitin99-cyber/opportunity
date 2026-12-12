import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { stageBadge } from "../components/badges.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

const STAGES = ["INTERESTED", "PREPARING", "APPLIED", "INTERVIEW", "ACCEPTED", "REJECTED"];
let viewMode = "board";

export async function renderDashApplications(root) {
  root.innerHTML = renderDashboardShell("/dashboard/applications", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const apps = await api("/api/applications");

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Pipeline Management</span>
          <h1 class="heading-lg">My Applications</h1>
          <p class="body-md">Track stages from Interested through Accepted. Moving to Applied requires your explicit confirmation—nothing submits automatically.</p>
        </div>
        <div class="row-wrap">
          <div class="tabs-bar">
            <button type="button" class="tab-chip ${viewMode === "board" ? "active" : ""}" id="apps-mode-board">Board</button>
            <button type="button" class="tab-chip ${viewMode === "list" ? "active" : ""}" id="apps-mode-list">List</button>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="apps-add-from-exp">${ICON.plus("sm")} Track Opening</button>
        </div>
      </section>

      ${!apps.length ? renderEmptyState({
        title: "No applications in your pipeline yet",
        description: "Save an opportunity or start tracking from the Explorer to manage drafts, checklists, and deadlines.",
        actionLabel: "Explore Opportunities",
        actionId: "apps-empty-exp"
      }) : viewMode === "board" ? `
        <div class="kanban-grid">
          ${STAGES.map(st => {
            const items = apps.filter(a => a.status === st);
            return `
              <section class="kanban-col">
                <div class="kanban-col-head">
                  <span>${esc(formatEnum(st))}</span>
                  <span class="badge badge-neutral badge-mono">${items.length}</span>
                </div>
                ${items.map(a => `
                  <article class="kanban-card">
                    <strong style="font-size:14px;">${esc(a.title)}</strong>
                    <span class="body-sm">${esc(a.organization)}</span>
                    <div class="row-between">
                      <span class="badge-mono body-sm" style="font-size:11px;">${esc(formatShortDate(a.deadline))}</span>
                      ${a.latest_kit ? `<span class="badge badge-verified" style="font-size:11px;">Kit Ready</span>` : ""}
                    </div>
                    <div class="row-between" style="padding-top:6px; border-top:1px solid var(--border-subtle);">
                      <button type="button" class="btn btn-secondary btn-xs" data-app-detail="${a.id}">Details</button>
                      <button type="button" class="btn btn-ghost btn-xs" data-app-studio="${a.opportunity_id}">Studio</button>
                    </div>
                  </article>
                `).join("")}
                ${!items.length ? `<p class="body-sm" style="text-align:center; padding:18px 0;">Empty stage</p>` : ""}
              </section>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Opportunity</th><th>Organization</th><th>Stage</th><th>Deadline</th><th>Follow-up</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${apps.map(a => `
                <tr>
                  <td><strong>${esc(a.title)}</strong></td>
                  <td>${esc(a.organization)}</td>
                  <td>${stageBadge(a.status)}</td>
                  <td class="badge-mono">${esc(formatShortDate(a.deadline))}</td>
                  <td class="badge-mono">${esc(a.follow_up_date || "—")}</td>
                  <td>
                    <div class="row-wrap">
                      <button type="button" class="btn btn-secondary btn-xs" data-app-detail="${a.id}">Manage</button>
                      <button type="button" class="btn btn-ghost btn-xs" data-app-studio="${a.opportunity_id}">Studio</button>
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `}
    `;

    root.innerHTML = renderDashboardShell("/dashboard/applications", html);
    bindDashboardShellEvents(root);

    const bBtn = root.querySelector("#apps-mode-board");
    const lBtn = root.querySelector("#apps-mode-list");
    if (bBtn) bBtn.onclick = () => { viewMode = "board"; renderDashApplications(root); };
    if (lBtn) lBtn.onclick = () => { viewMode = "list"; renderDashApplications(root); };

    const addBtn = root.querySelector("#apps-add-from-exp");
    if (addBtn) addBtn.onclick = () => navigate("/dashboard/explore");
    const emptyGo = root.querySelector("#apps-empty-exp");
    if (emptyGo) emptyGo.onclick = () => navigate("/dashboard/explore");

    root.querySelectorAll("[data-app-studio]").forEach(btn => {
      btn.onclick = () => {
        state.selectedStudioOppId = Number(btn.dataset.appStudio);
        navigate("/dashboard/application-studio");
      };
    });

    root.querySelectorAll("[data-app-detail]").forEach(btn => {
      btn.onclick = () => {
        const app = apps.find(x => String(x.id) === btn.dataset.appDetail);
        if (!app) return;
        openApplicationDetailModal(app, () => renderDashApplications(root));
      };
    });
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/applications", renderErrorState(err.message, "apps-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#apps-retry");
    if (r) r.onclick = () => renderDashApplications(root);
  }
}

function openApplicationDetailModal(app, onUpdated) {
  openModal({
    title: `${app.title}`,
    bodyHtml: `
      <form id="app-edit-form" class="stack-md">
        <p class="body-sm"><strong>${esc(app.organization)}</strong> · Deadline: ${esc(formatShortDate(app.deadline))}${app.applied_date ? ` · Applied: ${esc(app.applied_date)}` : ""}</p>
        ${app.submitted_kit_id ? `<div class="badge badge-verified">Submission Snapshot Saved · Kit #${app.submitted_kit_id}</div>` : ""}
        <div class="grid-2" style="gap:12px;">
          <div class="field">
            <label>Stage</label>
            <select name="status" class="select" id="ae-status">
              ${STAGES.map(st => `<option value="${st}" ${app.status === st ? "selected" : ""}>${esc(formatEnum(st))}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Follow-up Date</label>
            <input type="date" name="follow_up_date" class="input" value="${esc(app.follow_up_date || "")}">
          </div>
        </div>

        <label id="ae-confirm-box" style="display:none; gap:8px; align-items:flex-start; background:var(--warning-bg); color:var(--on-warning); padding:10px; border-radius:var(--radius); font-size:13px;">
          <input type="checkbox" id="ae-confirm-cb">
          <span>I confirm that I personally submitted this application on the official portal.</span>
        </label>

        <div class="field">
          <label>Notes &amp; Correspondence</label>
          <textarea name="notes" class="textarea">${esc(app.notes || "")}</textarea>
        </div>

        ${(app.history || []).length ? `
          <div class="stack-sm">
            <span class="label-sm-caps">Stage History</span>
            <div class="card-recessed stack-sm" style="max-height:130px; overflow-y:auto;">
              ${app.history.map(h => `
                <div class="body-sm" style="font-size:12px;">
                  <strong>${esc(h.from_status || "NEW")} → ${esc(h.to_status)}</strong> · ${esc(h.changed_at)}
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-danger btn-xs" id="ae-delete" style="margin-right:auto;">Remove</button>
      <button type="button" class="btn btn-secondary btn-sm" id="ae-cancel">Cancel</button>
      <button type="button" class="btn btn-primary btn-sm" id="ae-save">Save Changes</button>
    `,
    onMount: m => {
      const sel = m.querySelector("#ae-status");
      const box = m.querySelector("#ae-confirm-box");
      const syncBox = () => {
        const show = sel.value === "APPLIED" && app.status !== "APPLIED";
        box.style.display = show ? "flex" : "none";
      };
      sel.onchange = syncBox;
      syncBox();

      m.querySelector("#ae-cancel").onclick = closeModal;
      m.querySelector("#ae-delete").onclick = async () => {
        await api(`/api/applications/${app.id}`, { method: "DELETE" });
        showToast("Application removed from tracker");
        closeModal();
        onUpdated();
      };
      m.querySelector("#ae-save").onclick = async () => {
        const payload = Object.fromEntries(new FormData(m.querySelector("#app-edit-form")));
        if (payload.status === "APPLIED" && app.status !== "APPLIED") {
          if (!m.querySelector("#ae-confirm-cb").checked) {
            return showToast("Confirm manual submission before marking APPLIED.", "error");
          }
          payload.user_confirmed_submission = true;
        }
        try {
          await api(`/api/applications/${app.id}`, { method: "PATCH", body: JSON.stringify(payload) });
          showToast("Application updated");
          closeModal();
          onUpdated();
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    }
  });
}
