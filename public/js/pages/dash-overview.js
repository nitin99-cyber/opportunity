import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, refreshDashboardState, computeProfileCompletion } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderDashboardOppCard } from "../components/opp-card.js";
import { openOpportunityDrawer } from "../components/opp-drawer.js";
import { renderLoadingSkeleton, renderErrorState, renderEmptyState } from "../components/empty-state.js";
import { showToast } from "../components/toast.js";

export async function renderDashOverview(root) {
  root.innerHTML = renderDashboardShell("/dashboard", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    const [{ dash, prof }, apps, jobs] = await Promise.all([
      refreshDashboardState(),
      api("/api/applications").catch(() => []),
      api("/api/jobs").catch(() => [])
    ]);

    const completion = computeProfileCompletion(prof);
    const highFit = (dash.topMatches || []).filter(o => o.match_score >= 60);
    const deadlines = dash.upcomingDeadlines || [];
    const reminders = dash.reminders || [];
    const attentionCount = deadlines.length + reminders.length;

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Candidate Workspace</span>
          <h1 class="heading-lg">Welcome back, ${esc(prof.name || "Researcher")}</h1>
          <p class="body-md">${esc(prof.degree)} ${esc(prof.branch)} · ${esc(prof.institution)} · Target: ${esc(prof.target_season || "Summer 2027")}</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="ov-recal-btn">Recalibrate Profile</button>
          <button type="button" class="btn btn-primary btn-sm" id="ov-explore-btn">Find Opportunities ${ICON.arrowRight("sm")}</button>
        </div>
      </section>

      <!-- Profile Completion & Next Action -->
      <section class="card row-between animate-reveal animate-delay-1" style="padding:18px 24px;">
        <div class="stack-sm" style="flex:1; min-width:260px;">
          <div class="row-between">
            <span style="font-weight:600;">Academic Profile Completion</span>
            <span class="badge badge-verified badge-mono">${completion}%</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${completion}%;"></div></div>
          <p class="body-sm">
            ${completion < 80
              ? "Add verified projects, coursework, or portfolio links in My Profile to sharpen match explanations."
              : "Profile calibrated. Generate an Application Kit for your top match or review upcoming deadlines."}
          </p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-xs" id="qa-resume">Upload / Update Resume</button>
          <button type="button" class="btn btn-secondary btn-xs" id="qa-studio">Generate Application Kit</button>
        </div>
      </section>

      <!-- 5 Key Statistics -->
      <section class="grid-5 animate-reveal animate-delay-1">
        <article class="card stack-sm" style="padding:16px;">
          <span class="label-sm-caps">High-Fit Matches</span>
          <strong class="heading-lg badge-mono">${highFit.length}</strong>
          <span class="body-sm">Score ≥ 60%</span>
        </article>
        <article class="card stack-sm" style="padding:16px;">
          <span class="label-sm-caps">Saved</span>
          <strong class="heading-lg badge-mono">${dash.stats?.saved ?? 0}</strong>
          <span class="body-sm">Shortlisted calls</span>
        </article>
        <article class="card stack-sm" style="padding:16px;">
          <span class="label-sm-caps">In Progress</span>
          <strong class="heading-lg badge-mono">${apps.length}</strong>
          <span class="body-sm">Tracked applications</span>
        </article>
        <article class="card stack-sm" style="padding:16px;">
          <span class="label-sm-caps">Deadlines</span>
          <strong class="heading-lg badge-mono" style="color:var(--tertiary);">${deadlines.length}</strong>
          <span class="body-sm">${deadlines[0] ? `Next: ${formatShortDate(deadlines[0].deadline)}` : "None immediate"}</span>
        </article>
        <article class="card stack-sm" style="padding:16px;">
          <span class="label-sm-caps">Needs Attention</span>
          <strong class="heading-lg badge-mono">${attentionCount}</strong>
          <span class="body-sm">Deadlines &amp; alerts</span>
        </article>
      </section>

      <!-- Main 12-Col Grid -->
      <div class="grid-12 animate-reveal animate-delay-2">
        <div class="col-span-8 stack-lg">
          <section class="stack-md">
            <div class="row-between">
              <h2 class="heading-md">Recommended Opportunities</h2>
              <button type="button" class="btn btn-ghost btn-xs" id="ov-all-matches">View all in Explorer ${ICON.arrowRight("sm")}</button>
            </div>
            <div class="stack-md" id="ov-rec-list">
              ${(dash.topMatches || []).length
                ? dash.topMatches.slice(0, 4).map(o => renderDashboardOppCard(o, { showIgnore: false })).join("")
                : renderEmptyState({ title: "No matches scored yet", description: "Run discovery or update your skills in My Profile.", actionLabel: "Open Explorer", actionId: "ov-empty-exp" })}
            </div>
          </section>

          <section class="card stack-md">
            <div class="row-between">
              <h2 class="heading-sm">Recent Activity</h2>
              <button type="button" class="btn btn-ghost btn-xs" id="ov-view-notifs">All alerts</button>
            </div>
            <div class="stack-sm">
              ${apps.slice(0, 2).map(a => `
                <div class="card-recessed row-between" style="padding:10px 14px;">
                  <div><strong>${esc(a.title)}</strong> <span class="body-sm">· ${esc(a.organization)}</span></div>
                  <span class="badge badge-secondary">${esc(formatEnum(a.status))}</span>
                </div>
              `).join("")}
              ${(jobs || []).slice(0, 2).map(j => `
                <div class="card-recessed row-between" style="padding:10px 14px;">
                  <div><strong>${esc(formatEnum(j.job_type))}</strong> <span class="body-sm">· ${esc(j.summary || "Completed")}</span></div>
                  <span class="badge badge-neutral badge-mono">${esc(j.status)}</span>
                </div>
              `).join("")}
              ${!apps.length && !(jobs || []).length ? `<p class="body-sm">Recent application updates and automation sweeps will appear here.</p>` : ""}
            </div>
          </section>
        </div>

        <aside class="col-span-4 stack-md">
          <section class="card stack-md">
            <div class="row-between">
              <h2 class="heading-sm">Upcoming Deadlines</h2>
              <button type="button" class="btn btn-ghost btn-xs" id="ov-deadlines-go">View all</button>
            </div>
            <div class="stack-sm">
              ${deadlines.length ? deadlines.map(o => `
                <div class="card-recessed row-between" style="padding:10px 12px;">
                  <div style="min-width:0; flex:1;">
                    <div style="font-size:13px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(o.title)}</div>
                    <div class="body-sm" style="font-size:12px;">${esc(o.organization)}</div>
                  </div>
                  <span class="badge badge-warning badge-mono">${esc(formatShortDate(o.deadline))}</span>
                </div>
              `).join("") : `<p class="body-sm">No urgent closing dates.</p>`}
            </div>
          </section>

          <section class="card stack-sm">
            <div class="row-between">
              <h2 class="heading-sm">Weekly Startup Outreach</h2>
              <span class="badge ${(dash.outreachSummary?.sentCount || 0) >= (dash.outreachSummary?.goal || 10) ? "badge-verified" : "badge-warning"} badge-mono">${dash.outreachSummary?.sentCount || 0}/${dash.outreachSummary?.goal || 10}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${dash.outreachSummary?.percent || 0}%;"></div></div>
            <p class="body-sm">${dash.outreachSummary?.remaining > 0 ? `${dash.outreachSummary.remaining} startup(s) left this week (${esc(dash.outreachSummary.weekKey)}).` : "Weekly 10-startup goal hit!"}</p>
            <button type="button" class="btn btn-primary btn-sm" id="qa-outreach">${ICON.send("sm")} Open Startup Outreach</button>
          </section>

          <section class="card stack-sm">
            <h2 class="heading-sm">Quick Actions</h2>
            <button type="button" class="btn btn-primary btn-sm" id="qa-verify-full">${ICON.shield("sm")} Verify Link or Photo</button>
            <button type="button" class="btn btn-secondary btn-sm" id="qa-explore">Find Opportunities</button>
            <button type="button" class="btn btn-secondary btn-sm" id="qa-researchers">Explore Researchers</button>
            <button type="button" class="btn btn-secondary btn-sm" id="qa-apps">View Application Tracker</button>
          </section>

          <!-- Personalized Quick Link & Notice Verifier -->
          <section class="card-recessed stack-sm">
            <div class="row-between">
              <h2 class="heading-sm">Quick Link Check</h2>
              <button type="button" class="btn btn-ghost btn-xs" id="ov-open-photo-ver">Upload Photo ${ICON.arrowRight("sm")}</button>
            </div>
            <p class="body-sm">Paste a third-party URL or notice text, or open the full verifier to upload a flyer/screenshot.</p>
            <input type="url" class="input" id="ov-eval-url" placeholder="https://...">
            <textarea class="textarea" id="ov-eval-text" style="min-height:68px;" placeholder="Optional description or forwarded post…"></textarea>
            <button type="button" class="btn btn-primary btn-sm" id="ov-eval-btn">${ICON.shield("sm")} Verify &amp; Check Fit</button>
            <div id="ov-eval-out"></div>
          </section>
        </aside>
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard", html);
    bindDashboardShellEvents(root);

    root.querySelector("#ov-recal-btn").onclick = () => navigate("/dashboard/profile");
    root.querySelector("#ov-explore-btn").onclick = () => navigate("/dashboard/explore");
    root.querySelector("#qa-resume").onclick = () => navigate("/dashboard/profile");
    root.querySelector("#qa-studio").onclick = () => navigate("/dashboard/application-studio");
    root.querySelector("#ov-all-matches").onclick = () => navigate("/dashboard/explore");
    root.querySelector("#ov-view-notifs").onclick = () => navigate("/dashboard/notifications");
    root.querySelector("#ov-deadlines-go").onclick = () => navigate("/dashboard/notifications");
    root.querySelector("#qa-verify-full").onclick = () => navigate("/dashboard/verify");
    root.querySelector("#ov-open-photo-ver").onclick = () => navigate("/dashboard/verify");
    root.querySelector("#qa-explore").onclick = () => navigate("/dashboard/explore");
    root.querySelector("#qa-outreach").onclick = () => navigate("/dashboard/outreach");
    root.querySelector("#qa-researchers").onclick = () => navigate("/dashboard/researchers");
    root.querySelector("#qa-apps").onclick = () => navigate("/dashboard/applications");

    root.querySelectorAll('[data-action="inspect-dash"]').forEach(btn => {
      btn.onclick = () => openOpportunityDrawer(btn.dataset.id, { onChange: () => renderDashOverview(root) });
    });
    root.querySelectorAll('[data-action="toggle-save"]').forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/opportunities/${btn.dataset.id}`, { method: "PATCH", body: JSON.stringify({ saved: Number(btn.dataset.next) }) });
        showToast(Number(btn.dataset.next) ? "Saved to My Opportunities" : "Removed from saved");
        renderDashOverview(root);
      };
    });

    root.querySelector("#ov-eval-btn").onclick = async () => {
      const url = root.querySelector("#ov-eval-url").value.trim();
      const description = root.querySelector("#ov-eval-text").value.trim();
      if (!url && !description) return showToast("Paste a URL or notice text first.", "error");
      const out = root.querySelector("#ov-eval-out");
      out.innerHTML = `<p class="body-sm">${ICON.spinner("sm")} Evaluating against official portals &amp; profile…</p>`;
      try {
        const res = await api("/api/evaluate-internship", {
          method: "POST",
          body: JSON.stringify({ url, description })
        });
        out.innerHTML = `
          <div class="card stack-sm" style="padding:12px; margin-top:6px;">
            <div class="row-between">
              <span class="badge ${res.recommendation?.tone === "green" ? "badge-verified" : res.recommendation?.tone === "red" ? "badge-error" : "badge-warning"}">${esc(res.recommendation?.label || "Evaluated")}</span>
              <span class="badge badge-neutral badge-mono">${res.comparison?.scores?.overall_match ?? 0}% fit</span>
            </div>
            <p class="body-sm">${esc(res.recommendation?.summary || "")}</p>
            <p class="body-sm"><strong>Trust:</strong> ${res.verification?.authenticity_score ?? 0}% (${esc(res.verification?.reasoning || "")})</p>
          </div>
        `;
      } catch (err) {
        out.innerHTML = `<p class="body-sm" style="color:var(--error);">${esc(err.message)}</p>`;
      }
    };
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard", renderErrorState(err.message, "ov-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#ov-retry");
    if (r) r.onclick = () => renderDashOverview(root);
  }
}
