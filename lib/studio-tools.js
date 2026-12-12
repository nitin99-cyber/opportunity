/**
 * Detailed Structured Fallback Builders, AI Prompt Builders, and Schema Validators
 * for all 9 Application Studio tools.
 */

const { toPromptBundle, detectUnsupportedClaims } = require("./studio-context");

function wordCount(str = "") {
  const words = String(str || "").trim().split(/\s+/).filter(Boolean);
  return words.length;
}

function addDaysYmd(ymd, offset) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return "";
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().split("T")[0];
}

function buildDetailedFallbacks(ctx) {
  const s = ctx.student;
  const o = ctx.opportunity;
  const m = ctx.match;
  const c = ctx.constraints;
  const projects = s.projects || [];
  const exps = s.experiences || [];
  const pubs = s.publications || [];
  const researchers = ctx.organization_context.researchers || [];
  const orgOverview = ctx.organization_context.overview;

  const fullName = s.name || "Candidate";
  const degreeLine = [s.degree, s.branch, s.institution].filter(Boolean).join(", ") || "Undergraduate Engineering Candidate";
  const matched = m.matched_skills || [];
  const related = m.related_skills || [];
  const missing = m.missing_skills || [];
  const matchedStr = matched.join(", ") || (s.skills ? s.skills.split(",").slice(0, 5).map(x => x.trim()).join(", ") : "Not demonstrated in profile");
  const projSummary = projects.length
    ? projects.slice(0, 3).map(p => `${p.title}${p.tech_stack ? ` (${p.tech_stack})` : ""}`).join("; ")
    : "No saved projects in My Profile yet";
  const domainFocus = o.department || o.laboratory || o.category?.replace(/_/g, " ") || o.organization;
  const oppTextLower = `${o.title} ${o.description} ${o.application_procedure} ${o.eligibility}`.toLowerCase();

  // 1. OPPORTUNITY BRIEF
  const brief = {
    title: o.title,
    organization: o.organization,
    official_url: o.official_url || o.application_url || "",
    deadline: o.deadline || "Unstated / Verify on official page",
    season: o.season || "Unstated",
    work_mode: o.work_mode || "ON_SITE",
    funding_label: m.funding_label || o.funding_classification || "UNKNOWN",
    eligibility_status: m.eligibility?.status || "INSUFFICIENT_INFORMATION",
    verification_status: o.verification_status || "UNVERIFIED",
    executive_summary: `${o.title} at ${o.organization}${o.department ? ` (${o.department})` : ""} is a ${o.work_mode || "ON_SITE"} ${(o.category || "internship").toLowerCase().replace(/_/g, " ")} ${o.season ? `for ${o.season}` : ""}. For ${fullName} (${degreeLine}), technical overlap is ${m.relevance_score ?? m.score}% while official eligibility evaluates as ${m.eligibility?.status || "INSUFFICIENT_INFORMATION"}.`,
    what_project_involves: o.description
      ? o.description.slice(0, 420)
      : `Official notice has a minimal project description. Review ${o.official_url || o.organization}'s official page before drafting final technical specifics.`,
    organization_overview: orgOverview?.description
      ? `${orgOverview.name} (${orgOverview.type}, ${orgOverview.location || orgOverview.country}): ${orgOverview.description}`
      : `${o.organization}${o.location || o.country ? ` (${[o.location, o.country].filter(Boolean).join(", ")})` : ""} — verify department and lab page directly.`,
    research_themes: [
      ...(o.department ? [o.department] : []),
      ...(o.skills_required ? o.skills_required.split(/[,;]/).map(x => x.trim()).filter(Boolean).slice(0, 5) : []),
      ...researchers.slice(0, 2).flatMap(r => (r.research_areas || "").split(",").map(x => x.trim()).filter(Boolean))
    ].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 6),
    responsibilities: [
      o.description ? `Execute scope described in official notice for ${domainFocus}.` : `Confirm weekly deliverable expectations directly on official call.`,
      `Collaborate with ${o.department || o.organization} mentors during ${o.duration || o.season || "internship term"}.`,
      "Document reproducible methodology, code/benchmarks, and final project report."
    ],
    eligibility_breakdown: {
      status: m.eligibility?.status || "INSUFFICIENT_INFORMATION",
      reasons: m.eligibility?.reasons || [],
      criteria_summary: o.eligibility || [o.degree_requirements, o.branch_requirements, o.year_requirements, o.cgpa_requirements].filter(Boolean).join(" · ") || "Not explicitly stated in extracted record.",
      unknown_criteria: m.unknown_requirements || []
    },
    skills_breakdown: {
      required: o.skills_required ? o.skills_required.split(/[,;]/).map(x => x.trim()).filter(Boolean) : [],
      preferred: related,
      matched,
      missing
    },
    funding_breakdown: {
      tier: m.funding_label || o.funding_classification || "UNKNOWN",
      stipend: o.stipend_amount || "Not explicitly stated",
      components: (o.funding_components || []).map(f => `${f.component}: ${f.is_covered ? (f.amount ? `${f.amount} ${f.currency || ""}` : "Covered") : (f.is_unknown ? "Unstated" : "Not covered")}`)
    },
    deadline_and_procedure: `${o.deadline ? `Deadline: ${o.deadline}${c.days_remaining !== null ? ` (${c.days_remaining} days left)` : ""}` : "Deadline: Unstated — check official portal"}. ${o.application_procedure || "Procedure not extracted — inspect official application URL directly."}`,
    student_strengths: [
      matched.length ? `Direct skill match on ${matched.join(", ")}.` : "Review transferable fundamentals from coursework.",
      projects.length ? `Verified project evidence: ${projects.slice(0, 2).map(p => p.title).join("; ")}.` : "Add verified projects in My Profile before submitting.",
      s.coursework ? `Relevant academic coursework: ${s.coursework}.` : ""
    ].filter(Boolean),
    student_gaps: [
      ...missing.map(sk => `Not yet demonstrated in profile: ${sk}`),
      ...(ctx.quality_checks.profile_evidence_coverage.missing || [])
    ].slice(0, 6),
    risks_and_unknowns: [
      o.verification_status !== "VERIFIED" ? `Verification state is ${o.verification_status} — confirm dates and rules on ${o.official_url || "official domain"} before relying on it.` : null,
      o.is_predicted_date ? "Deadline is projected from prior cycle (`is_predicted_date=true`); verify current cycle opening." : null,
      !o.eligibility ? "Published eligibility rules are incomplete; verify degree/year/nationality directly." : null
    ].filter(Boolean),
    recommended_strategy: c.days_remaining !== null && c.days_remaining < 7
      ? `Emergency (${c.days_remaining}d remaining): Focus only on mandatory documents, CV tailoring, SOP review, and portal submission via ${o.official_url || "official URL"}.`
      : `Prioritize verifying ${m.eligibility?.status === "INSUFFICIENT_INFORMATION" ? "eligibility and portal requirements first" : "faculty/project alignment"}, tailoring "${projects[0]?.title || "top coursework"}" to ${o.organization}, and completing a focused gap sprint on ${missing[0] || domainFocus}.`,
    preparation_priorities: [
      "Verify eligibility, deadline, and required portal uploads on official page.",
      projects.length ? `Align CV bullets for ${projects[0].title} to ${o.organization}.` : "Add 1–2 real projects in My Profile.",
      "Finalize SOP, portal short answers, and institutional NOC/LOR early."
    ],
    evidence_distinction: {
      verified_facts: [
        ...(o.evidence || []).map(e => `${e.field_name}: "${e.snippet}"`),
        `Student profile degree: ${degreeLine}`,
        s.cgpa ? `Student CGPA: ${s.cgpa}` : "Student CGPA: Not supplied in profile"
      ],
      inferred_analysis: [
        `Relevance score ${m.relevance_score ?? m.score}% based on skill/interest alignment.`,
        `Feasibility score ${m.feasibility_score ?? 0}% (${(m.feasibility_reasons || []).join("; ") || o.work_mode}).`
      ],
      missing_information: ctx.quality_checks.missing_information
    },
    citations: (o.evidence || []).map(e => ({ field: e.field_name, quote: e.snippet, url: e.source_url }))
  };

  // 2. RESUME TAILORING
  const bulletEdits = [];
  for (const pr of projects.slice(0, 4)) {
    const reqTarget = matched[0] || (o.skills_required ? o.skills_required.split(",")[0].trim() : domainFocus);
    bulletEdits.push({
      section: "Projects",
      item_title: pr.title,
      original_bullet: pr.description ? pr.description.slice(0, 220) : `${pr.title}${pr.tech_stack ? ` (${pr.tech_stack})` : ""}`,
      suggested_bullet: `Built "${pr.title}" (${pr.tech_stack || matchedStr}); structured implementation and validation workflows relevant to ${o.organization}'s ${domainFocus} track. [Insert only measured metrics you personally benchmarked.]`,
      reason_for_change: `Surfaces verifiable ${pr.tech_stack || "technical"} implementation details aligned with ${o.title} keywords.`,
      requirement_addressed: reqTarget,
      evidence_needed: pr.link ? `Keep active repository link (${pr.link}) and add 1 verified metric.` : "Add repository link and 1 concrete tested metric before sending."
    });
  }
  for (const ex of exps.slice(0, 2)) {
    bulletEdits.push({
      section: "Experience",
      item_title: `${ex.role || "Member"} — ${ex.organization}`,
      original_bullet: ex.description || `${ex.role} at ${ex.organization}`,
      suggested_bullet: `${ex.role || "Contributor"} at ${ex.organization}${ex.duration ? ` (${ex.duration})` : ""}: applied ${matchedStr} in collaborative delivery, documentation, and debugging workflows.`,
      reason_for_change: "Emphasizes engineering execution and team readiness for faculty-supervised internship work.",
      requirement_addressed: "Technical readiness & collaboration",
      evidence_needed: "Confirm exact deliverables you personally authored."
    });
  }
  if (bulletEdits.length === 0) {
    bulletEdits.push({
      section: "Profile Action Required",
      item_title: "No verified projects or experiences stored yet",
      original_bullet: "(Empty)",
      suggested_bullet: `Add at least 1–2 real projects in My Profile or build a bounded project using ${o.skills_required || matchedStr} so Opportunity Radar can generate factual CV bullet edits.`,
      reason_for_change: "Opportunity Radar never fabricates unseen projects or metrics.",
      requirement_addressed: o.skills_required || matchedStr,
      evidence_needed: "Verified repository or coursework description in My Profile."
    });
  }

  const missingEvidencePlan = [
    ...(projects.length === 0 ? [{
      what_is_absent: "No saved projects in My Profile",
      why_it_matters: `${o.organization} evaluates concrete implementation artifacts rather than bare skill lists.`,
      how_to_demonstrate: `Build and document 1 bounded 5–7 day project using ${o.skills_required || matchedStr} with README & tests, then add it to My Profile (do not invent past projects).`
    }] : []),
    ...missing.slice(0, 4).map(sk => ({
      what_is_absent: `No verified profile evidence for "${sk}"`,
      why_it_matters: `Listed in ${o.title}'s requirements.`,
      how_to_demonstrate: `Either surface existing coursework using ${sk} if genuine, or complete a documented mini-benchmark/repository before applying.`
    }))
  ];

  const resume = {
    diagnosis: {
      overall_relevance: `${m.relevance_score ?? m.score}% skill/domain overlap with ${o.title}.`,
      relevant_strengths: brief.student_strengths,
      missing_evidence: missingEvidencePlan.map(x => x.what_is_absent),
      weak_or_irrelevant: [
        s.bio ? "" : "Summary statement could state your exact target internship track concisely.",
        projects.some(p => !p.description || p.description.length < 40) ? "Some saved projects lack concise technical outcomes." : ""
      ].filter(Boolean),
      formatting_issues: ["Keep CV concise (1–2 pages) with clickable GitHub/portfolio URLs and clearest relevant coursework near Education."],
      missing_keywords: missing
    },
    section_review: {
      education: s.institution
        ? `${degreeLine}${s.graduation_year ? ` (Class of ${s.graduation_year})` : ""}${s.cgpa ? `, CGPA: ${s.cgpa}` : " — add CGPA only if issued & required"}.`
        : "Missing university/institution name in profile.",
      skills: s.skills ? `Lead with matched keywords (${matchedStr}) first so reviewers see fit immediately.` : "Profile skills empty — update My Profile.",
      projects: projects.length ? `${projects.length} projects found. Prioritize top 3 relevant to ${domainFocus} with architecture + validation.` : "0 projects stored — add real projects or build 1 bounded artifact.",
      experience: exps.length ? `${exps.length} experiences recorded (${exps.map(e => `${e.role} @ ${e.organization}`).join(", ")}). Frame technical ownership clearly.` : "No formal internships recorded yet; highlight club/academic/open-source engineering clearly.",
      research: s.research_interests ? `Aligned themes: ${s.research_interests}. Connect to ${o.organization}'s focus.` : "Research interests unset — clarify your 2–3 focused subfields.",
      publications: pubs.length ? `${pubs.length} publication(s) listed — verify links/venues.` : "No publications listed (normal for early undergraduates; emphasize reproducible project reports).",
      certifications: "List only verified coursework/certifications relevant to this technical stack."
    },
    bullet_edits: bulletEdits,
    missing_evidence_plan: missingEvidencePlan,
    recommended_structure: [
      "Header (Name, Institution, Email, GitHub, LinkedIn, Location)",
      `Education & Coursework (${s.degree || "Degree"} + ${s.coursework ? "verified coursework" : "core CS/eng subjects"})`,
      `Relevant Technical Projects (${projects.length ? `start with "${projects[0].title}"` : "add bounded projects"})`,
      "Experience & Technical Leadership",
      `Skills Grouped by Fit (${matchedStr})`
    ],
    ats_keywords: {
      matched,
      add_naturally: missing
    },
    action_checklist: [
      `Move "${projects[0]?.title || "most relevant project"}" to the top project slot for ${o.organization}.`,
      "Include GitHub links and factual implementation scope only.",
      missing.length ? `Inspect skill gaps (${missing.slice(0, 3).join(", ")}) and address honestly.` : "Proofread formatting and export clean PDF."
    ],
    summary_bullets: [
      ...(bulletEdits.slice(0, 3).map(b => `${b.item_title}: ${b.reason_for_change}`)),
      ...(missing.length ? [`Address missing keywords honestly: ${missing.join(", ")}`] : [])
    ]
  };

  // 3. SOP & MOTIVATION LETTER
  const sopFull = [
    `[DRAFT — REQUIRES USER REVIEW & PERSONALIZATION]`,
    ``,
    `Statement of Purpose — ${o.title} at ${o.organization}`,
    ``,
    `Opening & Academic Foundation:`,
    `I am ${fullName}, a ${s.current_year ? `Year ${s.current_year} ` : ""}${s.degree || "undergraduate"} student in ${s.branch || "Computer Science and Engineering"} at ${s.institution || "[Verify Institution]"}${s.graduation_year ? ` (expected graduation ${s.graduation_year})` : ""}${s.cgpa ? `, maintaining a CGPA of ${s.cgpa}` : ""}. Across my coursework${s.coursework ? ` in ${s.coursework}` : ""}, I have focused on ${s.research_interests || s.technical_interests || domainFocus}.`,
    ``,
    `Technical & Project Preparation:`,
    projects.length
      ? `My hands-on preparation includes ${projSummary}. Specifically, in "${projects[0].title}"${projects[0].tech_stack ? ` using ${projects[0].tech_stack}` : ""}, ${projects[0].description ? projects[0].description.slice(0, 200) : `I worked through end-to-end engineering and validation workflows`}.`
      : `[CONFIRM REQUIRED: Describe 1–2 genuine coursework or personal projects you completed using ${matchedStr}. No projects are stored in your profile yet.]`,
    exps.length
      ? `In addition, my role as ${exps[0].role} at ${exps[0].organization}${exps[0].duration ? ` (${exps[0].duration})` : ""} strengthened my collaborative execution and documentation habits.`
      : ``,
    ``,
    `Why ${o.organization} & ${o.title}:`,
    `${o.organization}'s focus on ${domainFocus}${o.department ? ` within ${o.department}` : ""} directly complements my technical background in ${matchedStr}. [USER ACTION: Add 2 sentences citing specific verified project goals or published themes from ${o.official_url || `${o.organization}'s official page`} that you personally read.]`,
    ``,
    `Goals & Closing:`,
    `During ${o.duration || o.season || "the programme term"}${s.availability ? ` (${s.availability})` : ""}, I hope to learn structured research engineering under faculty mentorship while contributing reliable implementation, testing, and documentation in ${matchedStr}. Thank you for your time and consideration.`,
    `Sincerely, ${fullName}`
  ].filter(Boolean).join("\n");

  const sopShort = [
    `[SHORT VERSION ~150 WORDS — REQUIRES REVIEW]`,
    `I am ${fullName} (${degreeLine}${s.cgpa ? `, CGPA ${s.cgpa}` : ""}), applying for ${o.title} at ${o.organization} for ${o.season || "the upcoming term"}. My academic preparation spans ${s.coursework || matchedStr}, alongside verified project experience on ${projSummary}.`,
    `I am particularly interested in ${domainFocus} and ${s.research_interests || matchedStr}. [Insert 1 specific sentence from ${o.official_url || o.organization} explaining why this group fits your goals.] Available for ${o.duration || s.availability || "the full internship period"}, I look forward to contributing disciplined implementation and research assistance.`
  ].join("\n\n");

  const sop = {
    full_draft: sopFull,
    short_draft: sopShort,
    tone_variants: {
      academic_formal: sopFull,
      concise_direct: sopShort
    },
    word_count: wordCount(sopFull),
    missing_info_checklist: [
      ...(projects.length === 0 ? ["Add at least 1 real project in My Profile so SOP avoids placeholders."] : []),
      ...(s.cgpa === null || s.cgpa === undefined || s.cgpa === "" ? ["Verify whether CGPA is required by portal and add your real CGPA if issued."] : []),
      `Read ${o.official_url || `${o.organization}'s official page`} and replace the [USER ACTION] lab citation with 2 authentic sentences.`
    ],
    personalization_choices: [
      `Anchored opening in ${degreeLine} and ${s.coursework ? "listed coursework" : "core domain skills"}.`,
      projects.length ? `Foregrounded "${projects[0].title}" because it directly supports ${matchedStr}.` : "Used explicit placeholder instead of fabricating unseen projects.",
      `Aligned programme section to ${domainFocus} at ${o.organization}.`
    ]
  };

  // 4. RESEARCH PROPOSAL / PROJECT PITCH (15 components, undergrad realistic)
  const durationLabel = o.duration || "8–10 weeks";
  const topTech = projects[0]?.tech_stack ? `${matchedStr}, ${projects[0].tech_stack}` : matchedStr;
  const pitchObj = {
    proposed_title: `Bounded Exploration & Prototype Implementation in ${domainFocus} for ${o.title}`,
    background_context: `${o.organization}${o.department ? ` (${o.department})` : ""} works within ${domainFocus}${o.description ? `, where this call emphasizes: ${o.description.slice(0, 180)}` : ""}.`,
    problem_statement: `[Scope Reframe for ${durationLabel}] Define a well-scoped sub-problem within ${domainFocus} where reproducible software/experimental pipelines using ${matchedStr} can validate baseline hypotheses cleanly.`,
    research_gap: o.description
      ? `Prior workflows in this domain often require systematic benchmarking, cleaner data/document pipelines, or reproducible evaluation across edge cases aligned with ${o.title}.`
      : "Clarify exact open sub-problem with faculty mentor once on official portal.",
    objectives: [
      `Reproduce and benchmark the existing baseline codebase or methodology at ${o.department || o.organization}.`,
      `Implement and evaluate a focused improvement/module leveraging ${matchedStr}.`,
      "Deliver clean documentation, automated verification tests, and a concise technical summary."
    ],
    research_questions: [
      `How reliably does a baseline approach in ${domainFocus} perform on realistic edge cases?`,
      `Which measurable engineering or algorithmic change yields the clearest improvement within a ${durationLabel} timeline?`
    ],
    literature_and_references: [
      ...(o.official_url ? [`Official call reference: ${o.official_url}`] : []),
      ...researchers.slice(0, 2).map(r => `Verify recent papers from ${r.name}${r.profile_url ? ` (${r.profile_url})` : ""} before claiming prior reading.`)
    ],
    methodology: `Phase 1 (Weeks 1–2): Baseline replication & dataset/environment verification. Phase 2 (Weeks 3–6): Iterative prototype development & ablation tests using ${topTech}. Phase 3 (Weeks 7–end): Benchmarking, error analysis, and final documentation.`,
    tools_and_technologies: [...new Set(`${matchedStr}, ${s.languages || ""}`.split(/[,;]/).map(x => x.trim()).filter(Boolean))].slice(0, 8),
    expected_deliverables: [
      "Reproducible baseline setup & evaluation script",
      "Documented prototype module / experimental findings",
      "End-of-term technical report suitable for handoff"
    ],
    evaluation_criteria: [
      "Reproducibility of baseline vs proposed approach on agreed test cases",
      "Measured quantitative metric improvement or latency/accuracy trade-off",
      "Code quality, test coverage, and clarity of technical documentation"
    ],
    timeline: [
      "Weeks 1–2: Literature onboarding, environment setup, baseline replication",
      "Weeks 3–5: Core implementation and unit/ablation testing",
      "Weeks 6–8: Quantitative evaluation, edge-case hardening, and final report"
    ],
    feasibility_assessment: `Realistic for an undergraduate (${degreeLine}) over ${durationLabel}, leveraging verified foundation in ${projSummary}.`,
    risks_and_limitations: [
      "Scope creep if baseline setup takes longer than 2 weeks — mitigate by agreeing on a bounded dataset/module upfront.",
      missing.length ? `Ramp-up needed on ${missing.slice(0, 3).join(", ")}.` : "Confirm compute/data access constraints early."
    ],
    potential_contribution: `Contributes clean, tested implementation and documented benchmarks supporting ${o.organization}'s ongoing work in ${domainFocus}.`
  };
  pitchObj.editable_summary = [
    `[DRAFT — REQUIRES USER REVIEW]`,
    `Proposed Title: ${pitchObj.proposed_title}`,
    `Background & Problem: ${pitchObj.background_context} ${pitchObj.problem_statement}`,
    `Methodology (${durationLabel}): ${pitchObj.methodology}`,
    `Deliverables: ${pitchObj.expected_deliverables.join(" · ")}`,
    `Verification Note: ${pitchObj.literature_and_references.join(" | ") || "Add verified lab citations manually."}`
  ].join("\n\n");

  // 5. PROFESSOR OUTREACH
  const primaryLead = researchers[0] || null;
  const vacancyStatusMsg = ctx.organization_context.has_confirmed_faculty_vacancy
    ? "Confirmed/open lab signal present on linked faculty record."
    : "No confirmed faculty vacancy recorded (RESEARCH_LEAD / inquiry only) — phrased strictly as an exploratory inquiry, never assuming an open funded seat.";
  const addressee = primaryLead ? primaryLead.name : "Prof. [Faculty Name — verify from official department page]";
  const outreachSubjectAlts = [
    `Undergraduate Research Inquiry (${domainFocus}) — ${fullName}, ${s.institution || "CSE"}`,
    `Prospective ${o.season || "Summer"} Research Intern — ${fullName} (${matched.slice(0, 2).join(", ") || "Systems & AI"})`,
    `Question Regarding ${o.title} & Lab Research — ${fullName}`
  ];
  const shortEmail = [
    `[DRAFT — DO NOT SEND AUTOMATICALLY · MANUAL REVIEW REQUIRED]`,
    `Subject: ${outreachSubjectAlts[0]}`,
    ``,
    `Dear ${addressee},`,
    ``,
    `I am ${fullName}, a ${s.degree || "B.Tech"} (${s.branch || "CSE"}) student at ${s.institution || "[Institution]"}${s.graduation_year ? ` (Class of ${s.graduation_year})` : ""}. I am preparing my application for ${o.title} at ${o.organization} and wanted to politely inquire whether your group welcomes undergraduate summer interns in ${primaryLead?.research_areas || domainFocus}.`,
    ``,
    `My background includes ${matchedStr}${projects.length ? `, demonstrated in "${projects[0].title}"${projects[0].link ? ` (${projects[0].link})` : ""}` : ""}. [USER ACTION: Mention 1 specific lab theme or paper from ${primaryLead?.lab_url || o.official_url || "their official page"} that you personally read.]`,
    ``,
    `Thank you for your time. My CV is attached.`,
    `Sincerely, ${fullName}`
  ].join("\n");

  const detailedEmail = [
    `[DRAFT — DO NOT SEND AUTOMATICALLY · MANUAL REVIEW REQUIRED]`,
    `Subject: ${outreachSubjectAlts[1]}`,
    ``,
    `Dear ${addressee},`,
    ``,
    `I hope you are well. I am ${fullName}, currently in Year ${s.current_year || "N/A"} of ${degreeLine}${s.cgpa ? ` (CGPA: ${s.cgpa})` : ""}. Ahead of ${o.season || "the upcoming cycle"}, I am writing to respectfully inquire if your group${primaryLead?.department ? ` in ${primaryLead.department}` : ""} plans to host undergraduate research interns under ${o.title} or related lab initiatives.`,
    ``,
    `Why your group: My coursework (${s.coursework || "core CS/engineering"}) and interests in ${s.research_interests || domainFocus} align closely with ${primaryLead?.research_areas || domainFocus}. [USER ACTION: Insert 1–2 concise sentences citing a verified publication or project from ${primaryLead?.profile_url || primaryLead?.lab_url || o.official_url || o.organization}.]`,
    ``,
    `Relevant preparation: ${projects.length ? `I have built ${projSummary}` : `I am building grounded experience in ${matchedStr}`}${exps.length ? `, alongside work as ${exps[0].role} at ${exps[0].organization}` : ""}.`,
    ``,
    `If your schedule permits, I would be grateful to know whether you are considering external undergraduate applicants for ${o.duration || o.season || "the upcoming term"}. Thank you very much for your time.`,
    `Sincerely,`,
    `${fullName}${s.portfolio_links?.github ? `\nGitHub: ${s.portfolio_links.github}` : ""}`
  ].join("\n");

  const followUpEmails = [
    {
      timing: "Day 7–10 Post-Submission",
      subject: `Follow-up: ${o.title} — ${fullName}`,
      body: `[DRAFT — MANUAL SEND ONLY]\nDear ${addressee},\n\nI hope you are doing well. I submitted my application for ${o.title} at ${o.organization} on [Applied Date] and wanted to politely confirm all materials are complete.\n\nThank you for your time.\nSincerely,\n${fullName}`
    },
    {
      timing: "Day 14–21 Brief Polite Check-In",
      subject: `Brief Inquiry: ${o.title} (${o.organization}) — ${fullName}`,
      body: `[DRAFT — MANUAL SEND ONLY]\nDear ${addressee},\n\nFollowing up briefly regarding my inquiry/application for ${o.title}. I remain enthusiastic about contributing my skills in ${matchedStr}${projects[0]?.link ? ` (code sample: ${projects[0].link})` : ""}.\n\nBest regards,\n${fullName}`
    }
  ];

  const nocLor = {
    noc_email: `[DRAFT — SEND TO YOUR HOD / TRAINING & PLACEMENT CELL]\nSubject: Request for No Objection Certificate (NOC) / Bonafide — ${o.title} (${o.organization})\n\nRespected Sir/Madam,\n\nI am ${fullName} (${degreeLine}, Year ${s.current_year || "N/A"}). I am applying to ${o.title} at ${o.organization}${o.duration ? ` (${o.duration})` : ""} for ${o.season || "the upcoming cycle"} (Deadline: ${o.deadline || "Upcoming"}).\n\nKindly issue a No Objection Certificate / Bonafide letter verifying my enrollment${s.cgpa ? ` (CGPA: ${s.cgpa})` : ""} as required by the host portal.\n\nThanking you,\n${fullName}`,
    lor_email: `[DRAFT — SEND TO HOME FACULTY RECOMMENDER]\nSubject: Request for Letter of Recommendation — ${o.title} (Due: ${o.deadline || "Upcoming"})\n\nDear Prof. [Recommender Name],\n\nI am applying to ${o.title} at ${o.organization} (Deadline: ${o.deadline || "Upcoming"}). Would you be willing to support my application with a Letter of Recommendation?\n\nSummary for convenience:\n- Programme: ${o.title} (${o.organization})\n- Portal: ${o.official_url || "Official portal"}\n- Standing: ${degreeLine}${s.cgpa ? `, CGPA ${s.cgpa}` : ""}\n- Projects: ${projSummary}\n\nThank you for your mentorship.\nSincerely,\n${fullName}`
  };

  const outreach = {
    vacancy_note: vacancyStatusMsg,
    target_researchers: researchers.map(r => ({
      name: r.name,
      department: r.department,
      signal_status: r.signal_status,
      research_areas: r.research_areas,
      email: r.email,
      profile_url: r.profile_url || r.lab_url
    })),
    subject_alternatives: outreachSubjectAlts,
    short_email: shortEmail,
    detailed_email: detailedEmail,
    follow_up_emails: followUpEmails,
    personalization_evidence: [
      primaryLead ? `Matched faculty/lab lead: ${primaryLead.name} (${primaryLead.signal_status}) focusing on ${primaryLead.research_areas || domainFocus}.` : `No linked faculty record yet — verify specific PI on ${o.official_url || o.organization}'s official faculty directory.`,
      projects.length ? `Referenced verified project "${projects[0].title}".` : "Highlighted missing project note honestly."
    ],
    noc_email: nocLor.noc_email,
    lor_email: nocLor.lor_email
  };

  // 6. APPLICATION QUESTION ASSISTANT (Distinct intros + word limits + assessments)
  const questions = [
    {
      question: "Why do you want to join this programme and why this organization?",
      what_it_assesses: "Specific motivation, awareness of host focus, and realistic alignment.",
      relevant_evidence: [s.research_interests || domainFocus, ...(projects[0] ? [`Project: ${projects[0].title}`] : [])],
      missing_info: "Verify 1 concrete project or lab track on the official portal before final paste.",
      word_limit: 180,
      draft: `${o.organization}'s ${o.title} offers structured exposure to ${domainFocus} within a setting known for rigorous engineering and research. Building on my coursework (${s.coursework || "core computing"}) and hands-on work with ${matchedStr}${projects[0] ? ` — notably "${projects[0].title}"` : ""}, I want to deepen my methodology under experienced mentors while contributing tested implementation to ${o.department || "the host group"}. [Confirm 1 specific host theme from ${o.official_url || "official notice"}.]`,
      why_it_works: "Leads with the programme's specific domain rather than generic flattery, then pairs verifiable coursework and skills."
    },
    {
      question: "Describe your most relevant technical project or challenging engineering problem.",
      what_it_assesses: "Problem-solving ownership, technical depth, debugging, and honesty about scope.",
      relevant_evidence: projects[0] ? [projects[0].title, projects[0].tech_stack, projects[0].link].filter(Boolean) : ["Needs 1 verified project in My Profile"],
      missing_info: projects[0] ? "Add 1 measured benchmark or failure case you personally fixed." : "Add a real project in My Profile first.",
      word_limit: 200,
      draft: projects[0]
        ? `In "${projects[0].title}"${projects[0].tech_stack ? ` (${projects[0].tech_stack})` : ""}, I tackled ${projects[0].description ? projects[0].description.slice(0, 210) : "an end-to-end engineering workflow requiring structured validation"}. Breaking the system into modular stages and validating edge cases ensured reliable execution${projects[0].link ? ` (source: ${projects[0].link})` : ""}.`
        : `[PROFILE ACTION NEEDED: Add a real project you built using ${matchedStr} in My Profile. Describe what failed initially, what you changed, and what you observed.]`,
      why_it_works: "Focuses cleanly on architecture, problem decomposition, and verifiable facts without invented metrics."
    },
    {
      question: "What relevant technical skills and experience do you bring, and what do you hope to learn?",
      what_it_assesses: "Honest self-assessment, readiness to contribute from Week 1, and growth mindset.",
      relevant_evidence: [matchedStr, ...(exps[0] ? [`${exps[0].role} @ ${exps[0].organization}`] : [])],
      missing_info: missing.length ? `Explicitly note ramp-up plan for: ${missing.slice(0, 3).join(", ")}.` : "None",
      word_limit: 160,
      draft: `From Week 1, I can contribute practical development and scripting experience across ${matchedStr}${exps[0] ? `, reinforced through collaborative work as ${exps[0].role} at ${exps[0].organization}` : ""}. Through ${o.title}, I aim to strengthen my command of ${missing.length ? missing.slice(0, 3).join(", ") : `experimental evaluation in ${domainFocus}`} while learning rigorous academic research standards.`,
      why_it_works: "Separates ready-to-use capabilities from genuine learning goals, showing self-awareness."
    },
    {
      question: "What research questions or technical domains interest you most?",
      what_it_assesses: "Intellectual direction and coherence with the host department.",
      relevant_evidence: [s.research_interests || s.technical_interests || domainFocus, s.coursework || ""].filter(Boolean),
      missing_info: s.research_interests ? "None" : "Clarify 2–3 research interests in My Profile.",
      word_limit: 150,
      draft: `My technical curiosity centers on ${s.research_interests || s.technical_interests || domainFocus}—specifically how reliable software engineering and empirical evaluation combine to solve practical systems/research problems. Exploring ${projects[1]?.title || projects[0]?.title || s.coursework || matchedStr} motivated me to investigate open problems in ${domainFocus} further at ${o.organization}.`,
      why_it_works: "Connects stated curiosity directly to concrete exploration the candidate already performed."
    }
  ];

  // 7. SKILL GAP ANALYZER (5 required categories)
  const rawSkills = [...new Set([
    ...matched.map(sk => ({ sk, cat: "ALREADY_DEMONSTRATED" })),
    ...related.map(sk => ({ sk, cat: "NEEDS_REVISION" })),
    ...missing.map((sk, idx) => ({ sk, cat: idx < 2 ? "MAJOR_MISSING_REQUIREMENT" : "NEEDS_PRACTICAL_EXPERIENCE" }))
  ])];
  if (rawSkills.length === 0 && s.skills) {
    s.skills.split(",").map(x => x.trim()).filter(Boolean).slice(0, 4).forEach(sk => rawSkills.push({ sk, cat: "ALREADY_DEMONSTRATED" }));
  }

  const gaps = rawSkills.map(({ sk, cat }) => {
    const isDemo = cat === "ALREADY_DEMONSTRATED";
    const isRev = cat === "NEEDS_REVISION";
    const reqProf = isDemo || cat === "MAJOR_MISSING_REQUIREMENT" ? "Intermediate Working Proficiency" : "Foundational Familiarity";
    const curProf = isDemo
      ? `Demonstrated in profile${projects.some(p => (`${p.title} ${p.tech_stack} ${p.description}`).toLowerCase().includes(sk.toLowerCase())) ? " & project stack" : ""}`
      : (isRev ? "Adjacent/transferable skill present; needs targeted revision" : "Not demonstrated in profile");
    return {
      skill: sk,
      category: cat,
      required_proficiency: reqProf,
      current_proficiency: curProf,
      evidence_supporting: isDemo
        ? `Listed in verified skills/projects (${fullName})`
        : (isRev ? `Related skills observed (${matchedStr})` : `Mentioned in opportunity call; absent from saved profile keywords`),
      gap_severity: cat === "MAJOR_MISSING_REQUIREMENT" ? "HIGH" : (isDemo ? "LOW" : "MEDIUM"),
      why_it_matters: isDemo ? `Core anchor strength for ${o.title}.` : `Expected or beneficial for ${o.title} tasks at ${o.organization}.`,
      priority: cat === "MAJOR_MISSING_REQUIREMENT" ? 1 : (cat === "NEEDS_PRACTICAL_EXPERIENCE" ? 2 : 3),
      learning_sequence: isDemo
        ? [`Review ${sk} best practices & benchmark edge cases`, "Prepare 2-minute explanation of your usage in interviews"]
        : [`Read official ${sk} quickstart & core concepts`, `Build a minimal reproducible exercise applying ${sk} to ${domainFocus}`, "Document tests and trade-offs"],
      official_resources: [`Official documentation & tutorial for ${sk}`, `Department / call guidelines at ${o.official_url || o.organization}`],
      practical_exercises: [`Write and test one small 100–200 line script/module using ${sk}.`],
      mini_project: isDemo ? `Add a unit-test/benchmark badge to your ${sk} repo.` : `Mini prototype combining ${sk} with ${matched[0] || "your strongest skill"}.`,
      completion_criteria: `Working tested example committed to GitHub + able to explain core trade-offs cleanly.`,
      estimated_time: isDemo ? "1–2 hours review" : "4–8 hours focused practice",
      action: isDemo
        ? `Demonstrated: sharpen interview talking points and benchmark evidence for ${sk}.`
        : `Not demonstrated in profile: follow the ${sk} official docs and build one small tested example (4–8 hrs).`
    };
  });

  // 8. DEADLINE-AWARE DAILY ROADMAP
  let roadmap = [];
  if (c.roadmap_mode === "deadline_passed") {
    roadmap = [
      {
        day: "Immediate Check",
        date: c.today,
        priority: "HIGH",
        estimated_hours: `${Math.min(2, c.hours_per_day)}h`,
        title: `Verify Whether ${o.deadline} Deadline Extended or Closed`,
        detail: `Recorded deadline (${o.deadline}) is on or before ${c.today}. Confirm on ${o.official_url || o.organization} before investing full prep hours.`,
        tasks: [`Inspect ${o.official_url || o.organization} for updated cycle dates`, "If closed, archive or pivot prep materials to the next open call"],
        learning_resources: [o.official_url || "Official portal"],
        expected_deliverable: "Confirmed open/closed status",
        completion_criteria: "Portal status verified directly",
        dependencies: [],
        done: false
      }
    ];
  } else {
    const totalDays = c.roadmap_mode === "emergency"
      ? Math.max(1, c.days_remaining)
      : Math.min(14, c.days_remaining && c.days_remaining > 0 ? c.days_remaining : 10);
    const hrs = `${c.hours_per_day}h`;

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = c.today ? addDaysYmd(c.today, d - 1) : "";
      let title, tasks, deliverable, priority = "MEDIUM";
      if (d === 1) {
        priority = "HIGH";
        title = "Audit Eligibility, Official Portal & Required Documents";
        tasks = [`Verify ${m.eligibility?.status || "eligibility"} and exact portal requirements on ${o.official_url || o.organization}`, "Confirm NOC / LOR / transcript turnaround time with college office"];
        deliverable = "Verified requirement & document checklist";
      } else if (d === totalDays) {
        priority = "HIGH";
        title = "Final Proofreading, PDF Export & Human Portal Submission";
        tasks = ["Verify all dates, factual metrics, and file formats", "Submit manually on official portal & record APPLIED confirmation in Tracker"];
        deliverable = "Completed official submission & follow-up reminder";
      } else if (c.roadmap_mode === "emergency") {
        priority = "HIGH";
        title = d === 2 ? `CV Tailoring & Top Project Framing (${projects[0]?.title || "Core Stack"})`
          : d === 3 ? "SOP, Short Portal Answers & Outreach Drafts"
          : `Gap Check (${missing[0] || domainFocus}) & Document Collection`;
        tasks = [
          d === 2 ? "Apply Resume Tailoring diffs and check ATS keywords" : "Review and personalize SOP / portal answers without placeholders",
          "Chase pending NOC/LOR or transcript scans"
        ];
        deliverable = d === 2 ? "Tailored 1-page CV PDF" : "Reviewed drafts & ready documents";
      } else if (d <= 3) {
        priority = "HIGH";
        title = d === 2 ? `CV Audit & Bullet Rewrites (${projects[0]?.title || matchedStr})` : "Read Official Lab Themes & Shortlist Outreach Targets";
        tasks = d === 2
          ? ["Apply factual bullet edits from Resume Tailoring tool", "Verify every repo link in portfolio"]
          : [`Study ${o.department || o.organization} pages & researchers`, "Select 1–2 genuine alignment points for SOP & Outreach"];
        deliverable = d === 2 ? "Updated tailored CV" : "Grounded lab/theme notes";
      } else if (d <= Math.ceil(totalDays * 0.65)) {
        title = `Skill-Gap Sprint & Mini-Proof: ${missing[(d - 4) % Math.max(1, missing.length)] || domainFocus}`;
        tasks = missing.length
          ? [`Follow learning sequence for ${missing[(d - 4) % missing.length]}`, "Commit reproducible example or notes"]
          : [`Deepen benchmark & methodology preparation for ${domainFocus}`, "Draft proposal experimental controls"];
        deliverable = "Tested code/note artifact demonstrating readiness";
      } else if (d <= totalDays - 2) {
        priority = "HIGH";
        title = d === totalDays - 2 ? "Polish Research Proposal & Portal Answers" : "Draft & Refine SOP + NOC/LOR Requests";
        tasks = d === totalDays - 2
          ? ["Check word limits on all Application Question Assistant drafts", "Review 15-section proposal feasibility"]
          : ["Customize SOP tone and remove all [USER ACTION] brackets", "Send NOC/LOR requests manually if needed"];
        deliverable = "Reviewed SOP, Pitch & Portal Answers";
      } else {
        priority = "HIGH";
        title = "Mock Interview Q&A + Pre-Submission Audit";
        tasks = ["Practice 90-second explanations of top verified projects", "Verify zero unsupported claims and run checklist"];
        deliverable = "Submission-ready application packet";
      }

      roadmap.push({
        day: `Day ${d}`,
        date: dateStr,
        priority,
        estimated_hours: hrs,
        title,
        detail: `${tasks.join(". ")}. Deliverable: ${deliverable}.`,
        tasks,
        learning_resources: [o.official_url || o.organization].filter(Boolean),
        expected_deliverable: deliverable,
        completion_criteria: `${deliverable} reviewed and saved`,
        dependencies: d > 1 ? [`Day ${d - 1}`] : [],
        done: false,
        step: d,
        phase: title,
        task: tasks.join("; "),
        status: "pending"
      });
    }
  }

  // 9. DOCUMENT CHECKLIST (Classified strictly against requirements)
  const hasTranscriptMention = /transcript|marksheet|grade\s*sheet/i.test(oppTextLower);
  const hasSopMention = /statement of purpose|\bsop\b|motivation letter|cover letter/i.test(oppTextLower);
  const hasLorMention = /letter of recommendation|\blor\b|referee|recommendation/i.test(oppTextLower);
  const hasNocMention = /\bnoc\b|no objection|bonafide/i.test(oppTextLower);
  const hasPropMention = /proposal|research plan|write-up/i.test(oppTextLower);

  const checklist = [
    {
      id: "chk-cv",
      item: "Tailored Academic Resume / CV (1–2 pages)",
      classification: "REQUIRED",
      why_needed: "Standard primary screening document across research and industry internships.",
      who_provides: "Self-prepared",
      how_to_prepare: "Use Resume Tailoring edits, put Education & matched projects up top, export PDF.",
      expected_format: "PDF",
      template_available: true,
      template_hint: "Resume Tailoring tab",
      student_supplied: Boolean(s.resume_uploaded_at || projects.length > 0),
      remaining_actions: "Apply opportunity-specific bullet rewrites and verify repo links.",
      done: false
    },
    {
      id: "chk-sop",
      item: "Statement of Purpose / Motivation Letter",
      classification: hasSopMention ? "REQUIRED" : "CONDITIONAL",
      why_needed: hasSopMention ? "Requested in official notice text." : "Frequently requested on portals or attached for faculty outreach — verify exact prompt.",
      who_provides: "Self-prepared",
      how_to_prepare: "Personalize SOP & Motivation Letter draft with verified lab/programme references.",
      expected_format: "PDF or portal text box",
      template_available: true,
      template_hint: "SOP & Motivation Letter tab",
      student_supplied: false,
      remaining_actions: "Replace [USER ACTION] bracket and check portal word cap.",
      done: false
    },
    {
      id: "chk-transcript",
      item: "Academic Transcript / Latest Grade Sheet",
      classification: hasTranscriptMention ? "REQUIRED" : "CONDITIONAL",
      why_needed: hasTranscriptMention ? "Mentioned in official requirements." : "May be required if portal asks for GPA/coursework proof.",
      who_provides: `${s.institution || "Home University"} Examination / Academic Cell`,
      how_to_prepare: "Download consolidated semester grade cards or request official provisional PDF.",
      expected_format: "PDF",
      template_available: false,
      template_hint: "",
      student_supplied: false,
      remaining_actions: "Download/merge semesters and confirm legibility.",
      done: false
    },
    {
      id: "chk-proposal",
      item: "Research Proposal / Short Project Pitch",
      classification: hasPropMention ? "REQUIRED" : "OPTIONAL",
      why_needed: hasPropMention ? "Requested in programme notice." : "Helpful when emailing faculty or answering project-interest prompts.",
      who_provides: "Self-prepared",
      how_to_prepare: "Refine the 15-section Research Proposal tab to match lab scope.",
      expected_format: "PDF (1 page) or outreach summary",
      template_available: true,
      template_hint: "Research Proposal tab",
      student_supplied: false,
      remaining_actions: "Confirm scope with mentor/official page.",
      done: false
    },
    {
      id: "chk-portfolio",
      item: "GitHub / Portfolio Verification",
      classification: "OPTIONAL",
      why_needed: "Provides live proof of code quality and reproducibility for technical evaluators.",
      who_provides: "Self-maintained",
      how_to_prepare: "Ensure pinned repositories have clean READMEs and no broken links.",
      expected_format: "Public HTTPS URL",
      template_available: false,
      template_hint: "",
      student_supplied: Boolean(s.portfolio_links?.github || s.portfolio_links?.website),
      remaining_actions: s.portfolio_links?.github ? `Verify pinned repos at ${s.portfolio_links.github}` : "Add GitHub/portfolio URL in My Profile.",
      done: false
    },
    {
      id: "chk-lor",
      item: "Letters of Recommendation (LOR) / Referee Contacts",
      classification: hasLorMention ? "REQUIRED" : "UNKNOWN",
      why_needed: hasLorMention ? "Referenced in official guidelines." : "Requirement not verified from extracted call text — check official portal early.",
      who_provides: "Home university faculty / project supervisors",
      how_to_prepare: "Use LOR email template in Professor Outreach tab at least 10 days before deadline.",
      expected_format: "Portal email link or signed letterhead PDF",
      template_available: true,
      template_hint: "Professor Outreach -> LOR Draft",
      student_supplied: false,
      remaining_actions: "Check portal for number of referees required.",
      done: false
    },
    {
      id: "chk-noc",
      item: "No Objection Certificate (NOC) / Bonafide Certificate",
      classification: hasNocMention ? "REQUIRED" : "CONDITIONAL",
      why_needed: "Commonly required by Indian IIT/NIT/Govt internship portals to confirm active student enrollment.",
      who_provides: `${s.institution || "Home University"} HOD / Dean / T&P Cell`,
      how_to_prepare: "Customize NOC draft in Professor Outreach tab and submit to department office early.",
      expected_format: "Signed & stamped PDF",
      template_available: true,
      template_hint: "Professor Outreach -> NOC Draft",
      student_supplied: false,
      remaining_actions: "Confirm whether NOC is needed at application time or post-selection.",
      done: false
    }
  ];

  if (o.is_international) {
    checklist.push({
      id: "chk-visa",
      item: "Valid Passport & Visa / Invitation Documentation",
      classification: o.work_mode === "REMOTE" ? "OPTIONAL" : "REQUIRED",
      why_needed: "Mandatory for international on-site fellowships and embassy visa processing.",
      who_provides: "Government Passport Authority / Host Institution Invitation Office",
      how_to_prepare: "Confirm passport expiry (> 6 months past return date) and host visa letter timeline.",
      expected_format: "Passport scan + invitation letter",
      template_available: false,
      template_hint: "",
      student_supplied: false,
      remaining_actions: "Check passport validity and review host visa policy.",
      done: false
    });
  }

  return {
    tool_payloads: {
      brief,
      resume,
      sop,
      pitch: pitchObj,
      outreach,
      questions,
      gaps,
      roadmap,
      checklist
    },
    brief,
    resumeSuggestions: resume.summary_bullets,
    resumeDiffs: resume.bullet_edits.map(b => ({
      section: b.section,
      item_title: b.item_title,
      before: b.original_bullet,
      after: b.suggested_bullet,
      keywords_targeted: b.requirement_addressed,
      note: `${b.reason_for_change} (${b.evidence_needed})`
    })),
    sopDraft: sop.full_draft,
    projectPitch: pitchObj.editable_summary,
    portalAnswers: questions.map(q => ({ question: q.question, draft: q.draft, word_limit: q.word_limit, what_it_assesses: q.what_it_assesses })),
    outreachDraft: outreach.detailed_email,
    followUpDrafts: outreach.follow_up_emails,
    nocLorDrafts: { noc_email: outreach.noc_email, lor_email: outreach.lor_email },
    interviewPrep: {
      organization_briefing: `${brief.organization_overview} · Deadline: ${brief.deadline} · Funding: ${brief.funding_label} · Eligibility: ${brief.eligibility_status}.`,
      technical_topics: [...new Set([...matched, ...missing])].slice(0, 8),
      technical_questions: [
        projects[0]
          ? `Walk through the architecture, design trade-offs, and validation of "${projects[0].title}".`
          : `Explain a concrete technical workflow using ${matchedStr}.`,
        `How do your skills in ${matchedStr} apply to ${domainFocus}'s work at ${o.organization}?`,
        missing.length
          ? `This role lists ${missing.slice(0, 3).join(", ")} — what core concepts do you already know and how are you closing the gap?`
          : "How do you benchmark results and catch edge-case regressions in your implementations?",
        `Why ${o.organization} and why ${o.title} for ${o.season || "this cycle"}?`
      ],
      research_questions: [
        `How would you scope an ${o.duration || "8–10 week"} milestone in ${domainFocus}?`,
        `When reviewing baseline methods in ${s.research_interests || domainFocus}, how do you design an ablation or evaluation check?`,
        `What measurable metrics would distinguish a solid prototype from a noisy result in ${o.title}?`
      ],
      project_explanation_prompts: projects.length
        ? projects.slice(0, 3).map(p => ({
            project: p.title,
            prompt: `In 90 seconds, explain the problem, your exact code/engineering contribution (${p.tech_stack || matchedStr}), and observed outcome in "${p.title}".`
          }))
        : [{ project: "Verified Coursework", prompt: `Walk through a concrete system or assignment using ${matchedStr} (${s.coursework || "core coursework"}).` }],
      questions_to_ask: [
        `What codebase, dataset, or experimental baseline would an intern start from in Weeks 1–2?`,
        `How are weekly research check-ins structured between the PI, scholars, and interns?`,
        `Are strong summer projects eligible for extended remote collaboration or technical report co-authorship?`
      ]
    },
    roadmap,
    checklist: checklist.map(cItem => ({
      id: cItem.id,
      item: cItem.item,
      classification: cItem.classification,
      done: false
    })),
    skillGapPlan: gaps.map(g => ({ skill: g.skill, category: g.category, action: g.action, estimated_time: g.estimated_time }))
  };
}

