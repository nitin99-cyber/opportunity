import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

export async function renderDashNotifications(root) {
  root.innerHTML = renderDashboardShell("/dashboard/notifications", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const [reminders, jobs] = await Promise.all([
      api("/api/reminders"),
      api("/api/jobs").catch(() => [])
    ]);

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Alerts &amp; Deadlines</span>
          <h1 class="heading-lg">Notifications &amp; Reminders</h1>
          <p class="body-md">Dashboard notifications are active by default. Manage deadline alerts, follow-ups, and portal monitoring events.</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="not-prefs-btn">Notification Preferences</button>
          <button type="button" class="btn btn-primary btn-sm" id="not-add-btn">${ICON.plus("sm")} Custom Reminder</button>
        </div>
      </section>

      <div class="grid-2">
        <section class="stack-md">
          <h2 class="heading-md">Deadlines &amp; Follow-up Reminders (${reminders.length})</h2>
          ${reminders.length ? reminders.map(r => `
            <article class="card row-between" style="padding:16px 20px;">
              <div>
                <div class="row-wrap">
                  <span class="badge badge-warning">${esc(formatEnum(r.reminder_type))}</span>
                  <span class="badge badge-neutral badge-mono">Due ${esc(formatShortDate(r.due_date))}</span>
                </div>
                <strong style="display:block; margin-top:6px;">${esc(r.title)}</strong>
              </div>
              <button type="button" class="btn btn-secondary btn-xs" data-dismiss-rem="${r.id}">${ICON.check("sm")} Dismiss</button>
            </article>
          `).join("") : renderEmptyState({
            title: "You are all caught up",
            description: "No pending deadline or follow-up reminders right now."
          })}
        </section>

        <section class="stack-md">
          <h2 class="heading-md">Website &amp; Automation Activity</h2>
          ${(jobs || []).length ? jobs.slice(0, 8).map(j => `
            <article class="card-recessed row-between">
              <div>
                <strong>${esc(formatEnum(j.job_type))}</strong>
                <p class="body-sm">${esc(j.summary || j.error_log || "Completed")}</p>
                <span class="badge-mono body-sm" style="font-size:11px;">${esc(j.started_at)}</span>
              </div>
              <span class="badge badge-neutral">${esc(j.status)}</span>
            </article>
          `).join("") : renderEmptyState({
            title: "No automation activity logged yet",
            description: "Run source monitoring or discovery sweeps in Settings."
          })}
        </section>
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/notifications", html);
    bindDashboardShellEvents(root);

    root.querySelector("#not-prefs-btn").onclick = () => navigate("/dashboard/settings");
    root.querySelectorAll("[data-dismiss-rem]").forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/reminders/${btn.dataset.dismissRem}/dismiss`, { method: "PATCH" });
        showToast("Reminder dismissed");
        renderDashNotifications(root);
      };
    });

    root.querySelector("#not-add-btn").onclick = () => {
      openModal({
        title: "Add Custom Reminder",
        bodyHtml: `
          <form id="rem-modal-form" class="stack-md">
            <div class="field"><label>Title *</label><input name="title" class="input" required placeholder="e.g. Email Prof. regarding LOR"></div>
            <div class="field"><label>Due Date *</label><input name="due_date" type="date" class="input" required></div>
            <div class="field"><label>Category</label>
              <select name="reminder_type" class="select"><option value="DEADLINE">Application Deadline</option><option value="FOLLOW_UP">Follow-Up</option><option value="CUSTOM">Custom</option></select>
            </div>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="rm-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="rm-save">Save Reminder</button>`,
        onMount: m => {
          m.querySelector("#rm-cancel").onclick = closeModal;
          m.querySelector("#rm-save").onclick = async () => {
            const f = m.querySelector("#rem-modal-form");
            if (!f.reportValidity()) return;
            await api("/api/reminders", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(f))) });
            showToast("Reminder added");
            closeModal();
            renderDashNotifications(root);
          };
        }
      });
    };
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/notifications", renderErrorState(err.message, "not-retry"));
    bindDashboardShellEvents(root);
  }
}
