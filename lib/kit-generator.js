/**
 * Intelligent AI-Powered & Fact-Grounded Application Kit Generator
 * Orchestrates shared personalization context, multi-batch/per-section LLM generation
 * with strict JSON validation + repair retry, deterministic structured fallbacks,
 * unsupported-claim detection, edit preservation, and revision history.
 */

const { generateStructuredJson } = require("./ai-provider");
const { calculateMatchScore } = require("./matcher");
const { buildPersonalizationContext, toPromptBundle } = require("./studio-context");
const { buildDetailedFallbacks, validateToolSection, buildSectionPrompt, wordCount } = require("./studio-tools");

const TEMPLATE_VERSION = "2.0.0";
const ALL_TOOLS = ["brief", "resume", "sop", "pitch", "outreach", "questions", "gaps", "roadmap", "checklist"];

function safeParse(str, fallback) {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
}

function deriveToolStatus({ aiUsed, validation, sectionName, ctx }) {
  const s = ctx.student;
  const o = ctx.opportunity;
  const hasMissingProjectBlocker = (sectionName === "resume" || sectionName === "sop")
    && (s.projects || []).length === 0
    && (!s.experiences || s.experiences.length === 0);

  if (hasMissingProjectBlocker && !aiUsed) return "AWAITING_USER_INFO";
  if (aiUsed && validation.valid) {
    if (sectionName === "brief" && !o.description && (!o.evidence || o.evidence.length === 0)) return "PARTIALLY_GENERATED";
    return hasMissingProjectBlocker ? "PARTIALLY_GENERATED" : "AI_GENERATED";
  }
  if (aiUsed && !validation.valid) return "PARTIALLY_GENERATED";
  return hasMissingProjectBlocker ? "AWAITING_USER_INFO" : "DETERMINISTIC_FALLBACK";
}

