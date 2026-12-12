import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { showToast } from "../components/toast.js";

const STUDIO_TOOLS = [
  { id: "brief", label: "Application Kit Brief" },
  { id: "resume", label: "Resume Tailoring" },
  { id: "sop", label: "SOP & Motivation Letter" },
  { id: "pitch", label: "Research Proposal" },
  { id: "outreach", label: "Professor Outreach" },
  { id: "questions", label: "Question Assistant" },
  { id: "gaps", label: "Skill Gap Analyzer" },
  { id: "roadmap", label: "7–14 Day Roadmap" },
  { id: "checklist", label: "Document Checklist" }
];

let activeTool = "brief";

export async function renderDashStudio(root) {
  root.innerHTML = renderDashboardShell("/dashboard/application-studio", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const opps = await api("/api/opportunities?sort=score");
    if (!opps.length) {
      root.innerHTML = renderDashboardShell("/dashboard/application-studio", renderEmptyState({
        title: "No opportunities available for preparation yet",
        description: "Explore or add an opportunity first to generate an editable Application Kit.",
        actionLabel: "Open Explorer",
        actionId: "st-empty-exp"
      }));
      bindDashboardShellEvents(root);
      const b = root.querySelector("#st-empty-exp");
      if (b) b.onclick = () => navigate("/dashboard/explore");
      return;
    }

    if (!state.selectedStudioOppId || !opps.some(o => o.id === state.selectedStudioOppId)) {
      state.selectedStudioOppId = opps[0].id;
    }
    const selectedOpp = opps.find(o => o.id === state.selectedStudioOppId) || opps[0];
    const kits = await api(`/api/opportunities/${selectedOpp.id}/kits`).catch(() => []);
    let kit = kits[0] || null;

    const renderToolBody = () => {
      if (!kit) {
        return renderEmptyState({
          title: "No Application Kit generated for this opportunity yet",
          description: "Click 'Generate Application Kit' to create editable, fact-grounded drafts from your profile and official source citations.",
          actionLabel: "Generate Application Kit",
          actionId: "st-gen-empty",
          icon: ICON.sparkles("lg")
        });
      }

      if (activeTool === "brief") {
        const b = kit.brief || {};
        return `
          <div class="stack-md">
            <div class="row-between">
              <div>
                <h2 class="heading-md">Opportunity Brief</h2>
                <p class="body-sm">Version ${esc(kit.template_version)} · Provider: <span class="badge-mono">${esc(kit.provider_model)}</span></p>
              </div>
              <span class="badge ${kit.status === "REVIEWED" ? "badge-verified" : "badge-warning"}">${esc(kit.status)}</span>
            </div>
            <div class="grid-2" style="gap:12px;">
              <div class="card-recessed"><strong>Organization</strong><p class="body-sm">${esc(b.organization || selectedOpp.organization)}</p></div>
              <div class="card-recessed"><strong>Deadline</strong><p class="body-sm badge-mono">${esc(formatShortDate(b.deadline || selectedOpp.deadline))}</p></div>
              <div class="card-recessed"><strong>Funding</strong><p class="body-sm">${esc(b.funding_label || formatEnum(selectedOpp.funding_classification))}</p></div>
              <div class="card-recessed"><strong>Eligibility</strong><p class="body-sm">${esc(formatEnum(b.eligibility_status || selectedOpp.eligibility_status))}</p></div>
            </div>
            ${(b.citations || []).length ? `
              <div class="stack-sm">
                <span class="label-sm-caps">Verified Evidence Citations</span>
                ${b.citations.map(c => `<div class="evidence-quote"><strong>${esc(c.field)}:</strong> "${esc(c.quote)}"</div>`).join("")}
              </div>
            ` : ""}
          </div>
        `;
      }

      if (activeTool === "resume") {
        const list = kit.resume_suggestions || [];
        const diffs = kit.resume_diffs || [];
        return `
          <div class="stack-md">
            <h2 class="heading-md">Resume Tailoring Suggestions &amp; Bullet Diffs</h2>
            <p class="body-sm">Grounded strictly in your verified projects, coursework, and skills—no invented experience.</p>
            ${diffs.length ? `
              <div class="stack-sm">
                <span class="label-sm-caps">Tailored Resume Diffs</span>
                ${diffs.map(d => `
                  <div class="card-recessed stack-xs">
                    <div class="row-between"><strong>${esc(d.section || "Section")}</strong><span class="badge badge-neutral">Diff</span></div>
                    ${d.current_or_template ? `<p class="body-sm"><strong>Current:</strong> ${esc(d.current_or_template)}</p>` : ""}
                    <p class="body-sm" style="color:var(--text);"><strong>Suggested:</strong> ${esc(d.suggested_diff || "")}</p>
                    ${d.rationale ? `<p class="body-sm"><em>Why:</em> ${esc(d.rationale)}</p>` : ""}
                  </div>
                `).join("")}
              </div>
            ` : ""}
            <div class="stack-sm">
              <span class="label-sm-caps">Actionable Tailoring Bullets</span>
              ${list.map((item, i) => `
                <div class="card-recessed"><strong>${i + 1}.</strong> ${esc(item)}</div>
              `).join("")}
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-secondary btn-xs" id="st-edit-profile-go">Update Projects in My Profile</button>
            </div>
          </div>
        `;
      }

      if (activeTool === "sop") {
        return `
          <div class="stack-md">
            <div class="row-between">
              <div>
                <h2 class="heading-md">SOP &amp; Motivation Letter Draft</h2>
                <p class="body-sm">Editable draft. Review and personalize lab citations before using.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-sop-ta">Copy Text</button>
            </div>
            <textarea class="textarea" id="st-sop-ta" style="min-height:260px;">${esc(kit.sop_draft || "")}</textarea>
          </div>
        `;
      }

      if (activeTool === "pitch") {
        return `
          <div class="stack-md">
            <div class="row-between">
              <div>
                <h2 class="heading-md">Research Proposal / Project Pitch</h2>
                <p class="body-sm">Editable pitch aligned to ${esc(selectedOpp.organization)}.</p>
              </div>
              <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-pitch-ta">Copy Text</button>
            </div>
            <textarea class="textarea" id="st-pitch-ta" style="min-height:220px;">${esc(kit.project_pitch || "")}</textarea>
          </div>
        `;
      }

      if (activeTool === "outreach") {
        const followUps = kit.follow_up_drafts || [];
        const nocLor = kit.noc_lor_drafts || {};
        return `
          <div class="stack-md">
            <div class="row-between">
              <div>
                <h2 class="heading-md">Professor Outreach, Follow-Ups &amp; NOC / LOR</h2>
                <p class="body-sm">Manual send only—Opportunity Radar never emails faculty or administrators automatically.</p>
              </div>
              <div class="row-wrap">
                <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-outreach-ta">Copy Draft</button>
                <a class="btn btn-primary btn-xs" id="st-mailto-btn" href="mailto:?subject=${encodeURIComponent(`Research Internship Inquiry — ${selectedOpp.organization}`)}&body=${encodeURIComponent(kit.outreach_draft || "")}">Open Email Client</a>
              </div>
            </div>
            <textarea class="textarea" id="st-outreach-ta" style="min-height:200px;">${esc(kit.outreach_draft || "")}</textarea>
            ${followUps.length ? `
              <div class="stack-sm">
                <span class="label-sm-caps">Scheduled Follow-Up Templates</span>
                ${followUps.map((fu, idx) => `
                  <div class="card-recessed stack-xs">
                    <div class="row-between">
                      <strong>${esc(fu.timing || `Follow-Up ${idx + 1}`)} · ${esc(fu.subject || "")}</strong>
                      <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-fu-${idx}">Copy</button>
                    </div>
                    <textarea class="textarea" id="st-fu-${idx}" readonly style="min-height:110px;">${esc(fu.body || "")}</textarea>
                  </div>
                `).join("")}
              </div>
            ` : ""}
            ${(nocLor.noc_email || nocLor.lor_email) ? `
              <div class="stack-sm">
                <span class="label-sm-caps">Institutional NOC &amp; Faculty LOR Templates</span>
                ${nocLor.noc_email ? `
                  <div class="card-recessed stack-xs">
                    <div class="row-between"><strong>NOC / Bonafide Request (HOD / T&amp;P Cell)</strong><button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-noc-ta">Copy</button></div>
                    <textarea class="textarea" id="st-noc-ta" readonly style="min-height:130px;">${esc(nocLor.noc_email)}</textarea>
                  </div>
                ` : ""}
                ${nocLor.lor_email ? `
                  <div class="card-recessed stack-xs">
                    <div class="row-between"><strong>Letter of Recommendation (LOR) Request</strong><button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-lor-ta">Copy</button></div>
                    <textarea class="textarea" id="st-lor-ta" readonly style="min-height:140px;">${esc(nocLor.lor_email)}</textarea>
                  </div>
                ` : ""}
              </div>
            ` : ""}
          </div>
        `;
      }

      if (activeTool === "questions") {
        const answers = kit.portal_answers || [];
        return `
          <div class="stack-md">
            <h2 class="heading-md">Application Question Assistant</h2>
            <p class="body-sm">Editable drafts for standard portal prompts.</p>
            ${answers.map((qa, idx) => `
              <div class="field">
                <label>${esc(qa.question)}</label>
                <textarea class="textarea st-qa-ta" data-qa-idx="${idx}" style="min-height:100px;">${esc(qa.draft)}</textarea>
              </div>
            `).join("")}
          </div>
        `;
      }

      if (activeTool === "gaps") {
        const gaps = kit.skill_gap_plan || [];
        return `
          <div class="stack-md">
            <h2 class="heading-md">Skill Gap Analyzer</h2>
            <p class="body-sm">Compares required opportunity keywords against your saved profile skills.</p>
            ${gaps.length ? gaps.map(g => `
              <div class="card-recessed stack-sm">
                <span class="badge badge-warning" style="align-self:flex-start;">Prepare: ${esc(g.skill)}</span>
                <p class="body-sm">${esc(g.action)}</p>
              </div>
            `).join("") : `<div class="badge badge-verified">No major skill gaps flagged against published requirements.</div>`}
          </div>
        `;
      }

      if (activeTool === "roadmap") {
        const steps = kit.roadmap || [];
        return `
          <div class="stack-md">
            <h2 class="heading-md">7–14 Day Preparation Roadmap</h2>
            <p class="body-sm">Check off milestones as you prepare your manual submission.</p>
            <div class="stack-sm">
              ${steps.map((s, idx) => {
                const label = s.day || (s.step ? `Step ${s.step}` : `Step ${idx + 1}`);
                const title = s.title || s.phase || "Milestone";
                const detail = s.detail || s.task || "";
                const isDone = Boolean(s.done) || s.status === "done";
                return `
                  <label class="card-recessed row-wrap" style="align-items:flex-start; gap:10px; cursor:pointer;">
                    <input type="checkbox" class="st-roadmap-cb" data-idx="${idx}" ${isDone ? "checked" : ""} style="margin-top:4px;">
                    <div style="flex:1;">
                      <div><span class="badge badge-neutral badge-mono">${esc(label)}</span> <strong>${esc(title)}</strong></div>
                      <p class="body-sm" style="margin-top:4px;">${esc(detail)}</p>
                    </div>
                  </label>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }

      const checks = kit.checklist || [];
      return `
        <div class="stack-md">
          <h2 class="heading-md">Document &amp; Submission Checklist</h2>
          <p class="body-sm">Resume, Transcript, NOC, LOR, SOP, Proposal, and Passport/Visa verification items.</p>
          <div class="stack-sm">
            ${checks.map((c, idx) => `
              <label class="card-recessed row-wrap" style="align-items:center; gap:10px; cursor:pointer;">
                <input type="checkbox" class="st-check-cb" data-idx="${idx}" ${c.done ? "checked" : ""}>
                <span class="body-md" style="color:var(--text);">${esc(c.item)}</span>
              </label>
            `).join("")}
          </div>
        </div>
      `;
    };

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Preparation Workspace</span>
          <h1 class="heading-lg">Application Studio</h1>
          <p class="body-md">Select an opportunity to generate and edit fact-grounded application materials. All drafts remain under your control.</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="st-interview-go">Interview Prep ${ICON.arrowRight("sm")}</button>
          <button type="button" class="btn btn-primary btn-sm" id="st-generate-btn">${ICON.sparkles("sm")} ${kit ? "Regenerate Kit" : "Generate Application Kit"}</button>
        </div>
      </section>

      <div class="card-recessed row-between">
        <div class="field" style="flex:1; min-width:260px;">
          <label>Target Opportunity</label>
          <select id="st-opp-select" class="select">
            ${opps.map(o => `<option value="${o.id}" ${o.id === selectedOpp.id ? "selected" : ""}>${esc(o.title)} — ${esc(o.organization)} (${o.match_score}%)</option>`).join("")}
          </select>
        </div>
        ${kit ? `
          <div class="row-wrap" style="padding-top:18px;">
            <button type="button" class="btn btn-secondary btn-sm" id="st-save-draft">Save Draft</button>
            <button type="button" class="btn btn-primary btn-sm" id="st-mark-reviewed">${ICON.check("sm")} Mark Reviewed</button>
          </div>
        ` : ""}
      </div>

      <div class="studio-shell">
        <aside class="studio-rail">
          ${STUDIO_TOOLS.map(t => `
            <button type="button" class="studio-nav-btn ${activeTool === t.id ? "active" : ""}" data-studio-tool="${t.id}">
              <span>${esc(t.label)}</span>
            </button>
          `).join("")}
        </aside>

        <section class="card stack-md" id="st-tool-pane">
          ${renderToolBody()}
        </section>
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/application-studio", html);
    bindDashboardShellEvents(root);

    root.querySelector("#st-opp-select").onchange = e => {
      state.selectedStudioOppId = Number(e.target.value);
      renderDashStudio(root);
    };

    root.querySelector("#st-interview-go").onclick = () => navigate("/dashboard/interview-prep");

    root.querySelectorAll("[data-studio-tool]").forEach(btn => {
      btn.onclick = () => {
        activeTool = btn.dataset.studioTool;
        renderDashStudio(root);
      };
    });

    const triggerGen = async () => {
      const btn = root.querySelector("#st-generate-btn");
      if (btn) btn.disabled = true;
      showToast("Generating grounded Application Kit…");
      try {
        await api(`/api/opportunities/${selectedOpp.id}/kit`, { method: "POST", body: JSON.stringify({}) });
        showToast("Application Kit ready for your review");
        renderDashStudio(root);
      } catch (err) {
        showToast(err.message, "error");
        if (btn) btn.disabled = false;
      }
    };

    root.querySelector("#st-generate-btn").onclick = triggerGen;
    const emptyGen = root.querySelector("#st-gen-empty");
    if (emptyGen) emptyGen.onclick = triggerGen;

    const editProf = root.querySelector("#st-edit-profile-go");
    if (editProf) editProf.onclick = () => navigate("/dashboard/profile");

    root.querySelectorAll("[data-copy-el]").forEach(btn => {
      btn.onclick = () => {
        const el = root.querySelector("#" + btn.dataset.copyEl);
        if (!el) return;
        navigator.clipboard?.writeText(el.value).then(() => showToast("Copied to clipboard")).catch(() => showToast("Select and copy text manually"));
      };
    });

    const persistKit = async status => {
      if (!kit) return;
      const patch = { status };
      const sopEl = root.querySelector("#st-sop-ta");
      if (sopEl) patch.sop_draft = sopEl.value;
      const pitchEl = root.querySelector("#st-pitch-ta");
      if (pitchEl) patch.project_pitch = pitchEl.value;
      const outEl = root.querySelector("#st-outreach-ta");
      if (outEl) patch.outreach_draft = outEl.value;

      const qaEls = root.querySelectorAll(".st-qa-ta");
      if (qaEls.length && Array.isArray(kit.portal_answers)) {
        patch.portal_answers = kit.portal_answers.map((qa, i) => ({
          ...qa,
          draft: root.querySelector(`.st-qa-ta[data-qa-idx="${i}"]`)?.value ?? qa.draft
        }));
      }
      const roadCbs = root.querySelectorAll(".st-roadmap-cb");
      if (roadCbs.length && Array.isArray(kit.roadmap)) {
        patch.roadmap = kit.roadmap.map((r, i) => {
          const checked = Boolean(root.querySelector(`.st-roadmap-cb[data-idx="${i}"]`)?.checked);
          return {
            ...r,
            done: checked,
            status: checked ? "done" : "pending"
          };
        });
      }
      const chkCbs = root.querySelectorAll(".st-check-cb");
      if (chkCbs.length && Array.isArray(kit.checklist)) {
        patch.checklist = kit.checklist.map((c, i) => ({
          ...c,
          done: Boolean(root.querySelector(`.st-check-cb[data-idx="${i}"]`)?.checked)
        }));
      }

      try {
        await api(`/api/kits/${kit.id}`, { method: "PATCH", body: JSON.stringify(patch) });
        showToast(`Saved kit (${status})`);
        renderDashStudio(root);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    const saveDraftBtn = root.querySelector("#st-save-draft");
    if (saveDraftBtn) saveDraftBtn.onclick = () => persistKit("DRAFT");
    const revBtn = root.querySelector("#st-mark-reviewed");
    if (revBtn) revBtn.onclick = () => persistKit("REVIEWED");
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/application-studio", renderErrorState(err.message, "st-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#st-retry");
    if (r) r.onclick = () => renderDashStudio(root);
  }
}
