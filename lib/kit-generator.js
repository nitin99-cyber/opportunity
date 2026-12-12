/**
 * Phase 3 — Application Preparation Kit Generator
 * Generates versioned, editable, fact-grounded application kits ONLY on explicit user request.
 * Never fabricates candidate experience, papers read, or achievements, and never sends/submits anything.
 */

const crypto = require("crypto");
const { generateStructuredJson } = require("./ai-provider");
const { calculateMatchScore } = require("./matcher");

const TEMPLATE_VERSION = "1.0.0";

function buildDeterministicKit({ profile, projects, experiences, publications, opp, evidence, match }) {
  const fullName = profile.name || "Candidate";
  const degreeInfo = [profile.degree, profile.branch, profile.institution].filter(Boolean).join(", ");
  const topProjects = (projects || []).slice(0, 3);
  const projectSummary = topProjects.length > 0
    ? topProjects.map(p => `${p.title}${p.tech_stack ? ` (${p.tech_stack})` : ""}`).join("; ")
    : "[Add your verified project from My Profile before finalizing]";

  const matchedStr = (match.matched_skills || []).join(", ") || profile.skills || "Core computing skills";
  const missingList = match.missing_skills || [];

  const brief = {
    title: opp.title,
    organization: opp.organization,
    official_url: opp.official_url || opp.application_url || "",
    deadline: opp.deadline || "Rolling / Unstated",
    season: opp.season || "Summer 2027",
    work_mode: opp.work_mode || "ON_SITE",
    funding_label: match.funding_label || opp.funding_classification || "UNKNOWN",
    eligibility_status: match.eligibility?.status || "INSUFFICIENT_INFORMATION",
    verification_status: opp.verification_status || "UNVERIFIED",
    citations: (evidence || []).map(e => ({ field: e.field_name, quote: e.snippet, url: e.source_url }))
  };

  const resumeSuggestions = [
    matchedStr
      ? `Prioritize your verified skills matching this call: ${matchedStr}.`
      : "Highlight core programming and coursework relevant to this programme.",
    topProjects.length > 0
      ? `Feature project(s) from your profile: ${topProjects.map(p => `"${p.title}"`).join(", ")}.`
      : "Add 1–2 concrete academic/engineering projects in My Profile to anchor your CV.",
    profile.coursework
      ? `Include relevant coursework: ${profile.coursework}.`
      : "List relevant undergraduate coursework (OS, Networks, ML, Security) if stated by your transcript."
  ];
  if (missingList.length > 0) {
    resumeSuggestions.push(`Address or clarify transferable fundamentals for missing topics: ${missingList.join(", ")}.`);
  }

  const sopDraft = [
    `[DRAFT — REQUIRES USER REVIEW & PERSONALIZATION]`,
    ``,
    `Subject: Application for ${opp.title} (${opp.organization})`,
    ``,
    `I am ${fullName}, currently in Year ${profile.current_year || "N/A"} pursuing ${degreeInfo || "undergraduate engineering studies"}${profile.cgpa ? ` (CGPA: ${profile.cgpa}/10)` : ""}.`,
    ``,
    `My primary academic interests lie in ${profile.research_interests || profile.technical_interests || "computer science and engineering research"}, supported by hands-on skills in ${matchedStr}.`,
    topProjects.length > 0
      ? `In particular, my verified work on ${projectSummary} gave me practical experience directly relevant to this programme's scope.`
      : `[Describe your verified project experience here — no unverified projects are fabricated by Opportunity Radar.]`,
    experiences.length > 0
      ? `Previously, as ${experiences[0].role || "a contributor"} at ${experiences[0].organization}, I gained collaborative engineering and research exposure.`
      : "",
    ``,
    `[USER ACTION REQUIRED: Add 2–3 sentences citing a specific faculty group, lab theme, or recently read publication at ${opp.organization} that you have personally reviewed.]`,
    ``,
    `Availability: ${profile.availability || opp.season || "Upcoming summer/winter term"}.`
  ].filter(Boolean).join("\n");

  const projectPitch = [
    `[DRAFT — REQUIRES USER REVIEW]`,
    `Proposed Focus Area: ${opp.department || opp.category || "Research Track"} at ${opp.organization}`,
    `Candidate Foundation: ${topProjects.length > 0 ? projectSummary : "Undergraduate coursework & laboratory fundamentals"}`,
    `Transferable Toolkit: ${matchedStr}`,
    `Proposed Contribution: Apply reproducible experimental evaluation and software engineering rigor while learning lab methodologies under faculty supervision. [Customize scope after reading the target lab's official project list.]`
  ].join("\n");

  const portalAnswers = [
    {
      question: "Why do you want to join this programme?",
      draft: `[DRAFT] As a ${profile.degree || "B.Tech"} student in ${profile.branch || "CSE"} focusing on ${profile.research_interests || "research"}, ${opp.organization}'s programme aligns directly with my skills (${matchedStr}) and availability (${profile.availability || "Summer 2027"}). [Verify lab alignment manually.]`
    },
    {
      question: "Relevant Technical Skills & Projects",
      draft: `[DRAFT] Skills: ${matchedStr}. Verified Projects: ${projectSummary}.${publications.length ? ` Publications: ${publications.map(p => p.title).join("; ")}.` : ""}`
    }
  ];

  const outreachDraft = [
    `[DRAFT — DO NOT SEND AUTOMATICALLY · REVIEW & COPY TO YOUR EMAIL CLIENT]`,
    `Subject: Undergraduate Research Internship Inquiry — ${fullName} (${profile.institution || "Applicant"})`,
    ``,
    `Dear Prof. [Faculty Name — verify from official department page],`,
    ``,
    `I am ${fullName}, an undergraduate (${degreeInfo || "B.Tech CSE"}) interested in ${profile.research_interests || "your research domain"} and applying to ${opp.title} at ${opp.organization}.`,
    `I have worked on ${projectSummary} using ${matchedStr}.`,
    `[Insert 1–2 factual lines about why their specific published paper/lab direction connects to your background — do not send generic claims.]`,
    ``,
    `My CV and academic summary are attached for your consideration.`,
    `Sincerely,`,
    `${fullName}`
  ].join("\n");

  const checklist = [
    { id: "chk-eligibility", item: `Verify eligibility & instructions on official portal (${opp.official_url || "check source"})`, done: false },
    { id: "chk-cv", item: "Tailor 1-page academic CV highlighting matched skills & verified projects", done: false },
    { id: "chk-sop", item: "Review & personalize SOP / motivation draft (confirm all claims manually)", done: false },
    { id: "chk-transcript", item: "Prepare updated academic transcript / bonafide / NOC if required", done: false },
    { id: "chk-submit", item: `Submit directly on official portal before ${opp.deadline || "closing date"}`, done: false }
  ];
  if (opp.is_international) {
    checklist.push({ id: "chk-passport", item: "Verify passport validity & visa/invitation timeline", done: false });
  }

  const skillGapPlan = missingList.map(skill => ({
    skill,
    action: `Review core documentation & build a small verifiable mini-exercise or benchmark using ${skill} prior to interview/start.`
  }));

  return {
    brief,
    resumeSuggestions,
    sopDraft,
    projectPitch,
    portalAnswers,
    outreachDraft,
    checklist,
    skillGapPlan
  };
}