function buildBatchPrompt(batchName, ctx) {
  const scope = batchName === "batchA" ? "brief_resume_gaps" : (batchName === "batchB" ? "sop_pitch_questions" : "all");
  const bundle = toPromptBundle(ctx, scope);
  const common = `You are a senior academic research mentor helping an undergraduate applicant apply to "${ctx.opportunity.title}" at "${ctx.opportunity.organization}".
STRICT GROUNDING RULES:
- Use ONLY verified facts in the JSON Context below. NEVER invent projects, metrics, publications, CGPA numbers (if student.cgpa is null, NEVER invent a GPA), or claim the student read unverified papers.
- Cite the actual opportunity, organization, and student's real skills/projects/coursework. Avoid empty clichés.
- Return STRICT valid JSON only (no markdown code fences).
Context: ${JSON.stringify(bundle)}`;

  if (batchName === "batchA") {
    return `${common}
Return JSON with keys "brief", "resume", and "gaps":
{
  "brief": {
    "executive_summary": "3-4 sentence synthesis linking this call and student",
    "what_project_involves": "...",
    "organization_overview": "...",
    "research_themes": ["..."],
    "responsibilities": ["..."],
    "student_strengths": ["..."],
    "student_gaps": ["..."],
    "risks_and_unknowns": ["..."],
    "recommended_strategy": "...",
    "preparation_priorities": ["..."]
  },
  "resume": {
    "diagnosis": { "overall_relevance": "...", "relevant_strengths": [], "missing_evidence": [], "weak_or_irrelevant": [], "formatting_issues": [], "missing_keywords": [] },
    "section_review": { "education": "...", "skills": "...", "projects": "...", "experience": "...", "research": "...", "publications": "...", "certifications": "..." },
    "bullet_edits": [{ "section": "Projects|Experience", "item_title": "...", "original_bullet": "...", "suggested_bullet": "...", "reason_for_change": "...", "requirement_addressed": "...", "evidence_needed": "..." }],
    "missing_evidence_plan": [{ "what_is_absent": "...", "why_it_matters": "...", "how_to_demonstrate": "..." }],
    "recommended_structure": ["..."],
    "ats_keywords": { "matched": [], "add_naturally": [] },
    "action_checklist": ["..."]
  },
  "gaps": {
    "skills": [
      { "skill": "...", "category": "ALREADY_DEMONSTRATED|NEEDS_REVISION|NEEDS_PRACTICAL_EXPERIENCE|MAJOR_MISSING_REQUIREMENT|OPTIONAL_ADVANTAGE", "required_proficiency": "...", "current_proficiency": "...", "evidence_supporting": "...", "gap_severity": "LOW|MEDIUM|HIGH", "why_it_matters": "...", "priority": 1, "learning_sequence": [], "official_resources": [], "practical_exercises": [], "mini_project": "...", "completion_criteria": "...", "estimated_time": "..." }
    ]
  }
}`;
  }

  if (batchName === "batchB") {
    return `${common}
Return JSON with keys "sop", "pitch", and "questions":
{
  "sop": {
    "full_draft": "coherent multi-paragraph academic Statement of Purpose grounded in real projects & coursework, with [USER ACTION] only where genuine reading/preference is needed",
    "short_draft": "concise ~150-180 word version",
    "missing_info_checklist": ["..."],
    "personalization_choices": ["..."]
  },
  "pitch": {
    "proposed_title": "...", "background_context": "...", "problem_statement": "...", "research_gap": "...",
    "objectives": [], "research_questions": [], "literature_and_references": [],
    "methodology": "...", "tools_and_technologies": [], "expected_deliverables": [],
    "evaluation_criteria": [], "timeline": [], "feasibility_assessment": "...",
    "risks_and_limitations": [], "potential_contribution": "...", "editable_summary": "concise editable proposal summary"
  },
  "questions": {
    "questions": [
      { "question": "Why do you want to join this programme and organization?", "what_it_assesses": "...", "relevant_evidence": [], "missing_info": "...", "word_limit": 180, "draft": "...", "why_it_works": "..." },
      { "question": "Describe your most relevant technical project or challenging engineering problem.", "what_it_assesses": "...", "relevant_evidence": [], "missing_info": "...", "word_limit": 200, "draft": "...", "why_it_works": "..." },
      { "question": "What technical skills and experience do you bring, and what do you hope to learn?", "what_it_assesses": "...", "relevant_evidence": [], "missing_info": "...", "word_limit": 160, "draft": "...", "why_it_works": "..." },
      { "question": "What research questions or technical domains interest you most?", "what_it_assesses": "...", "relevant_evidence": [], "missing_info": "...", "word_limit": 150, "draft": "...", "why_it_works": "..." }
    ]
  }
}`;
  }

  return `${common}
Build deadline-aware daily roadmap (days_remaining=${ctx.constraints.days_remaining}, hours_per_day=${ctx.constraints.hours_per_day}, deadline="${ctx.constraints.deadline}") — never schedule dates past deadline; compressed emergency plan if <7 days.
Return JSON with keys "outreach", "roadmap", and "checklist":
{
  "outreach": {
    "vacancy_note": "${ctx.organization_context.has_confirmed_faculty_vacancy ? "Confirmed open faculty signal present" : "RESEARCH_LEAD / inquiry only — phrase politely as exploratory inquiry without assuming an open seat"}",
    "subject_alternatives": ["3 distinct specific subject lines"],
    "short_email": "concise ~110-word manual draft email",
    "detailed_email": "personalized ~170-word inquiry draft email",
    "follow_up_emails": [{ "timing": "Day 7-10", "subject": "...", "body": "..." }],
    "personalization_evidence": ["..."]
  },
  "roadmap": {
    "days": [
      { "day": "Day 1", "date": "YYYY-MM-DD", "priority": "HIGH|MEDIUM", "estimated_hours": "${ctx.constraints.hours_per_day}h", "title": "...", "tasks": [], "learning_resources": [], "expected_deliverable": "...", "completion_criteria": "...", "dependencies": [] }
    ]
  },
  "checklist": {
    "items": [
      { "id": "chk-cv", "item": "...", "classification": "REQUIRED|OPTIONAL|CONDITIONAL|UNKNOWN", "why_needed": "...", "who_provides": "...", "how_to_prepare": "...", "expected_format": "...", "template_available": true, "template_hint": "...", "student_supplied": false, "remaining_actions": "..." }
    ]
  }
}`;
}

