/**
 * Shared Personalization Context & Fact-Grounding Validator for Application Studio.
 * Supplies compact, structured student, opportunity, organization/research, and constraint
 * context to every Application Studio tool without fabricating missing data.
 */

const crypto = require("crypto");
const { calculateMatchScore } = require("./matcher");

function getLocalToday(timeZone = "Asia/Kolkata") {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  } catch {
    return new Date().toISOString().split("T")[0];
  }
}

function diffDaysYmd(fromYmd, toYmd) {
  if (!fromYmd || !toYmd || !/^\d{4}-\d{2}-\d{2}$/.test(toYmd)) return null;
  const a = new Date(`${fromYmd}T00:00:00Z`).getTime();
  const b = new Date(`${toYmd}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.ceil((b - a) / (24 * 60 * 60 * 1000));
}

function parsePortfolioLinks(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

function buildPersonalizationContext(db, opportunityId, options = {}) {
  const opp = db.prepare("SELECT * FROM opportunities WHERE id = ?").get(Number(opportunityId));
  if (!opp) throw new Error("Opportunity not found");

  const baseProfile = db.prepare("SELECT * FROM profile WHERE id = 1").get() || {};
  const projects = db.prepare("SELECT * FROM profile_projects WHERE profile_id = 1 ORDER BY id DESC").all();
  const experiences = db.prepare("SELECT * FROM profile_experiences WHERE profile_id = 1 ORDER BY id DESC").all();
  const publications = db.prepare("SELECT * FROM profile_publications WHERE profile_id = 1 ORDER BY id DESC").all();
  const education = db.prepare("SELECT * FROM profile_education WHERE profile_id = 1 ORDER BY id DESC").all();

  const fundingRows = db.prepare("SELECT * FROM opportunity_funding WHERE opportunity_id = ?").all(opp.id);
  const evidence = db.prepare("SELECT field_name, snippet, source_url FROM opportunity_evidence WHERE opportunity_id = ?").all(opp.id);
  const orgRow = db.prepare("SELECT * FROM organizations WHERE LOWER(name) = LOWER(?) LIMIT 1").get(opp.organization || "") || null;
  const applicationRow = db.prepare("SELECT * FROM applications WHERE opportunity_id = ? LIMIT 1").get(opp.id) || null;

  let researchers = db.prepare(`
    SELECT r.*, ro.relationship_type, ro.evidence_snippet
    FROM researcher_opportunities ro
    JOIN researchers r ON ro.researcher_id = r.id
    WHERE ro.opportunity_id = ?
    ORDER BY CASE WHEN r.signal_status='CONFIRMED_OPEN' THEN 0 WHEN r.signal_status='POTENTIAL_OPENING' THEN 1 ELSE 2 END, r.id DESC
    LIMIT 8
  `).all(opp.id);

  if (researchers.length === 0 && opp.organization) {
    researchers = db.prepare(`
      SELECT *, 'SAME_ORG_LEAD' AS relationship_type, recruitment_evidence AS evidence_snippet
      FROM researchers
      WHERE LOWER(organization) = LOWER(?)
      ORDER BY CASE WHEN signal_status='CONFIRMED_OPEN' THEN 0 WHEN signal_status='POTENTIAL_OPENING' THEN 1 ELSE 2 END, id DESC
      LIMIT 6
    `).all(opp.organization);
  }

  const portfolioLinks = parsePortfolioLinks(baseProfile.portfolio_links);
  const enrichedProfile = {
    ...baseProfile,
    portfolio_links: portfolioLinks,
    projects,
    experiences,
    publications,
    education
  };

  const match = calculateMatchScore(enrichedProfile, { ...opp, funding_components: fundingRows });

  // Student constraints & deadline awareness
  const today = options.today || getLocalToday(baseProfile.timezone || "Asia/Kolkata");
  const rawConstraints = options.constraints || {};
  const hoursPerDay = Math.min(12, Math.max(0.5, Number(rawConstraints.hours_per_day) || 2));
  const deadlineYmd = rawConstraints.deadline_override || (opp.deadline && /^\d{4}-\d{2}-\d{2}$/.test(opp.deadline) ? opp.deadline : "");
  const daysRemaining = diffDaysYmd(today, deadlineYmd);

  let roadmapMode = "standard";
  if (daysRemaining !== null && daysRemaining <= 0) roadmapMode = "deadline_passed";
  else if (daysRemaining !== null && daysRemaining < 7) roadmapMode = "emergency";
  else if (daysRemaining !== null && daysRemaining > 14) roadmapMode = "extended";

  const studentMissing = [];
  if (!baseProfile.name || baseProfile.name === "Student Researcher") studentMissing.push("Full student name");
  if (!baseProfile.institution) studentMissing.push("Home university / institution");
  if (!baseProfile.skills || !baseProfile.skills.trim()) studentMissing.push("Technical skills list");
  if (!baseProfile.research_interests || !baseProfile.research_interests.trim()) studentMissing.push("Research interests");
  if (!baseProfile.coursework) studentMissing.push("Relevant coursework");
  if (baseProfile.cgpa === null || baseProfile.cgpa === undefined || baseProfile.cgpa === "") studentMissing.push("CGPA / CPI (if required by portal)");
  if (projects.length === 0) studentMissing.push("At least 1 verified project");
  if (!portfolioLinks.github && !portfolioLinks.website) studentMissing.push("GitHub / portfolio URL");

  const oppMissing = [];
  if (!opp.deadline) oppMissing.push("Official application deadline");
  if (!opp.description || opp.description.length < 40) oppMissing.push("Detailed project/role description");
  if (!opp.skills_required) oppMissing.push("Explicit required technical skills");
  if (!opp.eligibility) oppMissing.push("Explicit degree/branch/nationality eligibility criteria");
  if (!opp.official_url && !opp.application_url) oppMissing.push("Direct official application portal URL");

  const profilePresent = [
    baseProfile.degree ? "Degree/Branch" : null,
    baseProfile.institution ? "Institution" : null,
    baseProfile.skills ? "Skills" : null,
    baseProfile.coursework ? "Coursework" : null,
    baseProfile.research_interests ? "Research interests" : null,
    projects.length ? `Projects (${projects.length})` : null,
    experiences.length ? `Experiences (${experiences.length})` : null,
    publications.length ? `Publications (${publications.length})` : null
  ].filter(Boolean);

  const profileVersion = crypto
    .createHash("sha256")
    .update(JSON.stringify({
      updated_at: baseProfile.updated_at,
      name: baseProfile.name,
      degree: baseProfile.degree,
      branch: baseProfile.branch,
      institution: baseProfile.institution,
      cgpa: baseProfile.cgpa,
      skills: baseProfile.skills,
      coursework: baseProfile.coursework,
      research_interests: baseProfile.research_interests,
      projCount: projects.length,
      expCount: experiences.length,
      pubCount: publications.length
    }))
    .digest("hex")
    .slice(0, 12);

  const opportunityVersion = crypto
    .createHash("sha256")
    .update(JSON.stringify({
      last_verified_at: opp.last_verified_at,
      deadline: opp.deadline,
      title: opp.title,
      description: (opp.description || "").slice(0, 200),
      skills_required: opp.skills_required
    }))
    .digest("hex")
    .slice(0, 12);

  return {
    student: {
      name: baseProfile.name || "Candidate",
      degree: baseProfile.degree || "",
      branch: baseProfile.branch || "",
      institution: baseProfile.institution || "",
      country: baseProfile.country || "",
      current_year: baseProfile.current_year || null,
      graduation_year: baseProfile.graduation_year || null,
      cgpa: baseProfile.cgpa !== undefined ? baseProfile.cgpa : null,
      email: baseProfile.email || "",
      bio: baseProfile.bio || "",
      skills: baseProfile.skills || "",
      languages: baseProfile.languages || "",
      coursework: baseProfile.coursework || "",
      technical_interests: baseProfile.technical_interests || "",
      research_interests: baseProfile.research_interests || "",
      preferred_locations: baseProfile.preferred_locations || "",
      target_season: baseProfile.target_season || "",
      funding_preference: baseProfile.funding_preference || "PRIORITIZE_PAID",
      preferred_duration: baseProfile.preferred_duration || "",
      availability: baseProfile.availability || "",
      preferences: baseProfile.preferences || "",
      portfolio_links: portfolioLinks,
      projects: projects.slice(0, 8),
      experiences: experiences.slice(0, 6),
      publications: publications.slice(0, 6),
      education: education.slice(0, 5),
      resume_uploaded_at: baseProfile.resume_uploaded_at || null
    },
    opportunity: {
      id: opp.id,
      title: opp.title,
      organization: opp.organization,
      department: opp.department || "",
      laboratory: opp.laboratory || "",
      category: opp.category || "RESEARCH_INTERNSHIP",
      location: opp.location || "",
      country: opp.country || "",
      region: opp.region || "",
      work_mode: opp.work_mode || "ON_SITE",
      season: opp.season || "",
      is_international: Boolean(opp.is_international),
      funding: opp.funding || "UNKNOWN",
      funding_classification: opp.funding_classification || "UNKNOWN",
      stipend_amount: opp.stipend_amount || "",
      duration: opp.duration || "",
      deadline: opp.deadline || "",
      is_predicted_date: Boolean(opp.is_predicted_date),
      official_url: opp.official_url || "",
      application_url: opp.application_url || "",
      application_procedure: opp.application_procedure || "",
      description: opp.description || "",
      eligibility: opp.eligibility || "",
      degree_requirements: opp.degree_requirements || "",
      branch_requirements: opp.branch_requirements || "",
      year_requirements: opp.year_requirements || "",
      cgpa_requirements: opp.cgpa_requirements || "",
      skills_required: opp.skills_required || "",
      nationality_restrictions: opp.nationality_restrictions || "",
      language_requirements: opp.language_requirements || "",
      visa_support: opp.visa_support || "",
      application_status: opp.application_status || "UNKNOWN",
      verification_status: opp.verification_status || "UNVERIFIED",
      last_verified_at: opp.last_verified_at || "",
      funding_components: fundingRows,
      evidence
    },
    organization_context: {
      overview: orgRow ? {
        name: orgRow.name,
        type: orgRow.organization_type,
        website: orgRow.website,
        location: orgRow.location,
        country: orgRow.country,
        description: orgRow.description
      } : null,
      researchers: researchers.map(r => ({
        id: r.id,
        name: r.name,
        department: r.department || "",
        designation: r.designation || "",
        research_areas: r.research_areas || "",
        signal_status: r.signal_status || "RESEARCH_LEAD",
        relationship_type: r.relationship_type || "RESEARCH_LEAD",
        profile_url: r.profile_url || "",
        lab_url: r.lab_url || "",
        email: r.email || "",
        recruitment_evidence: r.recruitment_evidence || r.evidence_snippet || ""
      })),
      has_confirmed_faculty_vacancy: researchers.some(r => r.signal_status === "CONFIRMED_OPEN")
    },
    match,
    application: applicationRow ? {
      id: applicationRow.id,
      status: applicationRow.status,
      applied_date: applicationRow.applied_date,
      follow_up_date: applicationRow.follow_up_date
    } : null,
    constraints: {
      today,
      deadline: deadlineYmd,
      days_remaining: daysRemaining,
      hours_per_day: hoursPerDay,
      roadmap_mode: roadmapMode,
      preferred_work_mode: rawConstraints.preferred_work_mode || (baseProfile.willing_to_relocate ? "ANY" : "REMOTE_PREFERRED"),
      funding_preference: baseProfile.funding_preference || "PRIORITIZE_PAID"
    },
    quality_checks: {
      profile_evidence_coverage: {
        present: profilePresent,
        missing: studentMissing,
        projects_count: projects.length,
        experiences_count: experiences.length,
        publications_count: publications.length,
        education_count: education.length
      },
      opportunity_evidence_coverage: {
        has_description: Boolean(opp.description && opp.description.length >= 40),
        has_deadline: Boolean(opp.deadline),
        has_skills: Boolean(opp.skills_required),
        has_official_url: Boolean(opp.official_url || opp.application_url),
        evidence_count: evidence.length,
        funding_components_count: fundingRows.length,
        researchers_count: researchers.length
      },
      missing_information: [
        ...studentMissing.map(m => `Student profile missing: ${m}`),
        ...oppMissing.map(m => `Opportunity record missing: ${m}`)
      ]
    },
    versions: {
      profile_version: profileVersion,
      opportunity_version: opportunityVersion
    }
  };
}

function toPromptBundle(ctx, scope = "all") {
  const s = ctx.student;
  const o = ctx.opportunity;
  const baseStudent = {
    name: s.name,
    degree: s.degree,
    branch: s.branch,
    institution: s.institution,
    country: s.country,
    current_year: s.current_year,
    graduation_year: s.graduation_year,
    cgpa: s.cgpa,
    skills: s.skills,
    languages: s.languages,
    coursework: s.coursework,
    research_interests: s.research_interests,
    technical_interests: s.technical_interests,
    availability: s.availability,
    portfolio_links: s.portfolio_links,
    projects: s.projects.map(p => ({
      title: p.title,
      tech_stack: p.tech_stack,
      description: (p.description || "").slice(0, 260),
      link: p.link
    })),
    experiences: s.experiences.map(e => ({
      role: e.role,
      organization: e.organization,
      duration: e.duration,
      description: (e.description || "").slice(0, 220)
    })),
    publications: s.publications
  };

  const baseOpp = {
    title: o.title,
    organization: o.organization,
    department: o.department,
    laboratory: o.laboratory,
    category: o.category,
    country: o.country,
    location: o.location,
    work_mode: o.work_mode,
    season: o.season,
    duration: o.duration,
    deadline: o.deadline,
    official_url: o.official_url || o.application_url,
    application_procedure: o.application_procedure,
    description: (o.description || "").slice(0, 1500),
    eligibility: o.eligibility,
    skills_required: o.skills_required,
    funding_classification: o.funding_classification,
    stipend_amount: o.stipend_amount,
    verification_status: o.verification_status,
    application_status: o.application_status,
    evidence: o.evidence.slice(0, 6)
  };

  const matchSummary = {
    score: ctx.match.score,
    relevance_score: ctx.match.relevance_score,
    eligibility_status: ctx.match.eligibility?.status,
    eligibility_reasons: ctx.match.eligibility?.reasons,
    funding_label: ctx.match.funding_label,
    matched_skills: ctx.match.matched_skills,
    related_skills: ctx.match.related_skills,
    missing_skills: ctx.match.missing_skills,
    unknown_requirements: ctx.match.unknown_requirements
  };

  if (scope === "brief_resume_gaps") {
    return {
      student: baseStudent,
      opportunity: baseOpp,
      match: matchSummary,
      organization_overview: ctx.organization_context.overview
    };
  }
  if (scope === "sop_pitch_questions") {
    return {
      student: baseStudent,
      opportunity: baseOpp,
      match: matchSummary,
      researchers: ctx.organization_context.researchers.slice(0, 3)
    };
  }
  return {
    student: baseStudent,
    opportunity: baseOpp,
    match: matchSummary,
    constraints: ctx.constraints,
    organization_overview: ctx.organization_context.overview,
    researchers: ctx.organization_context.researchers.slice(0, 4),
    has_confirmed_faculty_vacancy: ctx.organization_context.has_confirmed_faculty_vacancy
  };
}

function detectUnsupportedClaims(payload, ctx) {
  const warnings = [];
  const serialized = typeof payload === "string" ? payload : JSON.stringify(payload || {});
  const lower = serialized.toLowerCase();

  // 1. Check fabricated CGPA when student CGPA is null/empty
  if (ctx.student.cgpa === null || ctx.student.cgpa === undefined || ctx.student.cgpa === "") {
    if (/\b(?:cgpa|gpa|cpi)\s*(?:of|:)?\s*[0-9]\.[0-9]{1,2}\b/i.test(serialized) && !/\[verify|add|confirm|missing/i.test(serialized)) {
      warnings.push("Possible CGPA figure mentioned despite CGPA being unset in profile.");
    }
  }

  // 2. Check fabricated publications when student has 0 publications
  if ((ctx.student.publications || []).length === 0) {
    if (/\b(?:my published paper in|published a paper in|our neurips|our icml|our ieee paper)\b/i.test(lower)) {
      warnings.push("References a published paper even though profile publications list is empty.");
    }
  }

  // 3. Check unsolicited claim of having read an unverified specific paper
  if (/\bi recently read your paper\b|\bi studied your recent paper titled\b/i.test(lower) && !/\[.*(?:paper|insert|verify)/i.test(lower)) {
    warnings.push("Claims reading a specific paper without verified citation or user placeholder.");
  }

  // 4. Check vacancy assumption when no faculty vacancy is confirmed
  if (!ctx.organization_context.has_confirmed_faculty_vacancy && ctx.opportunity.application_status !== "OPEN") {
    if (/\bapplying to your confirmed open internship vacancy\b/i.test(lower)) {
      warnings.push("Assumes confirmed faculty vacancy where status is RESEARCH_LEAD / unconfirmed.");
    }
  }

  return {
    warnings: [...new Set(warnings)],
    clean: warnings.length === 0
  };
}

module.exports = {
  buildPersonalizationContext,
  toPromptBundle,
  detectUnsupportedClaims,
  getLocalToday,
  diffDaysYmd
};