/**
 * Generates and stores a versioned Application Preparation Kit ONLY on explicit user request.
 */
async function generateApplicationKit(db, opportunityId, options = {}) {
  const opp = db.prepare("SELECT * FROM opportunities WHERE id = ?").get(Number(opportunityId));
  if (!opp) throw new Error("Opportunity not found");

  const baseProfile = db.prepare("SELECT * FROM profile WHERE id = 1").get() || {};
  const projects = db.prepare("SELECT * FROM profile_projects WHERE profile_id = 1 ORDER BY id DESC").all();
  const experiences = db.prepare("SELECT * FROM profile_experiences WHERE profile_id = 1 ORDER BY id DESC").all();
  const publications = db.prepare("SELECT * FROM profile_publications WHERE profile_id = 1 ORDER BY id DESC").all();
  const fundingRows = db.prepare("SELECT * FROM opportunity_funding WHERE opportunity_id = ?").all(opp.id);
  const evidence = db.prepare("SELECT field_name, snippet, source_url FROM opportunity_evidence WHERE opportunity_id = ?").all(opp.id);

  const profile = { ...baseProfile, projects };
  const match = calculateMatchScore(profile, { ...opp, funding_components: fundingRows });

  const baseKit = buildDeterministicKit({ profile, projects, experiences, publications, opp, evidence, match });
  let providerModel = "deterministic-template";

  // Optional AI refinement (never fabricates facts; falls back gracefully on quota limits)
  if (!options.skipAi) {
    const prompt = `
You are an academic application writing assistant. Draft concise, honest, editable preparation suggestions for a student applying to "${opp.title}" at "${opp.organization}".
Strict honesty rules:
- Use ONLY the verified facts supplied below. NEVER invent projects, metrics, awards, or claim the student read specific papers.
- Keep "[DRAFT — REQUIRES USER REVIEW]" framing for subjective sections.
- Return JSON:
{
  "sop_draft": "refined editable SOP text grounded strictly in supplied profile & projects",
  "project_pitch": "refined editable 1-paragraph pitch grounded in supplied projects",
  "resume_suggestions": ["3-4 concise bullet suggestions"]
}

Candidate Profile:
Name: ${profile.name}, Degree: ${profile.degree} ${profile.branch}, Institution: ${profile.institution}, CGPA: ${profile.cgpa}
Skills: ${profile.skills}
Research Interests: ${profile.research_interests}
Verified Projects: ${JSON.stringify(projects.slice(0, 4))}

Opportunity Brief:
Title: ${opp.title} | Org: ${opp.organization} | Dept: ${opp.department || "General"}
Description: ${(opp.description || "").slice(0, 1200)}
Required Skills: ${opp.skills_required || "General computing"}
`;

    try {
      const aiResp = await generateStructuredJson({
        prompt,
        db,
        actorKey: options.actorKey || "kit-generator",
        userApiKey: options.userApiKey || "",
        timeoutMs: 6000
      });
      if (aiResp.ok && aiResp.data) {
        if (typeof aiResp.data.sop_draft === "string" && aiResp.data.sop_draft.length > 40) {
          baseKit.sopDraft = `[DRAFT — REQUIRES USER REVIEW]\n\n` + aiResp.data.sop_draft.replace(/^\[DRAFT[^\]]*\]\s*/i, "");
        }
        if (typeof aiResp.data.project_pitch === "string" && aiResp.data.project_pitch.length > 20) {
          baseKit.projectPitch = `[DRAFT — REQUIRES USER REVIEW]\n` + aiResp.data.project_pitch.replace(/^\[DRAFT[^\]]*\]\s*/i, "");
        }
        if (Array.isArray(aiResp.data.resume_suggestions) && aiResp.data.resume_suggestions.length > 0) {
          baseKit.resumeSuggestions = aiResp.data.resume_suggestions.map(String).slice(0, 6);
        }
        providerModel = `${aiResp.provider}/${aiResp.model}`;
      }
    } catch {
      // Deterministic template already populated cleanly
    }
  }

  const profileVersion = crypto
    .createHash("sha256")
    .update(JSON.stringify({ updated_at: profile.updated_at, skills: profile.skills, projCount: projects.length }))
    .digest("hex")
    .slice(0, 12);

  const opportunityVersion = crypto
    .createHash("sha256")
    .update(JSON.stringify({ last_verified_at: opp.last_verified_at, deadline: opp.deadline, title: opp.title }))
    .digest("hex")
    .slice(0, 12);

  const insertRes = db.prepare(`
    INSERT INTO application_kits (
      opportunity_id, profile_id, profile_version, opportunity_version,
      provider_model, template_version, status,
      brief_json, resume_suggestions_json, sop_draft, project_pitch,
      portal_answers_json, outreach_draft, checklist_json, skill_gap_plan_json
    ) VALUES (
      @opportunity_id, 1, @profile_version, @opportunity_version,
      @provider_model, @template_version, 'DRAFT',
      @brief_json, @resume_suggestions_json, @sop_draft, @project_pitch,
      @portal_answers_json, @outreach_draft, @checklist_json, @skill_gap_plan_json
    )
  `).run({
    opportunity_id: opp.id,
    profile_version: profileVersion,
    opportunity_version: opportunityVersion,
    provider_model: providerModel,
    template_version: TEMPLATE_VERSION,
    brief_json: JSON.stringify(baseKit.brief),
    resume_suggestions_json: JSON.stringify(baseKit.resumeSuggestions),
    sop_draft: baseKit.sopDraft,
    project_pitch: baseKit.projectPitch,
    portal_answers_json: JSON.stringify(baseKit.portalAnswers),
    outreach_draft: baseKit.outreachDraft,
    checklist_json: JSON.stringify(baseKit.checklist),
    skill_gap_plan_json: JSON.stringify(baseKit.skillGapPlan)
  });

  const saved = db.prepare("SELECT * FROM application_kits WHERE id = ?").get(insertRes.lastInsertRowid);
  return formatKitRow(saved);
}

function formatKitRow(row) {
  if (!row) return null;
  const safeParse = (s, fb) => { try { return JSON.parse(s); } catch { return fb; } };
  return {
    ...row,
    brief: safeParse(row.brief_json, {}),
    resume_suggestions: safeParse(row.resume_suggestions_json, []),
    portal_answers: safeParse(row.portal_answers_json, []),
    checklist: safeParse(row.checklist_json, []),
    skill_gap_plan: safeParse(row.skill_gap_plan_json, [])
  };
}

module.exports = {
  generateApplicationKit,
  buildDeterministicKit,
  formatKitRow,
  TEMPLATE_VERSION
};