function mergeAiSection(sectionName, aiSubData, fallbackPayloads, ctx) {
  const fb = fallbackPayloads[sectionName];
  if (!aiSubData || typeof aiSubData !== "object") return fb;

  if (sectionName === "brief") {
    return {
      ...fb,
      ...aiSubData,
      citations: fb.citations,
      eligibility_breakdown: fb.eligibility_breakdown,
      funding_breakdown: fb.funding_breakdown,
      evidence_distinction: fb.evidence_distinction
    };
  }
  if (sectionName === "resume") {
    const bulletEdits = Array.isArray(aiSubData.bullet_edits) && aiSubData.bullet_edits.length > 0 ? aiSubData.bullet_edits : fb.bullet_edits;
    return {
      ...fb,
      ...aiSubData,
      diagnosis: { ...fb.diagnosis, ...(aiSubData.diagnosis || {}) },
      section_review: { ...fb.section_review, ...(aiSubData.section_review || {}) },
      bullet_edits: bulletEdits,
      summary_bullets: bulletEdits.slice(0, 4).map(b => `${b.item_title || b.section}: ${b.reason_for_change || b.suggested_bullet}`)
    };
  }
  if (sectionName === "sop") {
    const fullDraft = typeof aiSubData.full_draft === "string" && aiSubData.full_draft.length > 80
      ? `[DRAFT — REQUIRES USER REVIEW]\n\n` + aiSubData.full_draft.replace(/^\[DRAFT[^\]]*\]\s*/i, "")
      : fb.full_draft;
    const shortDraft = typeof aiSubData.short_draft === "string" && aiSubData.short_draft.length > 40
      ? aiSubData.short_draft
      : fb.short_draft;
    return {
      ...fb,
      ...aiSubData,
      full_draft: fullDraft,
      short_draft: shortDraft,
      tone_variants: { academic_formal: fullDraft, concise_direct: shortDraft, ...(aiSubData.tone_variants || {}) },
      word_count: wordCount(fullDraft)
    };
  }
  if (sectionName === "pitch") {
    const merged = { ...fb, ...aiSubData };
    if (!aiSubData.editable_summary && aiSubData.proposed_title) {
      merged.editable_summary = `[DRAFT — REQUIRES USER REVIEW]\nProposed Title: ${merged.proposed_title}\n\nProblem: ${merged.problem_statement}\n\nMethodology: ${merged.methodology}`;
    }
    return merged;
  }
  if (sectionName === "outreach") {
    return {
      ...fb,
      ...aiSubData,
      target_researchers: fb.target_researchers,
      noc_email: fb.noc_email,
      lor_email: fb.lor_email,
      follow_up_emails: Array.isArray(aiSubData.follow_up_emails) && aiSubData.follow_up_emails.length > 0 ? aiSubData.follow_up_emails : fb.follow_up_emails
    };
  }
  if (sectionName === "questions") {
    const arr = Array.isArray(aiSubData) ? aiSubData : aiSubData.questions;
    if (!Array.isArray(arr) || arr.length === 0) return fb;
    return arr.map((q, idx) => ({
      ...(fb[idx] || {}),
      ...q,
      word_limit: Number(q.word_limit) || fb[idx]?.word_limit || 180
    }));
  }
  if (sectionName === "gaps") {
    const arr = Array.isArray(aiSubData) ? aiSubData : aiSubData.skills;
    if (!Array.isArray(arr) || arr.length === 0) return fb;
    return arr.map(g => ({
      ...g,
      action: g.action || (Array.isArray(g.learning_sequence) ? g.learning_sequence.join("; ") : g.mini_project || "Review official docs.")
    }));
  }
  if (sectionName === "roadmap") {
    const arr = Array.isArray(aiSubData) ? aiSubData : aiSubData.days;
    if (!Array.isArray(arr) || arr.length === 0) return fb;
    const deadline = ctx.constraints.deadline;
    const filtered = deadline && ctx.constraints.days_remaining > 0
      ? arr.filter(d => !d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date <= deadline)
      : arr;
    return (filtered.length > 0 ? filtered : fb).map((d, i) => ({
      ...(fb[i] || {}),
      ...d,
      done: Boolean(d.done),
      detail: d.detail || (Array.isArray(d.tasks) ? `${d.tasks.join(". ")}. Deliverable: ${d.expected_deliverable || ""}` : ""),
      step: i + 1,
      phase: d.title || `Day ${i + 1}`,
      task: Array.isArray(d.tasks) ? d.tasks.join("; ") : (d.detail || ""),
      status: d.done ? "done" : "pending"
    }));
  }
  if (sectionName === "checklist") {
    const arr = Array.isArray(aiSubData) ? aiSubData : aiSubData.items;
    if (!Array.isArray(arr) || arr.length === 0) return fb;
    return arr.map((item, i) => ({
      id: item.id || `chk-${i + 1}`,
      classification: ["REQUIRED", "OPTIONAL", "CONDITIONAL", "UNKNOWN"].includes(String(item.classification || "").toUpperCase())
        ? String(item.classification).toUpperCase()
        : "CONDITIONAL",
      done: Boolean(item.done),
      ...item
    }));
  }
  return fb;
}

