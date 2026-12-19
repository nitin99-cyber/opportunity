import { api } from "../core/api.js";
import { esc, formatEnum } from "../core/formatters.js";
import { state, setTheme, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderErrorState } from "../components/empty-state.js";
import { showToast } from "../components/toast.js";

export async function renderDashSettings(root) {
  root.innerHTML = renderDashboardShell("/dashboard/settings", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const isOwner = state.user?.role === "owner";
    const [prof, cfg, sources, stats, adminData] = await Promise.all([
      api("/api/profile"),
      api("/api/config"),
      api("/api/sources"),
      api("/api/discovery/stats"),
      isOwner ? api("/api/admin/access-requests").catch(() => ({ requests: [], users: [] })) : Promise.resolve(null)
    ]);

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Workspace Configuration</span>
          <h1 class="heading-lg">Settings &amp; Automation Engine</h1>
          <p class="body-md">Manage appearance, notification channels, optional session AI keys, monitored institutional sources, and discovery sweeps.</p>
        </div>
      </section>

      <div class="grid-2">
        <article class="card stack-md">
          <h2 class="heading-sm">Appearance</h2>
          <p class="body-sm">Restrained light paper theme is the default; switch to dark mode anytime.</p>
          <div class="tabs-bar">
            <button type="button" class="tab-chip ${state.theme === "light" ? "active" : ""}" id="set-theme-light">Light Paper</button>
            <button type="button" class="tab-chip ${state.theme === "dark" ? "active" : ""}" id="set-theme-dark">Dark Mode</button>
          </div>
        </article>

        <article class="card stack-md">
          <h2 class="heading-sm">Notification Preferences</h2>
          <div class="field">
            <label>Alert Email (Opt-In Only — Dashboard remains default)</label>
            <input type="email" class="input" id="set-email" value="${esc(prof.email || "")}" placeholder="student@example.com">
          </div>
          <div class="field">
            <label>Channel</label>
            <select class="select" id="set-email-optin">
              <option value="0" ${!prof.email_notifications_enabled ? "selected" : ""}>Dashboard-Only (Default)</option>
              <option value="1" ${prof.email_notifications_enabled ? "selected" : ""}>Opt-In Personalized Email Alerts</option>
            </select>
          </div>
          <div class="field">
            <label>Digest Frequency &amp; Match Threshold</label>
            <div class="grid-2" style="gap:8px;">
              <select class="select" id="set-email-freq">
                <option value="DAILY" ${prof.email_digest_frequency === "DAILY" ? "selected" : ""}>Daily Digest</option>
                <option value="WEEKLY" ${(prof.email_digest_frequency || "WEEKLY") === "WEEKLY" ? "selected" : ""}>Weekly Digest</option>
                <option value="OFF" ${prof.email_digest_frequency === "OFF" ? "selected" : ""}>Off</option>
              </select>
              <select class="select" id="set-email-minscore">
                ${[50, 60, 70, 80].map(v => `<option value="${v}" ${Number(prof.email_min_match_score ?? 60) === v ? "selected" : ""}>${v}%+ Fit</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-primary btn-xs" id="set-save-notif">Save Notification Settings</button>
            <button type="button" class="btn btn-secondary btn-xs" id="set-send-digest">Send Personalized Digest</button>
            <button type="button" class="btn btn-secondary btn-xs" id="set-test-email">Send Test Alert</button>
          </div>
        </article>

        <article class="card stack-md">
          <h2 class="heading-sm">AI Provider &amp; Session BYOK</h2>
          <p class="body-sm">Status: <span class="badge badge-neutral badge-mono">${sessionStorage.getItem("opp_radar_byok") ? "BYOK Session Active" : (cfg.hasGeminiKey || cfg.hasGroqKey ? "Server AI Ready" : "Offline Heuristic Mode")}</span></p>
          <input type="password" class="input" id="set-byok-input" placeholder="Optional Gemini (AIza...), Groq (gsk_...), or OpenRouter key">
          <div class="row-wrap">
            <button type="button" class="btn btn-primary btn-xs" id="set-save-byok">Use in This Browser Tab</button>
            ${sessionStorage.getItem("opp_radar_byok") ? `<button type="button" class="btn btn-secondary btn-xs" id="set-clear-byok">Clear Key</button>` : ""}
          </div>
        </article>

        <article class="card stack-md">
          <h2 class="heading-sm">Discovery &amp; Health Automation</h2>
          <p class="body-sm">${stats.totalRuns} sweeps · ${stats.totalUrls} discovered URLs · ${sources.length} registered portals.</p>
          <div class="row-wrap">
            <button type="button" class="btn btn-primary btn-xs" id="set-run-search">Run Search Sweep</button>
            <button type="button" class="btn btn-secondary btn-xs" id="set-run-rss">Scan RSS</button>
            <button type="button" class="btn btn-secondary btn-xs" id="set-run-monitor">Monitor Sources</button>
            <button type="button" class="btn btn-secondary btn-xs" id="set-run-verify">Verify Deadlines</button>
          </div>
        </article>
      </div>

      <section class="card stack-md">
        <div class="row-between">
          <div>
            <h2 class="heading-md">Monitored Source Registry (${sources.length})</h2>
            <p class="body-sm">Approve, pause, or verify official institutional portals.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="set-audit-sources">Audit Pending Domains</button>
        </div>
        <div class="table-wrap" style="max-height:360px; overflow-y:auto;">
          <table class="data-table">
            <thead><tr><th>Portal</th><th>URL</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${sources.slice(0, 35).map(s => `
                <tr>
                  <td>
                    <strong>${esc(s.name)}</strong>
                    <div class="body-sm">${esc(s.organization)}</div>
                    ${s.latest_diff ? `<div class="body-sm" style="margin-top:4px;"><span class="badge ${s.latest_diff.needs_review ? "badge-unverified" : "badge-neutral"}">${esc(formatEnum(s.latest_diff.change_type || "CHANGE"))}${s.latest_diff.needs_review ? " · Review" : ""}</span></div>` : ""}
                  </td>
                  <td class="badge-mono" style="font-size:12px; max-width:280px; word-break:break-all;">${esc(s.url)}</td>
                  <td>
                    <span class="badge ${s.status === "APPROVED" ? "badge-verified" : "badge-neutral"}">${esc(formatEnum(s.status))}</span>
                    ${s.consecutive_failures > 0 ? `<div style="margin-top:4px;"><span class="badge badge-ineligible">${s.consecutive_failures} fail${s.consecutive_failures > 1 ? "s" : ""}</span></div>` : ""}
                  </td>
                  <td>
                    <div class="row-wrap">
                      <button type="button" class="btn btn-secondary btn-xs" data-check-src="${s.id}">Check</button>
                      ${s.status === "PENDING_REVIEW" ? `<button type="button" class="btn btn-primary btn-xs" data-stat-src="${s.id}" data-next="APPROVED">Approve</button>` : ""}
                      ${s.status === "APPROVED" ? `<button type="button" class="btn btn-ghost btn-xs" data-stat-src="${s.id}" data-next="PAUSED">Pause</button>` : ""}
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>

      ${isOwner && adminData ? `
      <section class="card stack-md animate-reveal">
        <div class="stack-xs">
          <span class="kicker">Owner Security Controls</span>
          <h2 class="heading-md">Access Requests &amp; User Accounts</h2>
          <p class="body-sm">Approve email requests to provision a separate, completely isolated workspace for each user. Generated passwords are shown once so you can share them securely.</p>
        </div>

        <div id="admin-temp-creds" class="card-recessed stack-xs" style="display:none; border-left:3px solid var(--primary, #005C55);"></div>

        <div class="stack-sm">
          <h3 class="heading-sm">Create New User Directly</h3>
          <div class="grid-3" style="gap:10px; align-items:end;">
            <div class="field"><label>Email</label><input type="email" id="admin-new-email" class="input" placeholder="user@example.com"></div>
            <div class="field"><label>Name</label><input type="text" id="admin-new-name" class="input" placeholder="Optional name"></div>
            <button type="button" class="btn btn-primary" id="admin-create-user-btn">Create Account</button>
          </div>
        </div>

        <div class="stack-sm">
          <h3 class="heading-sm">Pending &amp; Past Access Requests (${(adminData.requests || []).length})</h3>
          ${(adminData.requests || []).length ? `
          <div style="overflow-x:auto;">
            <table class="data-table">
              <thead><tr><th>Email</th><th>Name</th><th>Note</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${adminData.requests.map(r => `
                  <tr>
                    <td><strong>${esc(r.email)}</strong></td>
                    <td>${esc(r.name || "—")}</td>
                    <td class="body-sm">${esc(r.note || "—")}</td>
                    <td><span class="badge ${r.status === "APPROVED" ? "badge-verified" : r.status === "REJECTED" ? "badge-ineligible" : "badge-unverified"}">${esc(r.status)}</span></td>
                    <td>
                      <div class="row-wrap">
                        ${r.status !== "APPROVED" ? `<button type="button" class="btn btn-primary btn-xs" data-approve-req="${r.id}">Approve</button>` : ""}
                        ${r.status === "PENDING" ? `<button type="button" class="btn btn-ghost btn-xs" data-reject-req="${r.id}">Reject</button>` : ""}
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : `<p class="body-sm">No access requests yet.</p>`}
        </div>

        <div class="stack-sm">
          <h3 class="heading-sm">Active Accounts (${(adminData.users || []).length})</h3>
          <div style="overflow-x:auto;">
            <table class="data-table">
              <thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${(adminData.users || []).map(u => `
                  <tr>
                    <td><strong>${esc(u.email)}</strong><div class="body-sm">${esc(u.name)}</div></td>
                    <td><span class="badge badge-neutral">${esc(u.role)}</span></td>
                    <td><span class="badge ${u.is_active ? "badge-verified" : "badge-ineligible"}">${u.is_active ? "Active" : "Disabled"}</span></td>
                    <td>
                      <div class="row-wrap">
                        <button type="button" class="btn btn-secondary btn-xs" data-reset-pwd="${u.id}">Reset Password</button>
                        ${u.role !== "owner" ? `<button type="button" class="btn btn-ghost btn-xs" data-toggle-active="${u.id}" data-next-active="${u.is_active ? "0" : "1"}">${u.is_active ? "Disable" : "Enable"}</button>` : ""}
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      ` : ""}
    `;

    root.innerHTML = renderDashboardShell("/dashboard/settings", html);
    bindDashboardShellEvents(root);

    root.querySelector("#set-theme-light").onclick = () => { setTheme("light"); renderDashSettings(root); };
    root.querySelector("#set-theme-dark").onclick = () => { setTheme("dark"); renderDashSettings(root); };

    root.querySelector("#set-save-notif").onclick = async () => {
      await api("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          email: root.querySelector("#set-email").value.trim(),
          email_notifications_enabled: Number(root.querySelector("#set-email-optin").value),
          email_digest_frequency: root.querySelector("#set-email-freq").value,
          email_min_match_score: Number(root.querySelector("#set-email-minscore").value)
        })
      });
      showToast("Notification settings saved");
      renderDashSettings(root);
    };

    root.querySelector("#set-send-digest").onclick = async () => {
      try {
        const res = await api("/api/notifications/send-personalized", { method: "POST", body: JSON.stringify({ force: true }) });
        showToast(res.sent ? `Personalized digest sent (${res.matchesCount} matches)` : `Skipped: ${res.reason || "SMTP not configured"}`);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelector("#set-test-email").onclick = async () => {
      try {
        const res = await api("/api/notifications/test-email", { method: "POST" });
        showToast(res.sent ? "Test alert sent" : `Skipped: ${res.reason || "SMTP not configured"}`);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelector("#set-save-byok").onclick = () => {
      const k = root.querySelector("#set-byok-input").value.trim();
      if (!k) return showToast("Enter a key first.", "error");
      sessionStorage.setItem("opp_radar_byok", k);
      showToast("Session API key activated");
      renderDashSettings(root);
    };
    const clearByok = root.querySelector("#set-clear-byok");
    if (clearByok) clearByok.onclick = () => {
      sessionStorage.removeItem("opp_radar_byok");
      showToast("Cleared session API key");
      renderDashSettings(root);
    };

    root.querySelector("#set-run-search").onclick = async () => {
      showToast("Running internet discovery sweep…");
      const r = await api("/api/discovery/run", { method: "POST", body: JSON.stringify({ run_type: "SEARCH", autoIngest: true, ingestLimit: 12 }) });
      showToast(`Sweep finished — ${r.urlsFound} targets (${r.newUrls} new)`);
      renderDashSettings(root);
    };
    root.querySelector("#set-run-rss").onclick = async () => {
      const r = await api("/api/discovery/run", { method: "POST", body: JSON.stringify({ run_type: "RSS" }) });
      showToast(`RSS scan finished — ${r.newUrls} new URLs`);
      renderDashSettings(root);
    };
    root.querySelector("#set-run-monitor").onclick = async () => {
      const r = await api("/api/jobs/run", { method: "POST", body: JSON.stringify({ job_type: "SOURCE_MONITOR" }) });
      showToast(r.summary || "Monitoring complete");
      renderDashSettings(root);
    };
    root.querySelector("#set-run-verify").onclick = async () => {
      const r = await api("/api/jobs/run", { method: "POST", body: JSON.stringify({ job_type: "VERIFICATION" }) });
      showToast(r.summary || "Verification complete");
      renderDashSettings(root);
    };
    root.querySelector("#set-audit-sources").onclick = async () => {
      const r = await api("/api/sources/ai-audit", { method: "POST" });
      showToast(`Approved ${r.autoApprovedCount} · Pending ${r.pendingCount}`);
      renderDashSettings(root);
    };
    root.querySelectorAll("[data-check-src]").forEach(btn => {
      btn.onclick = async () => {
        const r = await api(`/api/sources/${btn.dataset.checkSrc}/check`, { method: "POST" });
        showToast(`Check ${r.status} · ${r.newLinksFound} links`);
        renderDashSettings(root);
      };
    });
    root.querySelectorAll("[data-stat-src]").forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/sources/${btn.dataset.statSrc}`, { method: "PATCH", body: JSON.stringify({ status: btn.dataset.next }) });
        showToast(`Source ${btn.dataset.next}`);
        renderDashSettings(root);
      };
    });

    if (isOwner) {
      const showTempCreds = (email, tempPassword) => {
        const box = root.querySelector("#admin-temp-creds");
        if (!box) return;
        box.style.display = "block";
        box.innerHTML = `
          <span class="label-sm-caps">Generated Credentials (copy &amp; send securely — shown once)</span>
          <p class="body-sm"><strong>Email:</strong> <code>${esc(email)}</code></p>
          <p class="body-sm"><strong>Password:</strong> <code>${esc(tempPassword)}</code></p>
        `;
      };

      const createUserBtn = root.querySelector("#admin-create-user-btn");
      if (createUserBtn) {
        createUserBtn.onclick = async () => {
          const email = root.querySelector("#admin-new-email").value.trim();
          const name = root.querySelector("#admin-new-name").value.trim();
          if (!email) return showToast("Enter an email address.", "error");
          try {
            const res = await api("/api/admin/users", { method: "POST", body: JSON.stringify({ email, name }) });
            showToast(`Account created for ${res.user.email}`);
            showTempCreds(res.user.email, res.tempPassword);
          } catch (err) {
            showToast(err.message, "error");
          }
        };
      }

      root.querySelectorAll("[data-approve-req]").forEach(btn => {
        btn.onclick = async () => {
          try {
            const res = await api(`/api/admin/access-requests/${btn.dataset.approveReq}/approve`, { method: "POST", body: JSON.stringify({}) });
            showToast(`Approved ${res.user.email}`);
            showTempCreds(res.user.email, res.tempPassword);
            btn.disabled = true;
          } catch (err) {
            showToast(err.message, "error");
          }
        };
      });

      root.querySelectorAll("[data-reject-req]").forEach(btn => {
        btn.onclick = async () => {
          await api(`/api/admin/access-requests/${btn.dataset.rejectReq}/reject`, { method: "POST" });
          showToast("Request rejected");
          renderDashSettings(root);
        };
      });

      root.querySelectorAll("[data-reset-pwd]").forEach(btn => {
        btn.onclick = async () => {
          try {
            const res = await api(`/api/admin/users/${btn.dataset.resetPwd}`, { method: "PATCH", body: JSON.stringify({ reset_password: true }) });
            showToast(`Password reset for ${res.user.email}`);
            showTempCreds(res.user.email, res.tempPassword);
          } catch (err) {
            showToast(err.message, "error");
          }
        };
      });

      root.querySelectorAll("[data-toggle-active]").forEach(btn => {
        btn.onclick = async () => {
          const isActive = btn.dataset.nextActive === "1";
          try {
            const res = await api(`/api/admin/users/${btn.dataset.toggleActive}`, { method: "PATCH", body: JSON.stringify({ is_active: isActive }) });
            showToast(`${res.user.email} ${isActive ? "enabled" : "disabled"}`);
            renderDashSettings(root);
          } catch (err) {
            showToast(err.message, "error");
          }
        };
      });
    }
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/settings", renderErrorState(err.message, "set-retry"));
    bindDashboardShellEvents(root);
  }
}
