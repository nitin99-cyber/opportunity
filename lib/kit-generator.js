/**
 * Phase 3 & P1 — Stage-Aware Application Preparation Kit Generator
 * Generates versioned, editable, fact-grounded application kits ONLY on explicit user request.
 * Includes: Brief + Citations, SOP, Project Pitch, Portal Answers, Cold Outreach,
 * Surgical Resume Bullet Diffs, NOC/LOR Drafters, Follow-up Templates, Skill-Gap Plan, and Interview Prep.
 * Never fabricates candidate experience, papers read, or achievements, and never sends/submits anything.
 */

const crypto = require("crypto");
const { generateStructuredJson } = require("./ai-provider");
const { calculateMatchScore } = require("./matcher");

const TEMPLATE_VERSION = "1.1.0";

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
    season: opp.season || "Upcoming",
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

  // Surgical Resume Bullet Diffs grounded strictly in verified profile projects/experiences
  const resumeDiffs = [];
  for (const pr of topProjects) {
    const before = pr.description
      ? pr.description.slice(0, 220)
      : `${pr.title}${pr.tech_stack ? ` (${pr.tech_stack})` : ""}`;
    const targetedKw = (match.matched_skills || []).slice(0, 3).join(", ") || pr.tech_stack || "core engineering";
    resumeDiffs.push({
      section: "Projects",
      item_title: pr.title,
      before,
      after: `[DRAFT REWRITE — VERIFY ACCURACY] Engineered "${pr.title}" using ${pr.tech_stack || targetedKw}; structured experimental methodology and reproducible results aligned with ${opp.department || opp.organization} (${targetedKw}).`,
      keywords_targeted: targetedKw,
      note: "Grounded in saved project; add only real measured metrics you personally observed."
    });
  }
  for (const ex of (experiences || []).slice(0, 2)) {
    resumeDiffs.push({
      section: "Experience",
      item_title: `${ex.role || "Contributor"} @ ${ex.organization}`,
      before: ex.description || `${ex.role || "Contributor"} at ${ex.organization}`,
      after: `[DRAFT REWRITE — VERIFY ACCURACY] Contributed as ${ex.role || "Research/Technical Intern"} at ${ex.organization}${ex.duration ? ` (${ex.duration})` : ""}, applying ${matchedStr} to deliver documented technical outcomes.`,
      keywords_targeted: matchedStr,
      note: "Verify scope and outcomes before placing on final CV."
    });
  }
  if (resumeDiffs.length === 0) {
    resumeDiffs.push({
      section: "Profile Action Required",
      item_title: "No verified projects or experiences stored yet",
      before: "(Empty)",
      after: "Add at least 1–2 real projects or experiences in My Profile so Opportunity Radar can generate factual bullet-by-bullet CV rewrites.",
      keywords_targeted: opp.skills_required || matchedStr,
      note: "Opportunity Radar never invents unseen projects or metrics."
    });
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
      draft: `[DRAFT] As a ${profile.degree || "B.Tech"} student in ${profile.branch || "CSE"} focusing on ${profile.research_interests || "research"}, ${opp.organization}'s programme aligns directly with my skills (${matchedStr}) and availability (${profile.availability || opp.season || "Upcoming term"}). [Verify lab alignment manually.]`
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

  const followUpDrafts = [
    {
      timing: "Day 7–10 Post-Submission",
      subject: `Follow-up: Application for ${opp.title} — ${fullName}`,
      body: `[DRAFT — MANUAL SEND ONLY]\nDear Coordinator / Prof. [Name],\n\nI hope you are doing well. I submitted my application for ${opp.title} at ${opp.organization} on [Applied Date] and wanted to politely confirm that all required documents are in order.\n\nThank you for your time and consideration.\nSincerely,\n${fullName}`
    },
    {
      timing: "Day 14–21 Status Check",
      subject: `Status Inquiry: ${opp.title} (${opp.organization}) — ${fullName}`,
      body: `[DRAFT — MANUAL SEND ONLY]\nDear Coordinator / Prof. [Name],\n\nFollowing up briefly regarding my application for ${opp.title}. I remain very enthusiastic about contributing my background in ${matchedStr} during ${opp.season || "the upcoming term"}, and am happy to share any additional transcripts or code samples if helpful.\n\nBest regards,\n${fullName}`
    }
  ];

  const nocLorDrafts = {
    noc_email: `[DRAFT — SEND TO YOUR HOD / TRAINING & PLACEMENT CELL]\nSubject: Request for No Objection Certificate (NOC) / Bonafide — ${opp.title} (${opp.organization})\n\nRespected Sir/Madam,\n\nI am ${fullName} (${profile.degree || "B.Tech"} ${profile.branch || ""}, Year ${profile.current_year || "N/A"}, ${profile.institution || "Institution"}). I am applying for ${opp.title} at ${opp.organization}${opp.duration ? ` (${opp.duration})` : ""} for ${opp.season || "the upcoming cycle"} (Deadline: ${opp.deadline || "Upcoming"}).\n\nKindly issue a No Objection Certificate / Bonafide letter verifying my enrollment and academic standing${profile.cgpa ? ` (CGPA: ${profile.cgpa})` : ""} as required by the host portal.\n\nThanking you,\n${fullName}`,
    lor_email: `[DRAFT — SEND TO HOME FACULTY RECOMMENDER]\nSubject: Request for Letter of Recommendation — ${opp.title} (Due: ${opp.deadline || "Upcoming"})\n\nDear Prof. [Recommender Name],\n\nI hope you are well. I am applying to ${opp.title} at ${opp.organization} (Deadline: ${opp.deadline || "Upcoming"}). Given my coursework and project work under your guidance, would you be willing to provide a Letter of Recommendation?\n\nTo make this convenient, I have summarized my details below:\n- Program: ${opp.title} (${opp.organization})\n- Portal: ${opp.official_url || "Official portal"}\n- My Academic Standing: ${degreeInfo || "Undergraduate"}, CGPA: ${profile.cgpa || "N/A"}\n- Verified Projects: ${projectSummary}\n\nThank you for your time and mentorship.\nSincerely,\n${fullName}`
  };

  const domainFocus = opp.research_domain || opp.department || opp.organization;
  const eligibilityStatus = match.eligibility?.status || "CHECK";
  const orgBriefingParts = [
    `${opp.title} at ${opp.organization}`,
    opp.department ? `Department: ${opp.department}` : null,
    opp.city || opp.country ? `Location: ${[opp.city, opp.country].filter(Boolean).join(", ")}` : null,
    opp.work_mode ? `Work mode: ${opp.work_mode}` : null,
    opp.season ? `Season: ${opp.season}` : null,
    opp.deadline ? `Deadline: ${opp.deadline}` : null,
    `Funding tier: ${opp.funding_status || "UNKNOWN"}`,
    `Eligibility status: ${eligibilityStatus}`
  ].filter(Boolean);

  const interviewPrep = {
    organization_briefing: `${orgBriefingParts.join(" · ")}.${opp.eligibility_summary ? ` Published criteria: ${opp.eligibility_summary}` : ""} Review official notices directly before interview.`,
    technical_topics: [...new Set([...(match.matched_skills || []), ...(missingList || [])])].slice(0, 8),
    technical_questions: [
      topProjects.length > 0
        ? `Walk through the architecture, design trade-offs, and validation of "${topProjects[0].title}".`
        : "Walk through a technical project from your coursework where you debugged a non-trivial failure.",
      `How do your skills in ${matchedStr} apply to ${domainFocus}'s technical work?`,
      missingList.length > 0
        ? `This role lists ${missingList.slice(0, 3).join(", ")} — what foundational concepts do you already know and how would you ramp up quickly?`
        : "How do you validate experimental results and ensure reproducibility in code or benchmarks?",
      `Why ${opp.organization} and why ${opp.title} specifically for ${opp.season || "this cycle"}?`
    ],
    research_questions: [
      `How would you formulate a bounded 8–10 week milestone within ${domainFocus} using ${matchedStr}?`,
      `When reading a baseline paper or codebase in ${profile.research_interests || domainFocus}, how do you identify an ablation or failure mode worth investigating?`,
      `What evaluation metrics, datasets, or experimental controls would you establish before claiming an improvement in ${opp.title}?`
    ],
    project_explanation_prompts: topProjects.length > 0
      ? topProjects.slice(0, 3).map(p => ({
          project: p.title,
          prompt: `In 90 seconds, explain the problem, your exact implementation using ${p.tech_stack || matchedStr}, and what you measured or observed in "${p.title}".`
        }))
      : [
          {
            project: "Verified Coursework & Skills",
            prompt: `Explain a core implementation using ${matchedStr}${profile.coursework ? ` from your coursework (${profile.coursework})` : ""}—focus only on what you directly built and tested.`
          }
        ],
    questions_to_ask: [
      `What specific codebase, dataset, or experimental setup would an undergraduate intern work on in the first 2 weeks?`,
      `How is mentorship structured between the PI, PhD scholars, and summer interns?`,
      `Are there opportunities to continue into an extended remote project or co-authored technical report/paper?`
    ]
  };

  const roadmap = [
    {
      day: "Day 1–2",
      title: "Verify Eligibility & Official Guidelines",
      detail: `Confirm eligibility (${eligibilityStatus}) and official portal instructions at ${opp.official_url || opp.organization}.`,
      done: false,
      step: 1,
      phase: "Verify & Calibrate",
      task: `Confirm eligibility (${eligibilityStatus}) and official portal guidelines at ${opp.official_url || opp.organization}.`,
      status: "pending"
    },
    {
      day: "Day 3–5",
      title: "Tailor CV & Project Framing",
      detail: `Apply resume diffs for ${topProjects.length ? topProjects.map(p => p.title).join(", ") : "verified projects"} and surface ${matchedStr}.`,
      done: false,
      step: 2,
      phase: "CV & Project Alignment",
      task: `Apply resume diffs for ${topProjects.length ? topProjects.map(p => p.title).join(", ") : "verified projects"} and highlight ${matchedStr}.`,
      status: "pending"
    },
    {
      day: "Day 6–8",
      title: "Refine SOP, Pitch & Documents",
      detail: "Review SOP draft, project pitch, NOC/bonafide request, and faculty LORs without inventing unverified claims.",
      done: false,
      step: 3,
      phase: "SOP, Pitch & Documents",
      task: "Review SOP draft, project pitch, NOC/bonafide request, and faculty LORs.",
      status: "pending"
    },
    {
      day: "Day 9–11",
      title: "Close Priority Skill Gaps",
      detail: missingList.length ? `Brush up on ${missingList.slice(0, 3).join(", ")} via focused mini-exercises.` : `Review official department overview and core methods for ${domainFocus}.`,
      done: false,
      step: 4,
      phase: "Skill-Gap Sprint",
      task: missingList.length ? `Brush up on ${missingList.slice(0, 3).join(", ")} via focused mini-exercises.` : "Review lab background & key papers from official department page.",
      status: "pending"
    },
    {
      day: "Day 12–14",
      title: "Human Portal Submission & Follow-Up",
      detail: `Submit manually on the official portal before ${opp.deadline || "closing date"}, confirm APPLIED stage, and track follow-up.`,
      done: false,
      step: 5,
      phase: "Human Submission & Follow-Up",
      task: `Submit directly on official portal before ${opp.deadline || "closing date"}, confirm APPLIED stage, and schedule follow-up.`,
      status: "pending"
    }
  ];

  const checklist = [
    { id: "chk-eligibility", item: `Verify eligibility & instructions on official portal (${opp.official_url || "check source"})`, done: false },
    { id: "chk-cv", item: "Tailor 1-page academic CV using Resume Diffs below", done: false },
    { id: "chk-sop", item: "Review & personalize SOP / project pitch (confirm all claims manually)", done: false },
    { id: "chk-transcript", item: "Prepare updated academic transcript, NOC, and faculty LORs if required", done: false },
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
    resumeDiffs,
    sopDraft,
    projectPitch,
    portalAnswers,
    outreachDraft,
    followUpDrafts,
    nocLorDrafts,
    interviewPrep,
    roadmap,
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
  "resume_suggestions": ["3-4 concise bullet suggestions"],
  "interview_questions": ["4-5 tailored technical/research questions grounded in the role and student's real projects"]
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
        if (Array.isArray(aiResp.data.interview_questions) && aiResp.data.interview_questions.length > 0) {
          baseKit.interviewPrep.technical_questions = aiResp.data.interview_questions.map(String).slice(0, 8);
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
      portal_answers_json, outreach_draft, checklist_json, skill_gap_plan_json,
      resume_diffs_json, follow_up_drafts_json, noc_lor_drafts_json, interview_prep_json, roadmap_json
    ) VALUES (
      @opportunity_id, 1, @profile_version, @opportunity_version,
      @provider_model, @template_version, 'DRAFT',
      @brief_json, @resume_suggestions_json, @sop_draft, @project_pitch,
      @portal_answers_json, @outreach_draft, @checklist_json, @skill_gap_plan_json,
      @resume_diffs_json, @follow_up_drafts_json, @noc_lor_drafts_json, @interview_prep_json, @roadmap_json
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
    skill_gap_plan_json: JSON.stringify(baseKit.skillGapPlan),
    resume_diffs_json: JSON.stringify(baseKit.resumeDiffs),
    follow_up_drafts_json: JSON.stringify(baseKit.followUpDrafts),
    noc_lor_drafts_json: JSON.stringify(baseKit.nocLorDrafts),
    interview_prep_json: JSON.stringify(baseKit.interviewPrep),
    roadmap_json: JSON.stringify(baseKit.roadmap)
  });

  const saved = db.prepare("SELECT * FROM application_kits WHERE id = ?").get(insertRes.lastInsertRowid);
  return formatKitRow(saved);
}

function formatKitRow(row) {
  if (!row) return null;
  const safeParse = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
  return {
    ...row,
    brief: safeParse(row.brief_json, {}),
    resume_suggestions: safeParse(row.resume_suggestions_json, []),
    portal_answers: safeParse(row.portal_answers_json, []),
    checklist: safeParse(row.checklist_json, []),
    skill_gap_plan: safeParse(row.skill_gap_plan_json, []),
    resume_diffs: safeParse(row.resume_diffs_json, []),
    follow_up_drafts: safeParse(row.follow_up_drafts_json, []),
    noc_lor_drafts: safeParse(row.noc_lor_drafts_json, {}),
    interview_prep: safeParse(row.interview_prep_json, {}),
    roadmap: safeParse(row.roadmap_json, [])
  };
}

module.exports = {
  generateApplicationKit,
  buildDeterministicKit,
  formatKitRow,
  TEMPLATE_VERSION
};