function syncLegacyColumnsFromPayloads(toolPayloads, ctx, baseFallback) {
  const b = toolPayloads.brief || baseFallback.brief;
  const r = toolPayloads.resume || {};
  const s = toolPayloads.sop || {};
  const p = toolPayloads.pitch || {};
  const o = toolPayloads.outreach || {};
  const q = Array.isArray(toolPayloads.questions) ? toolPayloads.questions : baseFallback.portalAnswers;
  const g = Array.isArray(toolPayloads.gaps) ? toolPayloads.gaps : baseFallback.skillGapPlan;
  const rm = Array.isArray(toolPayloads.roadmap) ? toolPayloads.roadmap : baseFallback.roadmap;
  const chk = Array.isArray(toolPayloads.checklist) ? toolPayloads.checklist : baseFallback.checklist;

  const bulletEdits = Array.isArray(r.bullet_edits) ? r.bullet_edits : [];
  const resumeDiffs = bulletEdits.length
    ? bulletEdits.map(ed => ({
        section: ed.section || "Projects",
        item_title: ed.item_title || "Entry",
        before: ed.original_bullet || ed.before || "",
        after: ed.suggested_bullet || ed.after || "",
        keywords_targeted: ed.requirement_addressed || ed.keywords_targeted || "",
        note: ed.reason_for_change ? `${ed.reason_for_change}${ed.evidence_needed ? ` (${ed.evidence_needed})` : ""}` : (ed.note || "")
      }))
    : baseFallback.resumeDiffs;

  const resumeSuggestions = Array.isArray(r.action_checklist) && r.action_checklist.length
    ? r.action_checklist
    : (Array.isArray(r.summary_bullets) && r.summary_bullets.length ? r.summary_bullets : baseFallback.resumeSuggestions);

  return {
    brief: b,
    resumeSuggestions,
    resumeDiffs,
    sopDraft: s.full_draft || baseFallback.sopDraft,
    projectPitch: p.editable_summary || baseFallback.projectPitch,
    portalAnswers: q.map(x => ({
      question: x.question,
      draft: x.draft,
      word_limit: x.word_limit,
      what_it_assesses: x.what_it_assesses
    })),
    outreachDraft: o.detailed_email || o.short_email || baseFallback.outreachDraft,
    followUpDrafts: Array.isArray(o.follow_up_emails) ? o.follow_up_emails : baseFallback.followUpDrafts,
    nocLorDrafts: {
      noc_email: o.noc_email || baseFallback.nocLorDrafts.noc_email,
      lor_email: o.lor_email || baseFallback.nocLorDrafts.lor_email
    },
    interviewPrep: baseFallback.interviewPrep,
    roadmap: rm,
    checklist: chk.map(c => ({
      id: c.id,
      item: c.item,
      classification: c.classification || "CONDITIONAL",
      done: Boolean(c.done)
    })),
    skillGapPlan: g.map(x => ({
      skill: x.skill,
      category: x.category || "NEEDS_PRACTICAL_EXPERIENCE",
      action: x.action || x.mini_project || (Array.isArray(x.learning_sequence) ? x.learning_sequence.join("; ") : ""),
      estimated_time: x.estimated_time || ""
    }))
  };
}

function buildDeterministicKit({ profile, projects = [], experiences = [], publications = [], opp, evidence = [], match }) {
  const ctx = {
    student: { ...profile, projects, experiences, publications, portfolio_links: profile.portfolio_links || {}, education: profile.education || [] },
    opportunity: { ...opp, evidence, funding_components: opp.funding_components || [] },
    organization_context: { overview: null, researchers: [], has_confirmed_faculty_vacancy: false },
    match: match || calculateMatchScore({ ...profile, projects }, opp),
    constraints: { today: new Date().toISOString().split("T")[0], deadline: opp.deadline || "", days_remaining: 10, hours_per_day: 2, roadmap_mode: "standard" },
    quality_checks: { profile_evidence_coverage: { missing: [] }, missing_information: [] },
    versions: { profile_version: "v", opportunity_version: "v" }
  };
  return buildDetailedFallbacks(ctx);
}

async function runBatchWithRetry(prompt, options, db, ctx, validateBatchFn) {
  const aiRunner = options.aiRunner || generateStructuredJson;
  let retries = 0;
  let lastResp = await aiRunner({
    prompt,
    db,
    actorKey: options.actorKey || "kit-generator",
    userApiKey: options.userApiKey || "",
    timeoutMs: options.timeoutMs || 22000
  });

  if (!lastResp || !lastResp.ok || !lastResp.data) {
    return { ok: false, data: null, provider: "", model: "", retries, errors: lastResp?.errors || [lastResp?.reason || "AI unavailable"] };
  }

  const check = validateBatchFn(lastResp.data);
  if (!check.ok && retries < 1) {
    retries++;
    const repairPrompt = `${prompt}\n\nPREVIOUS JSON WAS INCOMPLETE (${check.issues.join("; ")}). Fix ONLY the missing/invalid fields and return valid strict JSON.`;
    const retryResp = await aiRunner({
      prompt: repairPrompt,
      db,
      actorKey: options.actorKey || "kit-generator",
      userApiKey: options.userApiKey || "",
      timeoutMs: options.timeoutMs || 22000
    });
    if (retryResp && retryResp.ok && retryResp.data) {
      lastResp = retryResp;
    }
  }

  return {
    ok: true,
    data: lastResp.data,
    provider: lastResp.provider || "ai",
    model: lastResp.model || "unknown",
    retries,
    errors: []
  };
}

