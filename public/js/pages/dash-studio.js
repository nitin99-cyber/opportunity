import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

const STUDIO_TOOLS = [
  { id: "brief", label: "Opportunity Brief", intro: "Full synthesis of facts, strategy, eligibility, funding, and evidence gaps." },
  { id: "resume", label: "Resume Tailoring", intro: "Section-by-section CV diagnosis, factual bullet diffs, and ATS alignment." },
  { id: "sop", label: "SOP & Motivation Letter", intro: "Personalized full and short motivation drafts grounded in verified work." },
  { id: "pitch", label: "Research Proposal", intro: "15-section undergraduate-scoped proposal & project pitch." },
  { id: "outreach", label: "Professor Outreach", intro: "Manual-send inquiry drafts, follow-ups, and NOC / LOR templates." },
  { id: "questions", label: "Question Assistant", intro: "Word-limited portal answers grounded in unique evidence per prompt." },
  { id: "gaps", label: "Skill Gap Analyzer", intro: "Categorized readiness matrix, learning sequence, and mini-project plan." },
  { id: "roadmap", label: "Preparation Roadmap", intro: "Deadline-aware daily plan sized to your remaining days and hours/day." },
  { id: "checklist", label: "Document Checklist", intro: "Requirement-classified document tracker (Required / Optional / Conditional / Unknown)." }
];

let activeTool = "brief";
let sopTone = "full";
let hoursPerDay = 2;
const dirtyBuffers = new Map(); // kitId -> { sop_draft, project_pitch, outreach_draft, short_email, portal_answers, roadmap, checklist }

function wc(str = "") {
  return String(str || "").trim().split(/\s+/).filter(Boolean).length;
}

function statusMetaBadge(status, provider) {
  const s = String(status || "DETERMINISTIC_FALLBACK").toUpperCase();
  if (s === "AI_GENERATED") return `<span class="badge badge-verified">AI Generated · ${esc(provider || "AI")}</span>`;
  if (s === "USER_EDITED") return `<span class="badge badge-primary">User Edited</span>`;
  if (s === "PARTIALLY_GENERATED") return `<span class="badge badge-warning">Partially Generated · ${esc(provider || "")}</span>`;
  if (s === "AWAITING_USER_INFO") return `<span class="badge badge-error">Awaiting User Info</span>`;
  return `<span class="badge badge-warning">Deterministic Fallback</span>`;
}

function buildMarkdownExport(kit, opp) {
  const tp = kit.tool_payloads || {};
  const b = tp.brief || kit.brief || {};
  const sop = tp.sop || {};
  const p = tp.pitch || {};
  const out = tp.outreach || {};
  const qs = Array.isArray(tp.questions) ? tp.questions : (kit.portal_answers || []);
  const rm = Array.isArray(tp.roadmap) ? tp.roadmap : (kit.roadmap || []);
  return [
    `# Application Kit: ${opp.title} — ${opp.organization}`,
    `Provider: ${kit.provider_model} | Status: ${kit.status}`,
    ``,
    `## 1. Opportunity Brief`,
    b.executive_summary || "",
    `Strategy: ${b.recommended_strategy || ""}`,
    ``,
    `## 2. SOP Draft`,
    sop.full_draft || kit.sop_draft || "",
    ``,
    `## 3. Research Proposal / Pitch`,
    p.editable_summary || kit.project_pitch || "",
    ``,
    `## 4. Professor Outreach`,
    out.detailed_email || kit.outreach_draft || "",
    ``,
    `## 5. Question Assistant`,
    ...qs.map(q => `### ${q.question}\n${q.draft}`),
    ``,
    `## 6. Daily Roadmap`,
    ...rm.map(d => `- [${d.done ? "x" : " "}] ${d.day} (${d.estimated_hours || "2h"}): ${d.title} — ${d.expected_deliverable || d.detail || ""}`)
  ].join("\n\n");
}