function validateToolSection(sectionName, data, ctx) {
  const issues = [];
  if (!data || typeof data !== "object") {
    return { valid: false, issues: ["Response is not a JSON object"], unsupported_flags: [] };
  }

  if (sectionName === "brief") {
    if (!data.executive_summary || String(data.executive_summary).length < 30) issues.push("executive_summary missing/short");
    if (!data.recommended_strategy) issues.push("recommended_strategy missing");
  } else if (sectionName === "resume") {
    if (!data.diagnosis || !data.diagnosis.overall_relevance) issues.push("diagnosis.overall_relevance missing");
    if (!Array.isArray(data.bullet_edits) || data.bullet_edits.length === 0) issues.push("bullet_edits empty");
  } else if (sectionName === "sop") {
    if (!data.full_draft || String(data.full_draft).length < 120) issues.push("full_draft too short");
    if (!data.short_draft || String(data.short_draft).length < 60) issues.push("short_draft missing");
  } else if (sectionName === "pitch") {
    if (!data.proposed_title || !data.problem_statement || !data.methodology) issues.push("core proposal sections missing");
  } else if (sectionName === "outreach") {
    if (!data.short_email || !data.detailed_email) issues.push("outreach email drafts missing");
  } else if (sectionName === "questions") {
    const arr = Array.isArray(data) ? data : data.questions;
    if (!Array.isArray(arr) || arr.length < 2) issues.push("need at least 2 structured question answers");
    else {
      for (const q of arr) {
        const limit = Number(q.word_limit);
        const tol = Math.max(5, Math.round(limit * 0.15));
        if (limit > 0 && wordCount(q.draft) > limit + tol) {
          issues.push(`Draft for "${q.question}" exceeds word limit (${wordCount(q.draft)} > ${limit})`);
        }
      }
    }
  } else if (sectionName === "gaps") {
    const arr = Array.isArray(data) ? data : data.skills;
    if (!Array.isArray(arr) || arr.length === 0) issues.push("skills assessment array empty");
  } else if (sectionName === "roadmap") {
    const arr = Array.isArray(data) ? data : data.days;
    if (!Array.isArray(arr) || arr.length === 0) issues.push("roadmap days array empty");
    else if (ctx.constraints.deadline && ctx.constraints.days_remaining > 0) {
      for (const day of arr) {
        if (day.date && /^\d{4}-\d{2}-\d{2}$/.test(day.date) && day.date > ctx.constraints.deadline) {
          issues.push(`Roadmap day ${day.date} exceeds deadline ${ctx.constraints.deadline}`);
        }
      }
    }
  } else if (sectionName === "checklist") {
    const arr = Array.isArray(data) ? data : data.items;
    if (!Array.isArray(arr) || arr.length < 3) issues.push("checklist items insufficient");
  }

  const grounding = detectUnsupportedClaims(data, ctx);
  return {
    valid: issues.length === 0,
    issues,
    unsupported_flags: grounding.warnings
  };
}