async function generateApplicationKit(db, opportunityId, options = {}) {
  const ctx = buildPersonalizationContext(db, opportunityId, { constraints: options.constraints });
  const fallback = buildDetailedFallbacks(ctx);
  const toolPayloads = { ...fallback.tool_payloads };
  const generationMeta = {};
  const nowIso = new Date().toISOString();

  let aiProvidersUsed = [];

  if (!options.skipAi) {
    const batchDefs = [
      {
        name: "batchA",
        tools: ["brief", "resume", "gaps"],
        validate: d => {
          const issues = [];
          if (!d || typeof d !== "object") return { ok: false, issues: ["Not object"] };
          if (!d.brief?.executive_summary) issues.push("brief.executive_summary missing");
          if (!d.resume?.diagnosis) issues.push("resume.diagnosis missing");
          if (!Array.isArray(d.gaps?.skills || d.gaps)) issues.push("gaps missing");
          return { ok: issues.length === 0, issues };
        }
      },
      {
        name: "batchB",
        tools: ["sop", "pitch", "questions"],
        validate: d => {
          const issues = [];
          if (!d || typeof d !== "object") return { ok: false, issues: ["Not object"] };
          if (!d.sop?.full_draft) issues.push("sop.full_draft missing");
          if (!d.pitch?.methodology) issues.push("pitch.methodology missing");
          if (!Array.isArray(d.questions?.questions || d.questions)) issues.push("questions missing");
          return { ok: issues.length === 0, issues };
        }
      },
      {
        name: "batchC",
        tools: ["outreach", "roadmap", "checklist"],
        validate: d => {
          const issues = [];
          if (!d || typeof d !== "object") return { ok: false, issues: ["Not object"] };
          if (!d.outreach?.detailed_email) issues.push("outreach.detailed_email missing");
          if (!Array.isArray(d.roadmap?.days || d.roadmap)) issues.push("roadmap missing");
          if (!Array.isArray(d.checklist?.items || d.checklist)) issues.push("checklist missing");
          return { ok: issues.length === 0, issues };
        }
      }
    ];

    const batchResults = await Promise.all(
      batchDefs.map(def => runBatchWithRetry(buildBatchPrompt(def.name, ctx), options, db, ctx, def.validate))
    );

    batchDefs.forEach((def, idx) => {
      const res = batchResults[idx];
      if (res.ok && res.data) {
        aiProvidersUsed.push(`${res.provider}/${res.model}`);
        for (const toolName of def.tools) {
          const subRaw = res.data[toolName];
          const merged = mergeAiSection(toolName, subRaw, fallback.tool_payloads, ctx);
          const val = validateToolSection(toolName, merged, ctx);
          toolPayloads[toolName] = merged;
          generationMeta[toolName] = {
            status: deriveToolStatus({ aiUsed: Boolean(subRaw), validation: val, sectionName: toolName, ctx }),
            provider: subRaw ? `${res.provider}/${res.model}` : "deterministic-fallback",
            generated_at: nowIso,
            retries: res.retries,
            warnings: val.issues,
            unsupported_flags: val.unsupported_flags
          };
        }
      } else {
        for (const toolName of def.tools) {
          const val = validateToolSection(toolName, toolPayloads[toolName], ctx);
          generationMeta[toolName] = {
            status: deriveToolStatus({ aiUsed: false, validation: val, sectionName: toolName, ctx }),
            provider: "deterministic-fallback",
            generated_at: nowIso,
            retries: res.retries,
            warnings: res.errors || [],
            unsupported_flags: val.unsupported_flags
          };
        }
      }
    });
  } else {
    for (const toolName of ALL_TOOLS) {
      const val = validateToolSection(toolName, toolPayloads[toolName], ctx);
      generationMeta[toolName] = {
        status: deriveToolStatus({ aiUsed: false, validation: val, sectionName: toolName, ctx }),
        provider: "deterministic-fallback",
        generated_at: nowIso,
        retries: 0,
        warnings: [],
        unsupported_flags: val.unsupported_flags
      };
    }
  }

  // Overall kit generation status & provider label
  const statuses = ALL_TOOLS.map(t => generationMeta[t]?.status || "DETERMINISTIC_FALLBACK");
  const aiCount = statuses.filter(s => s === "AI_GENERATED").length;
  const overallStatus = aiCount === ALL_TOOLS.length
    ? "AI_GENERATED"
    : (aiCount > 0 ? "PARTIALLY_GENERATED" : (statuses.includes("AWAITING_USER_INFO") ? "AWAITING_USER_INFO" : "DETERMINISTIC_FALLBACK"));
  const providerModel = aiProvidersUsed.length ? [...new Set(aiProvidersUsed)].join(", ") : "deterministic-template";

  // Seed initial revision history (preserve prior version snapshot if previous kit exists)
  const prevKitRow = db.prepare("SELECT id, provider_model, status, created_at, tool_payloads_json, edited_sections_json FROM application_kits WHERE opportunity_id = ? ORDER BY id DESC LIMIT 1").get(ctx.opportunity.id);
  let initialRevisions = [];
  if (prevKitRow) {
    const prevPayloads = safeParse(prevKitRow.tool_payloads_json, null);
    initialRevisions.push({
      id: `rev-prev-${prevKitRow.id}`,
      label: `Previous Kit #${prevKitRow.id} (${prevKitRow.provider_model})`,
      source: "kit-replaced",
      created_at: prevKitRow.created_at || nowIso,
      snapshot: prevPayloads || null
    });
  }

  const synced = syncLegacyColumnsFromPayloads(toolPayloads, ctx, fallback);

  const insertRes = db.prepare(`
    INSERT INTO application_kits (
      opportunity_id, profile_id, profile_version, opportunity_version,
      provider_model, template_version, status, generation_status,
      brief_json, resume_suggestions_json, sop_draft, project_pitch,
      portal_answers_json, outreach_draft, checklist_json, skill_gap_plan_json,
      resume_diffs_json, follow_up_drafts_json, noc_lor_drafts_json, interview_prep_json, roadmap_json,
      context_json, generation_meta_json, tool_payloads_json, revisions_json, edited_sections_json
    ) VALUES (
      @opportunity_id, 1, @profile_version, @opportunity_version,
      @provider_model, @template_version, 'DRAFT', @generation_status,
      @brief_json, @resume_suggestions_json, @sop_draft, @project_pitch,
      @portal_answers_json, @outreach_draft, @checklist_json, @skill_gap_plan_json,
      @resume_diffs_json, @follow_up_drafts_json, @noc_lor_drafts_json, @interview_prep_json, @roadmap_json,
      @context_json, @generation_meta_json, @tool_payloads_json, @revisions_json, @edited_sections_json
    )
  `).run({
    opportunity_id: ctx.opportunity.id,
    profile_version: ctx.versions.profile_version,
    opportunity_version: ctx.versions.opportunity_version,
    provider_model: providerModel,
    template_version: TEMPLATE_VERSION,
    generation_status: overallStatus,
    brief_json: JSON.stringify(synced.brief),
    resume_suggestions_json: JSON.stringify(synced.resumeSuggestions),
    sop_draft: synced.sopDraft,
    project_pitch: synced.projectPitch,
    portal_answers_json: JSON.stringify(synced.portalAnswers),
    outreach_draft: synced.outreachDraft,
    checklist_json: JSON.stringify(synced.checklist),
    skill_gap_plan_json: JSON.stringify(synced.skillGapPlan),
    resume_diffs_json: JSON.stringify(synced.resumeDiffs),
    follow_up_drafts_json: JSON.stringify(synced.followUpDrafts),
    noc_lor_drafts_json: JSON.stringify(synced.nocLorDrafts),
    interview_prep_json: JSON.stringify(synced.interviewPrep),
    roadmap_json: JSON.stringify(synced.roadmap),
    context_json: JSON.stringify({
      constraints: ctx.constraints,
      quality_checks: ctx.quality_checks,
      researchers_count: ctx.organization_context.researchers.length,
      has_confirmed_faculty_vacancy: ctx.organization_context.has_confirmed_faculty_vacancy
    }),
    generation_meta_json: JSON.stringify(generationMeta),
    tool_payloads_json: JSON.stringify(toolPayloads),
    revisions_json: JSON.stringify(initialRevisions.slice(0, 12)),
    edited_sections_json: JSON.stringify([])
  });

  const saved = db.prepare("SELECT * FROM application_kits WHERE id = ?").get(insertRes.lastInsertRowid);
  return formatKitRow(saved);
}

