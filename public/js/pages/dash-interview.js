import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { showToast } from "../components/toast.js";

let timerSeconds = 120;
let timerInterval = null;

export async function renderDashInterview(root) {
  clearInterval(timerInterval);
  root.innerHTML = renderDashboardShell("/dashboard/interview-prep", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const opps = await api("/api/opportunities?sort=score");
    if (!opps.length) {
      root.innerHTML = renderDashboardShell("/dashboard/interview-prep", renderEmptyState({
        title: "No opportunities available yet",
        description: "Explore opportunities first to unlock tailored interview practice.",
        actionLabel: "Open Explorer",
        actionId: "ip-empty-exp"
      }));
      bindDashboardShellEvents(root);
      return;
    }

    if (!state.selectedStudioOppId || !opps.some(o => o.id === state.selectedStudioOppId)) {
      state.selectedStudioOppId = opps[0].id;
    }
    const selectedOpp = opps.find(o => o.id === state.selectedStudioOppId) || opps[0];
    const kits = await api(`/api/opportunities/${selectedOpp.id}/kits`).catch(() => []);
    const kit = kits[0] || null;
    const prep = kit?.interview_prep || {};

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Interview Readiness</span>
          <h1 class="heading-lg">Interview Preparation</h1>
          <p class="body-md">Practice technical questions, research alignment, 90-second project pitches, and questions for faculty interviewers.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="ip-gen-btn">${ICON.sparkles("sm")} ${kit ? "Refresh Interview Pack" : "Generate Interview Pack"}</button>
      </section>

      <div class="card-recessed row-between">
        <div class="field" style="flex:1; min-width:260px;">
          <label>Target Opportunity</label>
          <select id="ip-opp-select" class="select">
            ${opps.map(o => `<option value="${o.id}" ${o.id === selectedOpp.id ? "selected" : ""}>${esc(o.title)} — ${esc(o.organization)}</option>`).join("")}
          </select>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="ip-studio-btn">Open Full Application Studio</button>
      </div>

      ${!kit || !prep.technical_questions ? renderEmptyState({
        title: "Interview pack not generated for this opportunity yet",
        description: "Generate an Application Kit to build grounded technical questions, research prompts, and an organization briefing.",
        actionLabel: "Generate Interview Pack",
        actionId: "ip-empty-gen",
        icon: ICON.mic("lg")
      }) : `
        <div class="grid-12">
          <div class="col-span-8 stack-md">
            <article class="card stack-sm">
              <h2 class="heading-sm">Organization Briefing</h2>
              <p class="body-md">${esc(prep.organization_briefing)}</p>
            </article>

            <article class="card stack-sm">
              <h2 class="heading-sm">Technical Questions</h2>
              ${(prep.technical_questions || []).map((q, i) => `
                <div class="card-recessed"><strong>T${i + 1}.</strong> ${esc(q)}</div>
              `).join("")}
            </article>

            <article class="card stack-sm">
              <h2 class="heading-sm">Research &amp; Methodology Questions</h2>
              ${(prep.research_questions || []).map((q, i) => `
                <div class="card-recessed"><strong>R${i + 1}.</strong> ${esc(q)}</div>
              `).join("")}
            </article>

            <article class="card stack-sm">
              <h2 class="heading-sm">Project Explanation Prompts</h2>
              ${(prep.project_explanation_prompts || []).map(p => `
                <div class="card-recessed">
                  <strong>${esc(p.project)}</strong>
                  <p class="body-sm" style="margin-top:4px;">${esc(p.prompt)}</p>
                </div>
              `).join("")}
            </article>
          </div>

          <aside class="col-span-4 stack-md">
            <article class="card stack-md">
              <h2 class="heading-sm">Mock Answer Timer</h2>
              <div class="card-recessed" style="text-align:center;">
                <span class="label-sm-caps">2-Minute Pitch Drill</span>
                <div id="ip-timer-display" class="heading-lg badge-mono" style="margin-top:6px;">02:00</div>
              </div>
              <div class="row-wrap">
                <button type="button" class="btn btn-primary btn-xs" id="ip-timer-start">Start</button>
                <button type="button" class="btn btn-secondary btn-xs" id="ip-timer-reset">Reset</button>
              </div>
            </article>

            <article class="card stack-sm">
              <h2 class="heading-sm">Questions to Ask Interviewers</h2>
              ${(prep.questions_to_ask || []).map(q => `<div class="card-recessed body-sm">${esc(q)}</div>`).join("")}
            </article>

            <article class="card stack-sm">
              <h2 class="heading-sm">Practice Notes</h2>
              <textarea class="textarea" id="ip-notes-ta" placeholder="Write bullet talking points…">${esc(kit.user_notes || "")}</textarea>
              <button type="button" class="btn btn-secondary btn-xs" id="ip-save-notes">Save Notes</button>
            </article>
          </aside>
        </div>
      `}
    `;

    root.innerHTML = renderDashboardShell("/dashboard/interview-prep", html);
    bindDashboardShellEvents(root);

    root.querySelector("#ip-opp-select").onchange = e => {
      state.selectedStudioOppId = Number(e.target.value);
      renderDashInterview(root);
    };
    root.querySelector("#ip-studio-btn").onclick = () => navigate("/dashboard/application-studio");

    const gen = async () => {
      showToast("Building interview preparation pack…");
      await api(`/api/opportunities/${selectedOpp.id}/kit`, { method: "POST", body: JSON.stringify({}) });
      renderDashInterview(root);
    };
    root.querySelector("#ip-gen-btn").onclick = gen;
    const emptyGen = root.querySelector("#ip-empty-gen");
    if (emptyGen) emptyGen.onclick = gen;

    const tDisp = root.querySelector("#ip-timer-display");
    const fmtTimer = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const startBtn = root.querySelector("#ip-timer-start");
    const resetBtn = root.querySelector("#ip-timer-reset");
    if (startBtn && resetBtn && tDisp) {
      timerSeconds = 120;
      startBtn.onclick = () => {
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
          timerSeconds = Math.max(0, timerSeconds - 1);
          tDisp.textContent = fmtTimer(timerSeconds);
          if (timerSeconds === 0) clearInterval(timerInterval);
        }, 1000);
      };
      resetBtn.onclick = () => {
        clearInterval(timerInterval);
        timerSeconds = 120;
        tDisp.textContent = fmtTimer(timerSeconds);
      };
    }

    const saveNotes = root.querySelector("#ip-save-notes");
    if (saveNotes && kit) {
      saveNotes.onclick = async () => {
        const user_notes = root.querySelector("#ip-notes-ta").value;
        await api(`/api/kits/${kit.id}`, { method: "PATCH", body: JSON.stringify({ user_notes }) });
        showToast("Practice notes saved");
      };
    }
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/interview-prep", renderErrorState(err.message, "ip-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#ip-retry");
    if (r) r.onclick = () => renderDashInterview(root);
  }
}