function buildSectionPrompt(sectionName, ctx) {
  const bundle = toPromptBundle(
    ctx,
    ["brief", "resume", "gaps"].includes(sectionName)
      ? "brief_resume_gaps"
      : (["sop", "pitch", "questions"].includes(sectionName) ? "sop_pitch_questions" : "all")
  );

  const honestyRules = `
STRICT HONESTY & PERSONALIZATION RULES:
- Ground every recommendation in the supplied Student Profile, Projects, Experiences, Publications, Coursework, and Opportunity Evidence.
- NEVER invent projects, metrics, CGPA values (especially if student.cgpa is null), publications, awards, or claim the student read unverified papers.
- Cite actual opportunity title "${ctx.opportunity.title}" and organization "${ctx.opportunity.organization}". Avoid generic filler.
- Return STRICT valid JSON only (no markdown fences).`;

  if (sectionName === "brief") {
    return `${honestyRules}
Generate a comprehensive Opportunity Brief for the student applying to "${ctx.opportunity.title}".
Return JSON with keys:
{
  "executive_summary": "3-4 sentence deeply specific synthesis linking this call and student",
  "what_project_involves": "...",
  "organization_overview": "...",
  "research_themes": ["..."],
  "responsibilities": ["..."],
  "eligibility_breakdown": { "status": "${ctx.match.eligibility?.status || "INSUFFICIENT_INFORMATION"}", "reasons": [], "criteria_summary": "...", "unknown_criteria": [] },
  "skills_breakdown": { "required": [], "preferred": [], "matched": [], "missing": [] },
  "funding_breakdown": { "tier": "...", "stipend": "...", "components": [] },
  "deadline_and_procedure": "...",
  "student_strengths": ["..."],
  "student_gaps": ["..."],
  "risks_and_unknowns": ["..."],
  "recommended_strategy": "...",
  "preparation_priorities": ["..."],
  "evidence_distinction": { "verified_facts": [], "inferred_analysis": [], "missing_information": [] }
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "resume") {
    return `${honestyRules}
Generate a detailed Resume Tailoring analysis grounded ONLY in real student projects/experiences (if projects=[], recommend projects to build; do not invent past projects).
Return JSON:
{
  "diagnosis": { "overall_relevance": "...", "relevant_strengths": [], "missing_evidence": [], "weak_or_irrelevant": [], "formatting_issues": [], "missing_keywords": [] },
  "section_review": { "education": "...", "skills": "...", "projects": "...", "experience": "...", "research": "...", "publications": "...", "certifications": "..." },
  "bullet_edits": [{ "section": "Projects|Experience", "item_title": "...", "original_bullet": "...", "suggested_bullet": "...", "reason_for_change": "...", "requirement_addressed": "...", "evidence_needed": "..." }],
  "missing_evidence_plan": [{ "what_is_absent": "...", "why_it_matters": "...", "how_to_demonstrate": "..." }],
  "recommended_structure": ["..."],
  "ats_keywords": { "matched": [], "add_naturally": [] },
  "action_checklist": ["..."]
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "sop") {
    return `${honestyRules}
Write a personalized, authentic Statement of Purpose / Motivation Letter draft (full + short + tone variants) citing real student projects/coursework and marking unverified specifics with [USER ACTION]. Never use empty clichés like "passionate about technology" without immediate evidence.
Return JSON:
{
  "full_draft": "multi-paragraph academic letter",
  "short_draft": "concise ~150-180 word version",
  "tone_variants": { "academic_formal": "...", "concise_direct": "..." },
  "missing_info_checklist": ["..."],
  "personalization_choices": ["..."]
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "pitch") {
    return `${honestyRules}
Create a realistic undergraduate-scoped 15-part Research Proposal / Project Pitch tailored to "${ctx.opportunity.title}" (${ctx.opportunity.duration || "summer duration"}). Do not invent citations or papers.
Return JSON:
{
  "proposed_title": "...", "background_context": "...", "problem_statement": "...", "research_gap": "...",
  "objectives": [], "research_questions": [], "literature_and_references": [],
  "methodology": "...", "tools_and_technologies": [], "expected_deliverables": [],
  "evaluation_criteria": [], "timeline": [], "feasibility_assessment": "...",
  "risks_and_limitations": [], "potential_contribution": "...", "editable_summary": "coherent 2-3 paragraph editable text"
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "outreach") {
    return `${honestyRules}
Generate individualized Professor/Coordinator Outreach drafts (NEVER auto-send; if has_confirmed_faculty_vacancy=false, phrase strictly as inquiry rather than assuming an open position).
Return JSON:
{
  "vacancy_note": "...",
  "subject_alternatives": ["3 distinct specific subjects"],
  "short_email": "concise 100-130 word email",
  "detailed_email": "160-210 word personalized inquiry email",
  "follow_up_emails": [{ "timing": "...", "subject": "...", "body": "..." }],
  "personalization_evidence": ["..."]
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "questions") {
    return `${honestyRules}
Generate structured portal answers for 5-6 high-impact internship questions (varying every opening sentence and strictly staying under word_limit!).
Return JSON:
{
  "questions": [
    { "question": "...", "what_it_assesses": "...", "relevant_evidence": [], "missing_info": "...", "word_limit": 160, "draft": "...", "why_it_works": "..." }
  ]
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "gaps") {
    return `${honestyRules}
Categorize relevant opportunity & student skills using ONLY these categories: ALREADY_DEMONSTRATED, NEEDS_REVISION, NEEDS_PRACTICAL_EXPERIENCE, MAJOR_MISSING_REQUIREMENT, OPTIONAL_ADVANTAGE. Do not claim absent skills mean zero ability — say "Not demonstrated in profile".
Return JSON:
{
  "skills": [
    { "skill": "...", "category": "...", "required_proficiency": "...", "current_proficiency": "...", "evidence_supporting": "...", "gap_severity": "LOW|MEDIUM|HIGH", "why_it_matters": "...", "priority": 1, "learning_sequence": [], "official_resources": [], "practical_exercises": [], "mini_project": "...", "completion_criteria": "...", "estimated_time": "..." }
  ]
}
Context: ${JSON.stringify(bundle)}`;
  }

  if (sectionName === "roadmap") {
    return `${honestyRules}
Build a daily preparation roadmap using days_remaining=${ctx.constraints.days_remaining}, hours_per_day=${ctx.constraints.hours_per_day}, deadline="${ctx.constraints.deadline}". Never schedule any date past "${ctx.constraints.deadline || "N/A"}". If <7 days, build compressed emergency plan; otherwise build up to 14 structured days.
Return JSON:
{
  "days": [
    { "day": "Day 1", "date": "YYYY-MM-DD", "priority": "HIGH|MEDIUM", "estimated_hours": "2h", "title": "...", "tasks": [], "learning_resources": [], "expected_deliverable": "...", "completion_criteria": "...", "dependencies": [] }
  ]
}
Context: ${JSON.stringify(bundle)}`;
  }

  return `${honestyRules}
Classify application documents using ONLY classification: REQUIRED, OPTIONAL, CONDITIONAL, UNKNOWN (never mark mandatory unless supported by requirements).
Return JSON:
{
  "items": [
    { "id": "chk-...", "item": "...", "classification": "REQUIRED|OPTIONAL|CONDITIONAL|UNKNOWN", "why_needed": "...", "who_provides": "...", "how_to_prepare": "...", "expected_format": "...", "template_available": true, "template_hint": "...", "student_supplied": false, "remaining_actions": "..." }
  ]
}
Context: ${JSON.stringify(bundle)}`;
}

module.exports = {
  buildDetailedFallbacks,
  validateToolSection,
  buildSectionPrompt,
  wordCount
};