async function regenerateKitSection(db, kitId, sectionName, options = {}) {
  if (!ALL_TOOLS.includes(sectionName)) {
    throw new Error(`Unsupported studio section: ${sectionName}`);
  }
  const existing = db.prepare("SELECT * FROM application_kits WHERE id = ?").get(Number(kitId));
  if (!existing) throw new Error("Kit not found");

  const editedSections = safeParse(existing.edited_sections_json, []);
  if (editedSections.includes(sectionName) && !options.confirmOverwrite) {
    const err = new Error(`Section "${sectionName}" contains manual edits. Confirm overwrite before regenerating.`);
    err.code = "EDIT_CONFLICT";
    throw err;
  }

  const ctx = buildPersonalizationContext(db, existing.opportunity_id, { constraints: options.constraints });
  const fallback = buildDetailedFallbacks(ctx);
  const currentPayloads = safeParse(existing.tool_payloads_json, {});
  const generationMeta = safeParse(existing.generation_meta_json, {});
  const revisions = safeParse(existing.revisions_json, []);

  // Preserve snapshot before replacing this section
  if (currentPayloads[sectionName] !== undefined) {
    revisions.unshift({
      id: `rev-${Date.now()}`,
      label: `Before ${sectionName} regen`,
      section: sectionName,
      source: "section-regen",
      created_at: new Date().toISOString(),
      snapshot: { [sectionName]: currentPayloads[sectionName] }
    });
  }

  const nowIso = new Date().toISOString();
  let newSectionData = fallback.tool_payloads[sectionName];
  let aiUsed = false;
  let providerLabel = "deterministic-fallback";
  let retries = 0;
  let errors = [];

  if (!options.skipAi) {
    const prompt = buildSectionPrompt(sectionName, ctx);
    const res = await runBatchWithRetry(prompt, options, db, ctx, d => {
      const mergedCandidate = mergeAiSection(sectionName, d, fallback.tool_payloads, ctx);
      const val = validateToolSection(sectionName, mergedCandidate, ctx);
      return { ok: val.valid, issues: val.issues };
    });
    retries = res.retries;
    errors = res.errors || [];
    if (res.ok && res.data) {
      aiUsed = true;
      providerLabel = `${res.provider}/${res.model}`;
      newSectionData = mergeAiSection(sectionName, res.data, fallback.tool_payloads, ctx);
    }
  }

  // Preserve completed checkboxes when regenerating roadmap or checklist
  if (sectionName === "roadmap" && Array.isArray(currentPayloads.roadmap)) {
    const doneByTitle = new Map(currentPayloads.roadmap.map(d => [String(d.title || "").toLowerCase(), Boolean(d.done)]));
    newSectionData = newSectionData.map(d => ({ ...d, done: doneByTitle.get(String(d.title || "").toLowerCase()) || false }));
  }
  if (sectionName === "checklist" && Array.isArray(currentPayloads.checklist)) {
    const doneById = new Map(currentPayloads.checklist.map(c => [c.id, Boolean(c.done)]));
    newSectionData = newSectionData.map(c => ({ ...c, done: doneById.get(c.id) || false }));
  }

  const validation = validateToolSection(sectionName, newSectionData, ctx);
  currentPayloads[sectionName] = newSectionData;
  generationMeta[sectionName] = {
    status: deriveToolStatus({ aiUsed, validation, sectionName, ctx }),
    provider: providerLabel,
    generated_at: nowIso,
    retries,
    warnings: aiUsed ? validation.issues : errors,
    unsupported_flags: validation.unsupported_flags
  };

  const nextEdited = editedSections.filter(s => s !== sectionName);
  const synced = syncLegacyColumnsFromPayloads(currentPayloads, ctx, fallback);

  db.prepare(`
    UPDATE application_kits SET
      provider_model = @provider_model,
      brief_json = @brief_json,
      resume_suggestions_json = @resume_suggestions_json,
      sop_draft = @sop_draft,
      project_pitch = @project_pitch,
      portal_answers_json = @portal_answers_json,
      outreach_draft = @outreach_draft,
      checklist_json = @checklist_json,
      skill_gap_plan_json = @skill_gap_plan_json,
      resume_diffs_json = @resume_diffs_json,
      follow_up_drafts_json = @follow_up_drafts_json,
      noc_lor_drafts_json = @noc_lor_drafts_json,
      roadmap_json = @roadmap_json,
      context_json = @context_json,
      generation_meta_json = @generation_meta_json,
      tool_payloads_json = @tool_payloads_json,
      revisions_json = @revisions_json,
      edited_sections_json = @edited_sections_json,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `).run({
    id: existing.id,
    provider_model: aiUsed ? providerLabel : existing.provider_model,
    brief_json: sectionName === "brief" ? JSON.stringify(synced.brief) : existing.brief_json,
    resume_suggestions_json: sectionName === "resume" ? JSON.stringify(synced.resumeSuggestions) : existing.resume_suggestions_json,
    sop_draft: sectionName === "sop" ? synced.sopDraft : existing.sop_draft,
    project_pitch: sectionName === "pitch" ? synced.projectPitch : existing.project_pitch,
    portal_answers_json: sectionName === "questions" ? JSON.stringify(synced.portalAnswers) : existing.portal_answers_json,
    outreach_draft: sectionName === "outreach" ? synced.outreachDraft : existing.outreach_draft,
    checklist_json: sectionName === "checklist" ? JSON.stringify(synced.checklist) : existing.checklist_json,
    skill_gap_plan_json: sectionName === "gaps" ? JSON.stringify(synced.skillGapPlan) : existing.skill_gap_plan_json,
    resume_diffs_json: sectionName === "resume" ? JSON.stringify(synced.resumeDiffs) : existing.resume_diffs_json,
    follow_up_drafts_json: sectionName === "outreach" ? JSON.stringify(synced.followUpDrafts) : existing.follow_up_drafts_json,
    noc_lor_drafts_json: sectionName === "outreach" ? JSON.stringify(synced.nocLorDrafts) : existing.noc_lor_drafts_json,
    roadmap_json: sectionName === "roadmap" ? JSON.stringify(synced.roadmap) : existing.roadmap_json,
    context_json: JSON.stringify({
      constraints: ctx.constraints,
      quality_checks: ctx.quality_checks,
      researchers_count: ctx.organization_context.researchers.length,
      has_confirmed_faculty_vacancy: ctx.organization_context.has_confirmed_faculty_vacancy
    }),
    generation_meta_json: JSON.stringify(generationMeta),
    tool_payloads_json: JSON.stringify(currentPayloads),
    revisions_json: JSON.stringify(revisions.slice(0, 15)),
    edited_sections_json: JSON.stringify(nextEdited)
  });

  return formatKitRow(db.prepare("SELECT * FROM application_kits WHERE id = ?").get(existing.id));
}

