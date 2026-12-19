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
    const [reminders, jobs, prof, health, logs] = await Promise.all([
      api("/api/reminders"),
      api("/api/jobs").catch(() => []),
      api("/api/profile"),
      api("/api/health").catch(() => ({ smtpConfigured: false })),
      api("/api/notifications/logs").catch(() => [])
    ]);

    const smtpOk = Boolean(health.smtpConfigured);

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Personalized Updates &amp; Alerts</span>
          <h1 class="heading-lg">Notifications &amp; Personalized Email</h1>
          <p class="body-md">Get tailored internship matches (MNCs, startups, research), weekly 10-startup outreach summaries, and deadline alerts straight to your inbox.</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="not-preview-btn">${ICON.mail("sm")} Preview Personalized Email</button>
          <button type="button" class="btn btn-primary btn-sm" id="not-add-btn">${ICON.plus("sm")} Custom Reminder</button>
        </div>
      </section>

      <!-- Personalized Email Digest Control Card -->
      <section class="card stack-md animate-reveal animate-delay-1">
        <div class="row-between">
          <div>
            <h2 class="heading-sm">Personalized Email Digest</h2>
            <p class="body-sm">Only sends to your own verified email when opted in — never sends to external recruiters or portals.</p>
          </div>
          <span class="badge ${smtpOk ? "badge-verified" : "badge-warning"}">${smtpOk ? "SMTP Ready" : "SMTP Not Configured"}</span>
        </div>

        <div class="grid-3" style="gap:12px;">
          <div class="field">
            <label for="not-email">Your Email Address</label>
            <input type="email" class="input" id="not-email" value="${esc(prof.email || "")}" placeholder="you@gmail.com">
          </div>
          <div class="field">
            <label for="not-optin">Delivery Channel</label>
            <select class="select" id="not-optin">
              <option value="0" ${!prof.email_notifications_enabled ? "selected" : ""}>Dashboard-Only (Default)</option>
              <option value="1" ${prof.email_notifications_enabled ? "selected" : ""}>Opt-In Personalized Email Alerts</option>
            </select>
          </div>
          <div class="field">
            <label for="not-freq">Digest Frequency</label>
            <select class="select" id="not-freq">
              <option value="DAILY" ${prof.email_digest_frequency === "DAILY" ? "selected" : ""}>Daily Personalized Digest</option>
              <option value="WEEKLY" ${(prof.email_digest_frequency || "WEEKLY") === "WEEKLY" ? "selected" : ""}>Weekly Personalized Digest</option>
              <option value="OFF" ${prof.email_digest_frequency === "OFF" ? "selected" : ""}>Deadlines Only (Digest Off)</option>
            </select>
          </div>
          <div class="field">
            <label for="not-minscore">Minimum Match Score</label>
            <select class="select" id="not-minscore">
              ${[50, 60, 70, 80].map(v => `<option value="${v}" ${Number(prof.email_min_match_score ?? 60) === v ? "selected" : ""}>${v}%+ Fit Only</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="not-inc-out">Include Weekly Startup Outreach</label>
            <select class="select" id="not-inc-out">
              <option value="1" ${prof.email_include_outreach !== 0 ? "selected" : ""}>Yes — Include 10/wk Progress</option>
              <option value="0" ${prof.email_include_outreach === 0 ? "selected" : ""}>No</option>
            </select>
          </div>
          <div class="field">
            <label for="not-inc-dl">Include Upcoming Deadlines</label>
            <select class="select" id="not-inc-dl">
              <option value="1" ${prof.email_include_deadlines !== 0 ? "selected" : ""}>Yes — Include Deadlines</option>
              <option value="0" ${prof.email_include_deadlines === 0 ? "selected" : ""}>No</option>
            </select>
          </div>
        </div>

        ${!smtpOk ? `
          <div class="card-recessed" style="font-size:12px;">
            <strong>Enable Real Inbox Delivery:</strong> Set <code>SMTP_HOST</code> (e.g. <code>smtp.gmail.com</code>), <code>SMTP_PORT=587</code>, <code>SMTP_USER</code>, and <code>SMTP_PASS</code> (Gmail App Password or Resend/Brevo SMTP key) in <code>.env</code> or Render Environment Variables. Meanwhile, you can preview the exact email below anytime.
          </div>
        ` : ""}

        <div class="row-wrap">
          <button type="button" class="btn btn-primary btn-xs" id="not-save-prefs">Save Email Preferences</button>
          <button type="button" class="btn btn-secondary btn-xs" id="not-send-digest">Send Personalized Digest Now</button>
          <button type="button" class="btn btn-secondary btn-xs" id="not-send-test">Send Test Email</button>
          <button type="button" class="btn btn-ghost btn-xs" id="not-prefs-btn">All Settings</button>
        </div>
      </section>

      <div class="grid-2">
        <section class="stack-md">
          <h2 class="heading-md">Deadlines, Outreach &amp; Follow-up Reminders (${reminders.length})</h2>
          ${reminders.length ? reminders.map(r => `
            <article class="card row-between" style="padding:16px 20px;">
              <div>
                <div class="row-wrap">
                  <span class="badge ${r.reminder_type === "OUTREACH" ? "badge-verified" : "badge-warning"}">${esc(formatEnum(r.reminder_type))}</span>
                  <span class="badge badge-neutral badge-mono">Due ${esc(formatShortDate(r.due_date))}</span>
                </div>
                <strong style="display:block; margin-top:6px;">${esc(r.title)}</strong>
              </div>
              <button type="button" class="btn btn-secondary btn-xs" data-dismiss-rem="${r.id}">${ICON.check("sm")} Dismiss</button>
            </article>
          `).join("") : renderEmptyState({
            title: "You are all caught up",
            description: "No pending deadline, outreach, or follow-up reminders right now."
          })}
        </section>

        <section class="stack-md">
          <h2 class="heading-md">Email &amp; Automation Activity</h2>
          ${(logs || []).slice(0, 5).map(l => `
            <article class="card-recessed row-between">
              <div>
                <strong>${esc(formatEnum(l.notification_type))}</strong>
                <p class="body-sm">${esc(l.recipient_email)}${l.error_message ? ` · ${esc(l.error_message)}` : ""}</p>
                <span class="badge-mono body-sm" style="font-size:11px;">${esc(l.sent_at)}</span>
              </div>
              <span class="badge ${l.status === "SENT" ? "badge-verified" : "badge-warning"}">${esc(l.status)}</span>
            </article>
          `).join("")}
          ${(jobs || []).slice(0, 5).map(j => `
            <article class="card-recessed row-between">
              <div>
                <strong>${esc(formatEnum(j.job_type))}</strong>
                <p class="body-sm">${esc(j.summary || j.error_log || "Completed")}</p>
                <span class="badge-mono body-sm" style="font-size:11px;">${esc(j.started_at)}</span>
              </div>
              <span class="badge badge-neutral">${esc(j.status)}</span>
            </article>
          `).join("")}
          ${!(logs || []).length && !(jobs || []).length ? renderEmptyState({
            title: "No activity logged yet",
            description: "Save your email preferences or run discovery sweeps in Settings."
          }) : ""}
        </section>
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/notifications", html);
    bindDashboardShellEvents(root);

    root.querySelector("#not-prefs-btn").onclick = () => navigate("/dashboard/settings");

    root.querySelector("#not-save-prefs").onclick = async () => {
      await api("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          email: root.querySelector("#not-email").value.trim(),
          email_notifications_enabled: Number(root.querySelector("#not-optin").value),
          email_digest_frequency: root.querySelector("#not-freq").value,
          email_min_match_score: Number(root.querySelector("#not-minscore").value),
          email_include_outreach: Number(root.querySelector("#not-inc-out").value),
          email_include_deadlines: Number(root.querySelector("#not-inc-dl").value)
        })
      });
      showToast("Personalized email preferences saved");
      renderDashNotifications(root);
    };

    root.querySelector("#not-preview-btn").onclick = async () => {
      try {
        const preview = await api("/api/notifications/digest-preview");
        openModal({
          title: `Email Preview — ${preview.subject}`,
          bodyHtml: `
            <div class="stack-md">
              <div class="row-wrap">
                <span class="badge badge-verified">${preview.topMatches?.length || 0} Personalized Matches</span>
                <span class="badge badge-neutral">${preview.reminders?.length || 0} Deadlines</span>
                ${preview.outreach ? `<span class="badge badge-secondary">Outreach ${preview.outreach.sentCount}/${preview.outreach.goal}</span>` : ""}
              </div>
              <div style="border:1px solid var(--border); border-radius:8px; overflow:hidden; max-height:420px; overflow-y:auto;">
                ${preview.html || `<pre style="padding:12px;">${esc(preview.text || "")}</pre>`}
              </div>
            </div>
          `,
          footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="pv-close">Close</button>`,
          onMount: m => { m.querySelector("#pv-close").onclick = closeModal; }
        });
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelector("#not-send-digest").onclick = async () => {
      try {
        const res = await api("/api/notifications/send-personalized", { method: "POST", body: JSON.stringify({ force: true }) });
        showToast(res.sent ? `Personalized digest sent (${res.matchesCount} matches)` : `Skipped: ${res.reason || "SMTP not configured"}`);
        renderDashNotifications(root);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelector("#not-send-test").onclick = async () => {
      try {
        const res = await api("/api/notifications/test-email", { method: "POST" });
        showToast(res.sent ? "Test alert sent" : `Skipped: ${res.reason || "SMTP not configured"}`);
        renderDashNotifications(root);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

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
            <div class="field"><label>Title *</label><input name="title" class="input" required placeholder="e.g. Email founder regarding backend internship"></div>
            <div class="field"><label>Due Date *</label><input name="due_date" type="date" class="input" required></div>
            <div class="field"><label>Category</label>
              <select name="reminder_type" class="select"><option value="DEADLINE">Application Deadline</option><option value="FOLLOW_UP">Follow-Up</option><option value="OUTREACH">Startup Outreach</option><option value="CUSTOM">Custom</option></select>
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