export async function renderDashStudio(root) {
  root.innerHTML = renderDashboardShell("/dashboard/application-studio", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const opps = await api("/api/opportunities?sort=score");
    if (!opps.length) {
      root.innerHTML = renderDashboardShell("/dashboard/application-studio", renderEmptyState({
        title: "No opportunities available for preparation yet",
        description: "Explore or add an opportunity first to generate a personalized Application Kit.",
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
    const [kits, studioCtx] = await Promise.all([
      api(`/api/opportunities/${selectedOpp.id}/kits`).catch(() => []),
      api(`/api/opportunities/${selectedOpp.id}/studio-context?hours_per_day=${hoursPerDay}`).catch(() => null)
    ]);
    const kit = kits[0] || null;
    if (kit && !dirtyBuffers.has(kit.id)) {
      dirtyBuffers.set(kit.id, { dirty: false });
    }
    const buf = kit ? (dirtyBuffers.get(kit.id) || { dirty: false }) : { dirty: false };

    const captureCurrentDomToBuffer = () => {
      if (!kit) return;
      const b = dirtyBuffers.get(kit.id) || { dirty: false };
      const sopEl = root.querySelector("#st-sop-ta");
      if (sopEl) {
        if (sopTone === "short") {
          const orig = kit.tool_payloads?.sop?.short_draft || "";
          if (sopEl.value !== orig) { b.short_draft = sopEl.value; b.dirty = true; }
        } else {
          const orig = kit.tool_payloads?.sop?.full_draft || kit.sop_draft || "";
          if (sopEl.value !== orig) { b.sop_draft = sopEl.value; b.dirty = true; }
        }
      }
      const pitchEl = root.querySelector("#st-pitch-ta");
      if (pitchEl && pitchEl.value !== (kit.tool_payloads?.pitch?.editable_summary || kit.project_pitch || "")) {
        b.project_pitch = pitchEl.value;
        b.dirty = true;
      }
      const outEl = root.querySelector("#st-outreach-ta");
      if (outEl && outEl.value !== (kit.tool_payloads?.outreach?.detailed_email || kit.outreach_draft || "")) {
        b.outreach_draft = outEl.value;
        b.dirty = true;
      }
      const shortOutEl = root.querySelector("#st-outreach-short-ta");
      if (shortOutEl && shortOutEl.value !== (kit.tool_payloads?.outreach?.short_email || "")) {
        b.short_email = shortOutEl.value;
        b.dirty = true;
      }
      const qaEls = root.querySelectorAll(".st-qa-ta");
      if (qaEls.length) {
        const baseQs = buf.portal_answers || kit.tool_payloads?.questions || kit.portal_answers || [];
        const nextQs = baseQs.map((qa, i) => ({
          ...qa,
          draft: root.querySelector(`.st-qa-ta[data-qa-idx="${i}"]`)?.value ?? qa.draft
        }));
        if (JSON.stringify(nextQs) !== JSON.stringify(baseQs)) {
          b.portal_answers = nextQs;
          b.dirty = true;
        }
      }
      const roadCbs = root.querySelectorAll(".st-roadmap-cb");
      if (roadCbs.length) {
        const baseRm = buf.roadmap || kit.tool_payloads?.roadmap || kit.roadmap || [];
        const nextRm = baseRm.map((r, i) => {
          const checked = Boolean(root.querySelector(`.st-roadmap-cb[data-idx="${i}"]`)?.checked);
          return { ...r, done: checked, status: checked ? "done" : "pending" };
        });
        if (JSON.stringify(nextRm) !== JSON.stringify(baseRm)) {
          b.roadmap = nextRm;
          b.dirty = true;
        }
      }
      const chkCbs = root.querySelectorAll(".st-check-cb");
      if (chkCbs.length) {
        const baseChk = buf.checklist || kit.tool_payloads?.checklist || kit.checklist || [];
        const nextChk = baseChk.map((c, i) => ({
          ...c,
          done: Boolean(root.querySelector(`.st-check-cb[data-idx="${i}"]`)?.checked)
        }));
        if (JSON.stringify(nextChk) !== JSON.stringify(baseChk)) {
          b.checklist = nextChk;
          b.dirty = true;
        }
      }
      dirtyBuffers.set(kit.id, b);
    };

    const renderContextBanner = () => {
      if (!studioCtx) return "";
      const qc = studioCtx.quality_checks || {};
      const pe = qc.profile_evidence_coverage || {};
      const oe = qc.opportunity_evidence_coverage || {};
      const cons = studioCtx.constraints || {};
      const missingList = qc.missing_information || [];
      return `
        <details class="card-recessed" ${missingList.length ? "open" : ""}>
          <summary style="cursor:pointer; font-weight:600; font-size:13px;">
            Personalization Context &amp; Evidence Coverage
            <span class="badge badge-neutral" style="margin-left:8px;">Profile: ${(pe.present || []).length} signals · ${pe.projects_count || 0} projects</span>
            <span class="badge badge-neutral">Opp Evidence: ${oe.evidence_count || 0} quotes · ${oe.researchers_count || 0} faculty leads</span>
            <span class="badge ${cons.roadmap_mode === "emergency" ? "badge-error" : "badge-neutral"}">${cons.days_remaining !== null && cons.days_remaining !== undefined ? `${cons.days_remaining} days left` : "Deadline unstated"}</span>
          </summary>
          <div class="stack-sm" style="margin-top:10px; font-size:13px;">
            <div class="row-wrap" style="justify-content:space-between;">
              <span><strong>Included Student Signals:</strong> ${esc((pe.present || []).join(", ") || "Minimal profile — update My Profile")}</span>
              <div class="row-wrap">
                <label style="font-size:12px;">Prep Pace:
                  <select id="st-hours-sel" class="select" style="width:auto; padding:2px 8px; display:inline-block;">
                    ${[1, 2, 3, 4, 6].map(h => `<option value="${h}" ${hoursPerDay === h ? "selected" : ""}>${h}h / day</option>`).join("")}
                  </select>
                </label>
                <button type="button" class="btn btn-secondary btn-xs" id="st-edit-profile-top">Update Profile</button>
              </div>
            </div>
            ${missingList.length ? `
              <div style="color:var(--on-warning); background:var(--warning-bg); padding:8px 10px; border-radius:var(--radius);">
                <strong>Missing Information (never fabricated):</strong> ${esc(missingList.join(" · "))}
              </div>
            ` : `<span class="badge badge-verified" style="align-self:flex-start;">Core profile &amp; opportunity context available</span>`}
          </div>
        </details>
      `;
    };

    const renderToolHeader = toolId => {
      const def = STUDIO_TOOLS.find(t => t.id === toolId) || STUDIO_TOOLS[0];
      const meta = kit?.generation_meta?.[toolId] || {};
      const status = buf.dirty ? "USER_EDITED" : (meta.status || (kit?.provider_model?.includes("deterministic") ? "DETERMINISTIC_FALLBACK" : "AI_GENERATED"));
      const flags = meta.unsupported_flags || [];
      return `
        <div class="stack-sm" style="border-bottom:1px solid var(--border-subtle); padding-bottom:12px;">
          <div class="row-between" style="flex-wrap:wrap; gap:8px;">
            <div>
              <h2 class="heading-md">${esc(def.label)}</h2>
              <p class="body-sm">${esc(def.intro)}</p>
            </div>
            <div class="row-wrap">
              ${statusMetaBadge(status, meta.provider || kit?.provider_model)}
              ${buf.dirty ? `<span class="badge badge-warning">Unsaved edits</span>` : ""}
              ${kit ? `<button type="button" class="btn btn-secondary btn-xs" id="st-regen-sec-btn" data-sec="${toolId}">${ICON.refresh("sm")} Regenerate Section</button>` : ""}
            </div>
          </div>
          ${flags.length ? `<div class="badge badge-error">Grounding check: ${esc(flags.join(" | "))}</div>` : ""}
        </div>
      `;
    };

    const renderToolBody = () => {
      if (!kit) {
        return renderEmptyState({
          title: "No Application Kit generated for this opportunity yet",
          description: "Click 'Generate Application Kit' above to create deeply personalized, editable drafts powered by your profile and official evidence.",
          actionLabel: "Generate Application Kit",
          actionId: "st-gen-empty",
          icon: ICON.sparkles("lg")
        });
      }

      const tp = kit.tool_payloads || {};
      const hdr = renderToolHeader(activeTool);

      if (activeTool === "brief") {
        const b = tp.brief || kit.brief || {};
        const ed = b.evidence_distinction || {};
        return `
          ${hdr}
          <div class="stack-md">
            <div class="card-recessed stack-xs">
              <span class="label-sm-caps">Executive Summary</span>
              <p class="body-md">${esc(b.executive_summary || selectedOpp.description || "")}</p>
            </div>
            <div class="grid-2" style="gap:12px;">
              <div class="card-recessed"><strong>What Project Involves</strong><p class="body-sm">${esc(b.what_project_involves || "Check official page")}</p></div>
              <div class="card-recessed"><strong>Organization Overview</strong><p class="body-sm">${esc(b.organization_overview || selectedOpp.organization)}</p></div>
              <div class="card-recessed"><strong>Eligibility &amp; Criteria</strong><p class="body-sm">${esc(formatEnum(b.eligibility_breakdown?.status || b.eligibility_status || selectedOpp.eligibility_status))} — ${esc(b.eligibility_breakdown?.criteria_summary || "")}</p></div>
              <div class="card-recessed"><strong>Funding &amp; Stipend</strong><p class="body-sm">${esc(b.funding_breakdown?.tier || b.funding_label || formatEnum(selectedOpp.funding_classification))} (${esc(b.funding_breakdown?.stipend || selectedOpp.stipend_amount || "Unstated")})</p></div>
            </div>
            <div class="grid-2" style="gap:12px;">
              <div class="card-recessed stack-xs">
                <strong>Your Strengths</strong>
                ${(b.student_strengths || []).map(x => `<p class="body-sm">• ${esc(x)}</p>`).join("") || `<p class="body-sm">Update My Profile skills &amp; projects.</p>`}
              </div>
              <div class="card-recessed stack-xs">
                <strong>Gaps, Risks &amp; Unknowns</strong>
                ${[...(b.student_gaps || []), ...(b.risks_and_unknowns || [])].map(x => `<p class="body-sm">• ${esc(x)}</p>`).join("") || `<p class="body-sm">None flagged.</p>`}
              </div>
            </div>
            <div class="card-recessed stack-xs">
              <strong>Recommended Strategy &amp; Deadline Procedure</strong>
              <p class="body-sm">${esc(b.recommended_strategy || "")}</p>
              <p class="body-sm badge-mono">${esc(b.deadline_and_procedure || formatShortDate(selectedOpp.deadline))}</p>
            </div>
            <details class="card-recessed">
              <summary style="cursor:pointer; font-weight:600; font-size:13px;">Facts vs Inferred Analysis vs Missing Information &amp; Citations (${(b.citations || []).length})</summary>
              <div class="stack-sm" style="margin-top:10px;">
                <div><strong>Verified Facts:</strong> ${(ed.verified_facts || []).map(x => `<div class="body-sm">• ${esc(x)}</div>`).join("")}</div>
                <div><strong>Inferred Analysis:</strong> ${(ed.inferred_analysis || []).map(x => `<div class="body-sm">• ${esc(x)}</div>`).join("")}</div>
                ${(b.citations || []).map(c => `<div class="evidence-quote"><strong>${esc(c.field)}:</strong> "${esc(c.quote)}"</div>`).join("")}
              </div>
            </details>
          </div>
        `;
      }

      if (activeTool === "resume") {
        const res = tp.resume || {};
        const diag = res.diagnosis || {};
        const secRev = res.section_review || {};
        const edits = res.bullet_edits || kit.resume_diffs || [];
        const missEv = res.missing_evidence_plan || [];
        const ats = res.ats_keywords || {};
        return `
          ${hdr}
          <div class="stack-md">
            <div class="card-recessed stack-xs">
              <span class="label-sm-caps">Resume Diagnosis</span>
              <p class="body-md"><strong>${esc(diag.overall_relevance || "Skill-based alignment evaluated")}</strong></p>
              ${(diag.formatting_issues || []).map(f => `<p class="body-sm">• ${esc(f)}</p>`).join("")}
            </div>
            <details class="card-recessed">
              <summary style="cursor:pointer; font-weight:600; font-size:13px;">Section-by-Section Review (Education, Skills, Projects, Experience, Research)</summary>
              <div class="stack-xs" style="margin-top:8px;">
                ${Object.entries(secRev).map(([k, v]) => `<p class="body-sm"><strong>${esc(formatEnum(k))}:</strong> ${esc(v)}</p>`).join("")}
              </div>
            </details>
            <div class="stack-sm">
              <span class="label-sm-caps">Grounded Bullet Edits (${edits.length})</span>
              ${edits.map(ed => `
                <div class="card-recessed stack-xs">
                  <div class="row-between"><strong>${esc(ed.item_title || ed.section)}</strong><span class="badge badge-neutral">${esc(ed.requirement_addressed || ed.keywords_targeted || "Alignment")}</span></div>
                  <p class="body-sm"><strong>Original:</strong> ${esc(ed.original_bullet || ed.before || "")}</p>
                  <p class="body-sm" style="color:var(--text);"><strong>Suggested Rewrite:</strong> ${esc(ed.suggested_bullet || ed.after || "")}</p>
                  <p class="body-sm"><em>Why:</em> ${esc(ed.reason_for_change || ed.note || "")} ${ed.evidence_needed ? `· Need: ${esc(ed.evidence_needed)}` : ""}</p>
                </div>
              `).join("")}
            </div>
            ${missEv.length ? `
              <div class="stack-sm">
                <span class="label-sm-caps">Missing Evidence &amp; Practical Proof Plan</span>
                ${missEv.map(m => `
                  <div class="card-recessed stack-xs">
                    <strong>${esc(m.what_is_absent)}</strong>
                    <p class="body-sm">${esc(m.why_it_matters)} → <strong>Action:</strong> ${esc(m.how_to_demonstrate)}</p>
                  </div>
                `).join("")}
              </div>
            ` : ""}
            <div class="grid-2" style="gap:12px;">
              <div class="card-recessed"><strong>ATS Keywords Matched:</strong><p class="body-sm">${esc((ats.matched || []).join(", ") || "None matched")}</p></div>
              <div class="card-recessed"><strong>Keywords to Add Honestly:</strong><p class="body-sm">${esc((ats.add_naturally || []).join(", ") || "None")}</p></div>
            </div>
          </div>
        `;
      }

      if (activeTool === "sop") {
        const sop = tp.sop || {};
        const fullVal = buf.sop_draft !== undefined ? buf.sop_draft : (sop.full_draft || kit.sop_draft || "");
        const shortVal = buf.short_draft !== undefined ? buf.short_draft : (sop.short_draft || "");
        const shown = sopTone === "short" ? shortVal : fullVal;
        return `
          ${hdr}
          <div class="stack-md">
            <div class="row-between" style="flex-wrap:wrap; gap:8px;">
              <div class="row-wrap">
                <button type="button" class="tab-chip ${sopTone === "full" ? "active" : ""}" data-sop-tone="full">Full Academic Draft</button>
                <button type="button" class="tab-chip ${sopTone === "short" ? "active" : ""}" data-sop-tone="short">Concise Short Draft</button>
                <span class="badge badge-mono" id="st-sop-wc">${wc(shown)} words</span>
              </div>
              <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-sop-ta">Copy Text</button>
            </div>
            <textarea class="textarea" id="st-sop-ta" style="min-height:280px;">${esc(shown)}</textarea>
            <div class="grid-2" style="gap:12px;">
              <div class="card-recessed stack-xs">
                <strong>Missing Info Checklist</strong>
                ${(sop.missing_info_checklist || []).map(x => `<p class="body-sm">• ${esc(x)}</p>`).join("") || `<p class="body-sm">Ready to personalize final lab names.</p>`}
              </div>
              <div class="card-recessed stack-xs">
                <strong>Personalization Choices Made</strong>
                ${(sop.personalization_choices || []).map(x => `<p class="body-sm">• ${esc(x)}</p>`).join("")}
              </div>
            </div>
          </div>
        `;
      }

      if (activeTool === "pitch") {
        const p = tp.pitch || {};
        const pitchVal = buf.project_pitch !== undefined ? buf.project_pitch : (p.editable_summary || kit.project_pitch || "");
        return `
          ${hdr}
          <div class="stack-md">
            <div class="card-recessed stack-xs">
              <span class="label-sm-caps">Proposed Title</span>
              <p class="body-md"><strong>${esc(p.proposed_title || selectedOpp.title)}</strong></p>
              ${p.feasibility_assessment ? `<p class="body-sm"><strong>Feasibility:</strong> ${esc(p.feasibility_assessment)}</p>` : ""}
            </div>
            <details class="card-recessed" open>
              <summary style="cursor:pointer; font-weight:600; font-size:13px;">Full 15-Part Proposal Structure (Problem, Methodology, Deliverables, Risks)</summary>
              <div class="stack-xs" style="margin-top:8px;">
                ${p.background_context ? `<p class="body-sm"><strong>Background:</strong> ${esc(p.background_context)}</p>` : ""}
                ${p.problem_statement ? `<p class="body-sm"><strong>Problem:</strong> ${esc(p.problem_statement)}</p>` : ""}
                ${p.research_gap ? `<p class="body-sm"><strong>Gap:</strong> ${esc(p.research_gap)}</p>` : ""}
                ${(p.objectives || []).length ? `<p class="body-sm"><strong>Objectives:</strong> ${esc(p.objectives.join(" · "))}</p>` : ""}
                ${(p.research_questions || []).length ? `<p class="body-sm"><strong>Research Questions:</strong> ${esc(p.research_questions.join(" · "))}</p>` : ""}
                ${p.methodology ? `<p class="body-sm"><strong>Methodology:</strong> ${esc(p.methodology)}</p>` : ""}
                ${(p.expected_deliverables || []).length ? `<p class="body-sm"><strong>Deliverables:</strong> ${esc(p.expected_deliverables.join(" · "))}</p>` : ""}
                ${(p.evaluation_criteria || []).length ? `<p class="body-sm"><strong>Evaluation Criteria:</strong> ${esc(p.evaluation_criteria.join(" · "))}</p>` : ""}
                ${(p.timeline || []).length ? `<p class="body-sm"><strong>Timeline:</strong> ${esc(p.timeline.join(" · "))}</p>` : ""}
                ${(p.risks_and_limitations || []).length ? `<p class="body-sm"><strong>Risks:</strong> ${esc(p.risks_and_limitations.join(" · "))}</p>` : ""}
                ${(p.literature_and_references || []).length ? `<p class="body-sm"><strong>Verified References:</strong> ${esc(p.literature_and_references.join(" · "))}</p>` : ""}
              </div>
            </details>
            <div class="row-between">
              <span class="label-sm-caps">Editable Proposal Summary</span>
              <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-pitch-ta">Copy Text</button>
            </div>
            <textarea class="textarea" id="st-pitch-ta" style="min-height:220px;">${esc(pitchVal)}</textarea>
          </div>
        `;
      }

      if (activeTool === "outreach") {
        const out = tp.outreach || {};
        const detailVal = buf.outreach_draft !== undefined ? buf.outreach_draft : (out.detailed_email || kit.outreach_draft || "");
        const shortVal = buf.short_email !== undefined ? buf.short_email : (out.short_email || "");
        const followUps = out.follow_up_emails || kit.follow_up_drafts || [];
        const nocEmail = out.noc_email || kit.noc_lor_drafts?.noc_email || "";
        const lorEmail = out.lor_email || kit.noc_lor_drafts?.lor_email || "";
        return `
          ${hdr}
          <div class="stack-md">
            ${out.vacancy_note ? `<div class="badge badge-neutral">${esc(out.vacancy_note)}</div>` : ""}
            ${(out.subject_alternatives || []).length ? `
              <div class="card-recessed stack-xs">
                <span class="label-sm-caps">Subject Alternatives</span>
                ${out.subject_alternatives.map(s => `<div class="body-sm badge-mono">• ${esc(s)}</div>`).join("")}
              </div>
            ` : ""}
            <div class="row-between">
              <strong>Detailed Inquiry Email (Manual Send Only)</strong>
              <div class="row-wrap">
                <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-outreach-ta">Copy Detailed</button>
                <a class="btn btn-primary btn-xs" href="mailto:?subject=${encodeURIComponent(out.subject_alternatives?.[0] || `Research Inquiry — ${selectedOpp.organization}`)}&body=${encodeURIComponent(detailVal)}">Open Email Client</a>
              </div>
            </div>
            <textarea class="textarea" id="st-outreach-ta" style="min-height:200px;">${esc(detailVal)}</textarea>
            ${shortVal ? `
              <details class="card-recessed">
                <summary style="cursor:pointer; font-weight:600; font-size:13px;">Short Outreach Email Variant</summary>
                <div class="stack-xs" style="margin-top:8px;">
                  <button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-outreach-short-ta" style="align-self:flex-end;">Copy Short</button>
                  <textarea class="textarea" id="st-outreach-short-ta" style="min-height:140px;">${esc(shortVal)}</textarea>
                </div>
              </details>
            ` : ""}
            ${followUps.length ? `
              <details class="card-recessed">
                <summary style="cursor:pointer; font-weight:600; font-size:13px;">Follow-Up Sequence (${followUps.length})</summary>
                <div class="stack-sm" style="margin-top:8px;">
                  ${followUps.map((fu, idx) => `
                    <div class="stack-xs">
                      <div class="row-between"><strong>${esc(fu.timing)} · ${esc(fu.subject)}</strong><button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-fu-${idx}">Copy</button></div>
                      <textarea class="textarea" id="st-fu-${idx}" readonly style="min-height:100px;">${esc(fu.body || "")}</textarea>
                    </div>
                  `).join("")}
                </div>
              </details>
            ` : ""}
            ${(nocEmail || lorEmail) ? `
              <details class="card-recessed">
                <summary style="cursor:pointer; font-weight:600; font-size:13px;">Institutional NOC &amp; Faculty LOR Templates</summary>
                <div class="stack-sm" style="margin-top:8px;">
                  ${nocEmail ? `<div class="row-between"><strong>NOC / Bonafide Request</strong><button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-noc-ta">Copy</button></div><textarea class="textarea" id="st-noc-ta" readonly style="min-height:120px;">${esc(nocEmail)}</textarea>` : ""}
                  ${lorEmail ? `<div class="row-between"><strong>Faculty LOR Request</strong><button type="button" class="btn btn-secondary btn-xs" data-copy-el="st-lor-ta">Copy</button></div><textarea class="textarea" id="st-lor-ta" readonly style="min-height:120px;">${esc(lorEmail)}</textarea>` : ""}
                </div>
              </details>
            ` : ""}
          </div>
        `;
      }

      if (activeTool === "questions") {
        const answers = buf.portal_answers || (Array.isArray(tp.questions) ? tp.questions : (kit.portal_answers || []));
        return `
          ${hdr}
          <div class="stack-md">
            ${answers.map((qa, idx) => {
              const count = wc(qa.draft);
              const limit = Number(qa.word_limit) || 180;
              return `
                <div class="card-recessed stack-xs">
                  <div class="row-between">
                    <strong>${esc(qa.question)}</strong>
                    <span class="badge ${count > limit ? "badge-error" : "badge-neutral"} badge-mono st-qa-wc" data-wc-idx="${idx}">${count} / ${limit} words</span>
                  </div>
                  ${qa.what_it_assesses ? `<p class="body-sm"><em>Assesses:</em> ${esc(qa.what_it_assesses)}</p>` : ""}
                  ${(qa.relevant_evidence || []).length ? `<p class="body-sm"><em>Evidence:</em> ${esc(qa.relevant_evidence.join(" · "))}</p>` : ""}
                  <textarea class="textarea st-qa-ta" data-qa-idx="${idx}" data-qa-limit="${limit}" style="min-height:110px;">${esc(qa.draft)}</textarea>
                  ${qa.why_it_works ? `<p class="body-sm"><em>Why this works:</em> ${esc(qa.why_it_works)}</p>` : ""}
                </div>
              `;
            }).join("")}
          </div>
        `;
      }

      if (activeTool === "gaps") {
        const gaps = Array.isArray(tp.gaps) && tp.gaps.length ? tp.gaps : (kit.skill_gap_plan || []);
        return `
          ${hdr}
          <div class="stack-md">
            ${gaps.length ? gaps.map(g => `
              <div class="card-recessed stack-xs">
                <div class="row-between">
                  <strong>${esc(g.skill)}</strong>
                  <div class="row-wrap">
                    <span class="badge ${g.category === "ALREADY_DEMONSTRATED" ? "badge-verified" : (g.category === "MAJOR_MISSING_REQUIREMENT" ? "badge-error" : "badge-warning")}">${esc(formatEnum(g.category || "GAP"))}</span>
                    ${g.estimated_time ? `<span class="badge badge-mono">${esc(g.estimated_time)}</span>` : ""}
                  </div>
                </div>
                ${g.current_proficiency ? `<p class="body-sm"><strong>Profile Evidence:</strong> ${esc(g.current_proficiency)}${g.evidence_supporting ? ` (${esc(g.evidence_supporting)})` : ""}</p>` : ""}
                <p class="body-sm">${esc(g.why_it_matters || g.action || "")}</p>
                ${(g.learning_sequence || []).length ? `<p class="body-sm"><strong>Sequence:</strong> ${esc(g.learning_sequence.join(" → "))}</p>` : ""}
                ${g.mini_project ? `<p class="body-sm"><strong>Mini-Proof:</strong> ${esc(g.mini_project)}</p>` : ""}
              </div>
            `).join("") : `<div class="badge badge-verified">No major skill gaps flagged against published requirements.</div>`}
          </div>
        `;
      }

      if (activeTool === "roadmap") {
        const steps = buf.roadmap || (Array.isArray(tp.roadmap) && tp.roadmap.length ? tp.roadmap : (kit.roadmap || []));
        return `
          ${hdr}
          <div class="stack-md">
            ${steps.map((s, idx) => {
              const label = s.day || `Day ${idx + 1}`;
              const isDone = Boolean(s.done) || s.status === "done";
              return `
                <label class="card-recessed row-wrap" style="align-items:flex-start; gap:10px; cursor:pointer;">
                  <input type="checkbox" class="st-roadmap-cb" data-idx="${idx}" ${isDone ? "checked" : ""} style="margin-top:4px;">
                  <div style="flex:1;" class="stack-xs">
                    <div class="row-between">
                      <div>
                        <span class="badge badge-neutral badge-mono">${esc(label)}${s.date ? ` · ${esc(s.date)}` : ""}</span>
                        <strong style="margin-left:6px;">${esc(s.title || s.phase || "Milestone")}</strong>
                      </div>
                      <span class="badge ${s.priority === "HIGH" ? "badge-warning" : "badge-neutral"} badge-mono">${esc(s.priority || "MED")} · ${esc(s.estimated_hours || `${hoursPerDay}h`)}</span>
                    </div>
                    <p class="body-sm">${esc(Array.isArray(s.tasks) ? s.tasks.join(" · ") : (s.detail || s.task || ""))}</p>
                    ${s.expected_deliverable ? `<p class="body-sm"><strong>Deliverable:</strong> ${esc(s.expected_deliverable)}</p>` : ""}
                  </div>
                </label>
              `;
            }).join("")}
          </div>
        `;
      }

      const checks = buf.checklist || (Array.isArray(tp.checklist) && tp.checklist.length ? tp.checklist : (kit.checklist || []));
      return `
        ${hdr}
        <div class="stack-md">
          ${checks.map((c, idx) => `
            <label class="card-recessed row-wrap" style="align-items:flex-start; gap:10px; cursor:pointer;">
              <input type="checkbox" class="st-check-cb" data-idx="${idx}" ${c.done ? "checked" : ""} style="margin-top:4px;">
              <div style="flex:1;" class="stack-xs">
                <div class="row-between">
                  <strong style="color:var(--text);">${esc(c.item)}</strong>
                  <span class="badge ${c.classification === "REQUIRED" ? "badge-primary" : (c.classification === "OPTIONAL" ? "badge-neutral" : "badge-warning")}">${esc(c.classification || "CONDITIONAL")}</span>
                </div>
                ${c.why_needed ? `<p class="body-sm">${esc(c.why_needed)}</p>` : ""}
                ${(c.who_provides || c.expected_format) ? `<p class="body-sm"><strong>Provider:</strong> ${esc(c.who_provides || "Self")} · <strong>Format:</strong> ${esc(c.expected_format || "PDF")}${c.template_hint ? ` · Template: ${esc(c.template_hint)}` : ""}</p>` : ""}
                ${c.remaining_actions ? `<p class="body-sm"><strong>Next:</strong> ${esc(c.remaining_actions)}</p>` : ""}
              </div>
            </label>
          `).join("")}
        </div>
      `;
    };

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">AI Preparation Workspace</span>
          <h1 class="heading-lg">Application Studio</h1>
          <p class="body-md">Deeply personalized, evidence-grounded preparation across all 9 tools. Every draft remains under your control.</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="st-interview-go">Interview Prep ${ICON.arrowRight("sm")}</button>
          ${kit ? `<button type="button" class="btn btn-secondary btn-sm" id="st-history-btn">History (${(kit.revisions || []).length})</button>` : ""}
          ${kit ? `<button type="button" class="btn btn-secondary btn-sm" id="st-export-md">Export .md</button>` : ""}
          <button type="button" class="btn btn-primary btn-sm" id="st-generate-btn">${ICON.sparkles("sm")} ${kit ? "Regenerate All" : "Generate Application Kit"}</button>
        </div>
      </section>

      ${renderContextBanner()}

      <div class="card-recessed row-between" style="flex-wrap:wrap; gap:10px;">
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
          ${STUDIO_TOOLS.map(t => {
            const st = kit?.generation_meta?.[t.id]?.status;
            const mark = st === "USER_EDITED" ? "·" : "";
            return `
              <button type="button" class="studio-nav-btn ${activeTool === t.id ? "active" : ""}" data-studio-tool="${t.id}">
                <span>${esc(t.label)}${mark ? ` ${mark}` : ""}</span>
              </button>
            `;
          }).join("")}
        </aside>

        <section class="card stack-md" id="st-tool-pane">
          ${renderToolBody()}
        </section>
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/application-studio", html);
    bindDashboardShellEvents(root);

    const hoursSel = root.querySelector("#st-hours-sel");
    if (hoursSel) hoursSel.onchange = e => {
      captureCurrentDomToBuffer();
      hoursPerDay = Number(e.target.value) || 2;
      renderDashStudio(root);
    };

    const editProfTop = root.querySelector("#st-edit-profile-top");
    if (editProfTop) editProfTop.onclick = () => {
      captureCurrentDomToBuffer();
      if (buf.dirty && !window.confirm("You have unsaved edits in Application Studio. Continue to My Profile (drafts remain cached until reload)?")) return;
      navigate("/dashboard/profile");
    };

    root.querySelector("#st-opp-select").onchange = e => {
      captureCurrentDomToBuffer();
      if (kit && dirtyBuffers.get(kit.id)?.dirty) {
        if (!window.confirm("Switch opportunity with unsaved edits? Unsaved changes in this tab buffer will stay cached for this kit ID.")) {
          e.target.value = String(selectedOpp.id);
          return;
        }
      }
      state.selectedStudioOppId = Number(e.target.value);
      renderDashStudio(root);
    };

    root.querySelector("#st-interview-go").onclick = () => navigate("/dashboard/interview-prep");

    root.querySelectorAll("[data-studio-tool]").forEach(btn => {
      btn.onclick = () => {
        captureCurrentDomToBuffer();
        activeTool = btn.dataset.studioTool;
        renderDashStudio(root);
      };
    });

    root.querySelectorAll("[data-sop-tone]").forEach(btn => {
      btn.onclick = () => {
        captureCurrentDomToBuffer();
        sopTone = btn.dataset.sopTone;
        renderDashStudio(root);
      };
    });

    const sopTa = root.querySelector("#st-sop-ta");
    if (sopTa) sopTa.oninput = () => {
      const wcEl = root.querySelector("#st-sop-wc");
      if (wcEl) wcEl.textContent = `${wc(sopTa.value)} words`;
      const b = dirtyBuffers.get(kit.id) || { dirty: false };
      if (sopTone === "short") b.short_draft = sopTa.value; else b.sop_draft = sopTa.value;
      b.dirty = true;
      dirtyBuffers.set(kit.id, b);
    };

    root.querySelectorAll(".st-qa-ta").forEach(ta => {
      ta.oninput = () => {
        const idx = ta.dataset.qaIdx;
        const limit = Number(ta.dataset.qaLimit) || 180;
        const badge = root.querySelector(`.st-qa-wc[data-wc-idx="${idx}"]`);
        if (badge) {
          const c = wc(ta.value);
          badge.textContent = `${c} / ${limit} words`;
          badge.className = `badge ${c > limit ? "badge-error" : "badge-neutral"} badge-mono st-qa-wc`;
        }
      };
    });

    const triggerGen = async () => {
      const btn = root.querySelector("#st-generate-btn");
      if (btn) btn.disabled = true;
      showToast("Generating personalized AI Application Kit across all 9 tools…");
      try {
        await api(`/api/opportunities/${selectedOpp.id}/kit`, {
          method: "POST",
          body: JSON.stringify({ constraints: { hours_per_day: hoursPerDay } })
        });
        showToast("Personalized Application Kit ready for your review");
        renderDashStudio(root);
      } catch (err) {
        showToast(err.message, "error");
        if (btn) btn.disabled = false;
      }
    };

    root.querySelector("#st-generate-btn").onclick = triggerGen;
    const emptyGen = root.querySelector("#st-gen-empty");
    if (emptyGen) emptyGen.onclick = triggerGen;

    const regenSecBtn = root.querySelector("#st-regen-sec-btn");
    if (regenSecBtn && kit) {
      regenSecBtn.onclick = async () => {
        const sec = regenSecBtn.dataset.sec;
        regenSecBtn.disabled = true;
        showToast(`Regenerating ${sec} section…`);
        try {
          await api(`/api/kits/${kit.id}/regenerate-section`, {
            method: "POST",
            body: JSON.stringify({ section: sec, constraints: { hours_per_day: hoursPerDay }, confirmOverwrite: false })
          });
          dirtyBuffers.delete(kit.id);
          showToast(`Updated ${sec} section`);
          renderDashStudio(root);
        } catch (err) {
          if (err.message.includes("manual edits") && window.confirm("This section has saved manual edits. Overwrite just this section and keep a revision snapshot?")) {
            await api(`/api/kits/${kit.id}/regenerate-section`, {
              method: "POST",
              body: JSON.stringify({ section: sec, constraints: { hours_per_day: hoursPerDay }, confirmOverwrite: true })
            });
            dirtyBuffers.delete(kit.id);
            showToast(`Regenerated ${sec} (prior snapshot saved to History)`);
            renderDashStudio(root);
          } else {
            showToast(err.message, "error");
            regenSecBtn.disabled = false;
          }
        }
      };
    }

    const expMdBtn = root.querySelector("#st-export-md");
    if (expMdBtn && kit) {
      expMdBtn.onclick = () => {
        captureCurrentDomToBuffer();
        const md = buildMarkdownExport(kit, selectedOpp);
        const blob = new Blob([md], { type: "text/markdown" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `application-kit-${selectedOpp.id}.md`;
        a.click();
        showToast("Exported Application Kit Markdown");
      };
    }

    const histBtn = root.querySelector("#st-history-btn");
    if (histBtn && kit) {
      histBtn.onclick = () => {
        const revs = kit.revisions || [];
        openModal({
          title: `Draft Version History (${revs.length})`,
          bodyHtml: revs.length ? `
            <div class="stack-sm">
              ${revs.map((r, i) => `
                <div class="card-recessed row-between">
                  <div>
                    <strong>${esc(r.label || r.id)}</strong>
                    <div class="body-sm">${esc(r.source || "snapshot")} · ${esc(r.created_at || "")}</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-xs" data-restore-rev="${i}">Restore</button>
                </div>
              `).join("")}
            </div>
          ` : `<p class="body-sm">No previous revisions saved yet. Re-saving or regenerating sections automatically archives snapshots here.</p>`,
          footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="rh-close">Close</button>`,
          onMount: m => {
            m.querySelector("#rh-close").onclick = closeModal;
            m.querySelectorAll("[data-restore-rev]").forEach(b => {
              b.onclick = async () => {
                await api(`/api/kits/${kit.id}/restore-revision`, {
                  method: "POST",
                  body: JSON.stringify({ index: Number(b.dataset.restoreRev) })
                });
                dirtyBuffers.delete(kit.id);
                showToast("Restored revision snapshot");
                closeModal();
                renderDashStudio(root);
              };
            });
          }
        });
      };
    }

    root.querySelectorAll("[data-copy-el]").forEach(btn => {
      btn.onclick = () => {
        const el = root.querySelector("#" + btn.dataset.copyEl);
        if (!el) return;
        navigator.clipboard?.writeText(el.value || el.textContent).then(() => showToast("Copied to clipboard")).catch(() => showToast("Select and copy text manually"));
      };
    });

    const persistKit = async status => {
      if (!kit) return;
      captureCurrentDomToBuffer();
      const b = dirtyBuffers.get(kit.id) || {};
      const patch = { status, save_revision: true, tool_payloads_patch: {} };

      if (b.sop_draft !== undefined || b.short_draft !== undefined) {
        patch.tool_payloads_patch.sop = {
          ...(b.sop_draft !== undefined ? { full_draft: b.sop_draft } : {}),
          ...(b.short_draft !== undefined ? { short_draft: b.short_draft } : {})
        };
        if (b.sop_draft !== undefined) patch.sop_draft = b.sop_draft;
      }
      if (b.project_pitch !== undefined) patch.project_pitch = b.project_pitch;
      if (b.outreach_draft !== undefined || b.short_email !== undefined) {
        patch.tool_payloads_patch.outreach = {
          ...(b.outreach_draft !== undefined ? { detailed_email: b.outreach_draft } : {}),
          ...(b.short_email !== undefined ? { short_email: b.short_email } : {})
        };
        if (b.outreach_draft !== undefined) patch.outreach_draft = b.outreach_draft;
      }
      if (b.portal_answers !== undefined) patch.portal_answers = b.portal_answers;
      if (b.roadmap !== undefined) patch.roadmap = b.roadmap;
      if (b.checklist !== undefined) patch.checklist = b.checklist;

      try {
        await api(`/api/kits/${kit.id}`, { method: "PATCH", body: JSON.stringify(patch) });
        dirtyBuffers.delete(kit.id);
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