function formatKitRow(row) {
  if (!row) return null;
  const toolPayloads = safeParse(row.tool_payloads_json, {});
  const brief = safeParse(row.brief_json, {});
  const resumeSuggestions = safeParse(row.resume_suggestions_json, []);
  const resumeDiffs = safeParse(row.resume_diffs_json, []);
  const portalAnswers = safeParse(row.portal_answers_json, []);
  const checklist = safeParse(row.checklist_json, []);
  const skillGapPlan = safeParse(row.skill_gap_plan_json, []);
  const followUpDrafts = safeParse(row.follow_up_drafts_json, []);
  const nocLorDrafts = safeParse(row.noc_lor_drafts_json, {});
  const interviewPrep = safeParse(row.interview_prep_json, {});
  const roadmap = safeParse(row.roadmap_json, []);

  // Backfill structured tool_payloads for legacy rows cleanly
  const hydratedPayloads = {
    brief: toolPayloads.brief || brief,
    resume: toolPayloads.resume || { diagnosis: {}, section_review: {}, bullet_edits: resumeDiffs, summary_bullets: resumeSuggestions },
    sop: toolPayloads.sop || { full_draft: row.sop_draft || "", short_draft: "", word_count: wordCount(row.sop_draft || ""), missing_info_checklist: [], personalization_choices: [] },
    pitch: toolPayloads.pitch || { editable_summary: row.project_pitch || "" },
    outreach: toolPayloads.outreach || { detailed_email: row.outreach_draft || "", short_email: "", follow_up_emails: followUpDrafts, ...nocLorDrafts },
    questions: Array.isArray(toolPayloads.questions) ? toolPayloads.questions : portalAnswers,
    gaps: Array.isArray(toolPayloads.gaps) ? toolPayloads.gaps : skillGapPlan,
    roadmap: Array.isArray(toolPayloads.roadmap) && toolPayloads.roadmap.length ? toolPayloads.roadmap : roadmap,
    checklist: Array.isArray(toolPayloads.checklist) && toolPayloads.checklist.length ? toolPayloads.checklist : checklist
  };

  return {
    ...row,
    brief,
    resume_suggestions: resumeSuggestions,
    portal_answers: portalAnswers,
    checklist,
    skill_gap_plan: skillGapPlan,
    resume_diffs: resumeDiffs,
    follow_up_drafts: followUpDrafts,
    noc_lor_drafts: nocLorDrafts,
    interview_prep: interviewPrep,
    roadmap,
    context: safeParse(row.context_json, {}),
    generation_meta: safeParse(row.generation_meta_json, {}),
    tool_payloads: hydratedPayloads,
    revisions: safeParse(row.revisions_json, []),
    edited_sections: safeParse(row.edited_sections_json, [])
  };
}

module.exports = {
  generateApplicationKit,
  regenerateKitSection,
  buildDeterministicKit,
  formatKitRow,
  syncLegacyColumnsFromPayloads,
  TEMPLATE_VERSION,
  ALL_TOOLS
};
