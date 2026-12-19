/**
 * Weekly 10-Startup Outreach Engine (Manual Send Only)
 * Discovers and ranks tech startups aligned with the user's resume & preferences,
 * tracks a weekly 10-startup outreach quota (Email + LinkedIn), and generates
 * grounded, personalized cold emails and LinkedIn connection notes/DMs.
 * Never sends emails or LinkedIn messages automatically.
 */

const { generateStructuredJson } = require("./ai-provider");
const { searchWebQuery } = require("./search-adapter");
const { extractResumeQuerySignals } = require("./discovery");

const CURATED_STARTUPS = [
  {
    company_name: "Sarvam AI",
    website: "https://www.sarvam.ai/",
    domain: "sarvam.ai",
    sector: "Generative AI & Foundation Models",
    stage: "Series A",
    location: "Bengaluru, India",
    tech_stack: "Python, PyTorch, LLMs, Distributed Systems, FastAPI, Machine Learning",
    contact_role: "Founding Engineering Team / Talent",
    linkedin_url: "https://www.linkedin.com/company/sarvam-ai/people/"
  },
  {
    company_name: "CloudSEK",
    website: "https://www.cloudsek.com/careers",
    domain: "cloudsek.com",
    sector: "Cybersecurity & Threat Intelligence",
    stage: "Series A+",
    location: "Bengaluru, India / Remote",
    tech_stack: "Python, Cybersecurity, Network Security, Machine Learning, Linux, Docker, Threat Intel",
    contact_role: "Security Engineering Lead / CTO",
    linkedin_url: "https://www.linkedin.com/company/cloudsek/people/"
  },
  {
    company_name: "SigNoz",
    website: "https://signoz.io/careers/",
    domain: "signoz.io",
    sector: "Open-Source Observability & DevTools (YC W21)",
    stage: "Seed / Series A",
    location: "Remote / Bengaluru",
    tech_stack: "Go, TypeScript, React, ClickHouse, Docker, Kubernetes, Linux, Distributed Systems",
    contact_role: "Co-founder & CTO",
    linkedin_url: "https://www.linkedin.com/company/signoz/people/"
  },
  {
    company_name: "Hasura",
    website: "https://hasura.io/careers/",
    domain: "hasura.io",
    sector: "GraphQL & Data API Infrastructure",
    stage: "Series C",
    location: "Bengaluru / Remote",
    tech_stack: "Haskell, TypeScript, JavaScript, PostgreSQL, SQL, Docker, Backend Engineering",
    contact_role: "Engineering Manager / Talent",
    linkedin_url: "https://www.linkedin.com/company/hasura/people/"
  },
  {
    company_name: "Postman",
    website: "https://www.postman.com/company/careers/",
    domain: "postman.com",
    sector: "API Platform & Developer Tools",
    stage: "Growth",
    location: "Bengaluru / Remote",
    tech_stack: "JavaScript, Node.js, Python, SQL, Docker, Backend Engineering, APIs",
    contact_role: "University Recruiting / Engineering Lead",
    linkedin_url: "https://www.linkedin.com/company/postman-platform/people/"
  },
  {
    company_name: "Razorpay",
    website: "https://razorpay.com/jobs/",
    domain: "razorpay.com",
    sector: "FinTech & Payments Infrastructure",
    stage: "Growth",
    location: "Bengaluru, India",
    tech_stack: "Go, Python, Java, SQL, Docker, Backend Engineering, Security",
    contact_role: "Engineering Manager / Campus Team",
    linkedin_url: "https://www.linkedin.com/company/razorpay/people/"
  },
  {
    company_name: "BrowserStack",
    website: "https://www.browserstack.com/careers",
    domain: "browserstack.com",
    sector: "Cloud Testing & Developer Infrastructure",
    stage: "Growth",
    location: "Mumbai / Remote",
    tech_stack: "JavaScript, Python, Linux, Docker, Distributed Systems, Cloud Security",
    contact_role: "Engineering Hiring Team",
    linkedin_url: "https://www.linkedin.com/company/browserstack/people/"
  },
  {
    company_name: "Sprinto",
    website: "https://sprinto.com/careers/",
    domain: "sprinto.com",
    sector: "Security Compliance Automation (SaaS)",
    stage: "Series B",
    location: "Bengaluru / Remote",
    tech_stack: "Node.js, TypeScript, Python, Cybersecurity, AWS, PostgreSQL, SQL",
    contact_role: "VP Engineering / Co-founder",
    linkedin_url: "https://www.linkedin.com/company/sprintohq/people/"
  },
  {
    company_name: "Safe Security",
    website: "https://safe.security/careers/",
    domain: "safe.security",
    sector: "Cyber Risk Quantification & AI Security",
    stage: "Series B",
    location: "Bengaluru / Palo Alto",
    tech_stack: "Python, Cybersecurity, Machine Learning, Cloud Security, Network Security, APIs",
    contact_role: "Security Engineering / CTO Office",
    linkedin_url: "https://www.linkedin.com/company/safesecurity/people/"
  },
  {
    company_name: "Appsmith",
    website: "https://www.appsmith.com/careers",
    domain: "appsmith.com",
    sector: "Open-Source Low-Code Developer Platform (YC)",
    stage: "Series B",
    location: "Remote / Bengaluru",
    tech_stack: "JavaScript, TypeScript, React, Java, Docker, Git, Databases, SQL",
    contact_role: "Founding Engineers / DevRel",
    linkedin_url: "https://www.linkedin.com/company/appsmith/people/"
  },
  {
    company_name: "Setu",
    website: "https://setu.co/careers",
    domain: "setu.co",
    sector: "FinTech API Infrastructure",
    stage: "Growth",
    location: "Bengaluru, India",
    tech_stack: "Python, Go, PostgreSQL, SQL, Docker, Backend Engineering, Applied Cryptography",
    contact_role: "Engineering Lead",
    linkedin_url: "https://www.linkedin.com/company/setu-co/people/"
  },
  {
    company_name: "Juspay",
    website: "https://juspay.io/careers",
    domain: "juspay.io",
    sector: "Payments & Functional Systems Engineering",
    stage: "Series C",
    location: "Bengaluru, India",
    tech_stack: "Haskell, PureScript, Rust, C++, Linux, Distributed Databases, Backend Engineering",
    contact_role: "Systems Engineering Hiring",
    linkedin_url: "https://www.linkedin.com/company/juspay/people/"
  },
  {
    company_name: "ToolJet",
    website: "https://www.tooljet.com/careers",
    domain: "tooljet.com",
    sector: "Open-Source Internal Tool Builder",
    stage: "Seed / Series A",
    location: "Remote / Bengaluru",
    tech_stack: "JavaScript, TypeScript, Node.js, PostgreSQL, Docker, Git",
    contact_role: "Founder / Core Engineering",
    linkedin_url: "https://www.linkedin.com/company/tooljet/people/"
  },
  {
    company_name: "Composio",
    website: "https://composio.dev/",
    domain: "composio.dev",
    sector: "AI Agent Tooling & Integrations",
    stage: "Seed / Series A",
    location: "Bengaluru / San Francisco",
    tech_stack: "Python, TypeScript, AI Agents, LLMs, APIs, Docker, Backend Engineering",
    contact_role: "Founder / Founding Engineer",
    linkedin_url: "https://www.linkedin.com/company/composiohq/people/"
  },
  {
    company_name: "Krutrim",
    website: "https://www.olakrutrim.com/",
    domain: "olakrutrim.com",
    sector: "AI Cloud & Foundation Models",
    stage: "Series A",
    location: "Bengaluru, India",
    tech_stack: "Python, C++, Machine Learning, Artificial Intelligence, Distributed Systems, Linux",
    contact_role: "AI Research & Engineering Team",
    linkedin_url: "https://www.linkedin.com/company/krutrim/people/"
  },
  {
    company_name: "Scrut Automation",
    website: "https://www.scrut.io/careers",
    domain: "scrut.io",
    sector: "Risk & InfoSec Governance Automation",
    stage: "Series A",
    location: "Gurugram / Bengaluru / Remote",
    tech_stack: "Python, Node.js, Cybersecurity, Cloud Security, SQL, Backend Engineering",
    contact_role: "CTO / Engineering Lead",
    linkedin_url: "https://www.linkedin.com/company/scrut-automation/people/"
  },
  {
    company_name: "Smallcase",
    website: "https://www.smallcase.com/careers/",
    domain: "smallcase.com",
    sector: "WealthTech & Quantitative Investing",
    stage: "Series C",
    location: "Bengaluru, India",
    tech_stack: "JavaScript, Node.js, Python, SQL, Backend Engineering, Data Systems",
    contact_role: "Engineering Manager",
    linkedin_url: "https://www.linkedin.com/company/smallcase/people/"
  },
  {
    company_name: "LambdaTest",
    website: "https://www.lambdatest.com/careers",
    domain: "lambdatest.com",
    sector: "AI-Native Cloud Testing Platform",
    stage: "Series C",
    location: "Noida / Bengaluru / Remote",
    tech_stack: "Go, Python, JavaScript, Docker, Linux, Distributed Systems, AI",
    contact_role: "Engineering Recruiting Lead",
    linkedin_url: "https://www.linkedin.com/company/lambdatest/people/"
  },
  {
    company_name: "Qdrant / Vector Infra Startups",
    website: "https://www.workatastartup.com/",
    domain: "workatastartup.com",
    sector: "YC AI & Developer Infrastructure Startups",
    stage: "Seed / YC",
    location: "Remote & Global",
    tech_stack: "Python, Rust, C++, Machine Learning, Databases, Docker, AI",
    contact_role: "Startup Founder / CTO",
    linkedin_url: "https://www.linkedin.com/school/y-combinator/people/"
  },
  {
    company_name: "CRED",
    website: "https://careers.cred.club/",
    domain: "cred.club",
    sector: "Consumer FinTech & High-Scale Systems",
    stage: "Growth",
    location: "Bengaluru, India",
    tech_stack: "Java, Go, Python, SQL, Distributed Systems, Security, Backend Engineering",
    contact_role: "Engineering Leadership / Campus",
    linkedin_url: "https://www.linkedin.com/company/credapp/people/"
  },
  {
    company_name: "Groww",
    website: "https://groww.in/careers",
    domain: "groww.in",
    sector: "FinTech & Investing Platform",
    stage: "Growth",
    location: "Bengaluru, India",
    tech_stack: "Java, Python, JavaScript, SQL, Distributed Databases, Backend Engineering",
    contact_role: "Engineering Hiring Team",
    linkedin_url: "https://www.linkedin.com/company/groww.in/people/"
  },
  {
    company_name: "Neysa",
    website: "https://neysa.ai/",
    domain: "neysa.ai",
    sector: "AI Acceleration Cloud & Security",
    stage: "Seed / Series A",
    location: "Mumbai / Bengaluru",
    tech_stack: "Python, Linux, Docker, Artificial Intelligence, Computer Networks, Cloud Security",
    contact_role: "Co-founder / Infrastructure Lead",
    linkedin_url: "https://www.linkedin.com/company/neysa-ai/people/"
  }
];

function getLocalDateParts(timeZone = "Asia/Kolkata") {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    const str = fmt.format(new Date());
    const [y, m, d] = str.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  } catch {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
}

/**
 * Computes ISO week identifier (e.g. "2026-W51") in the candidate's timezone.
 */
function getCurrentWeekKey(timeZone = "Asia/Kolkata") {
  const date = getLocalDateParts(timeZone);
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function addDaysIso(days = 7) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
}

function tokenizeLower(str = "") {
  return String(str || "")
    .toLowerCase()
    .split(/[,;\n|/]+/)
    .map(s => s.trim())
    .filter(s => s.length >= 2);
}

/**
 * Scores a startup target (0-100) against candidate's resume skills, projects, interests, and location.
 */
function scoreStartupForProfile(startup = {}, profile = {}, projects = []) {
  const userTokens = new Set([
    ...tokenizeLower(profile.skills),
    ...tokenizeLower(profile.languages),
    ...tokenizeLower(profile.technical_interests),
    ...tokenizeLower(profile.research_interests),
    ...tokenizeLower(profile.target_roles),
    ...projects.flatMap(p => tokenizeLower(p.tech_stack))
  ]);

  const startupText = `${startup.sector || ""} ${startup.tech_stack || ""} ${startup.why_fit || ""}`.toLowerCase();
  const startupTokens = tokenizeLower(startup.tech_stack);

  const matched = [];
  for (const tok of userTokens) {
    if (tok.length <= 1) continue;
    if (startupTokens.includes(tok) || (tok.length >= 3 && startupText.includes(tok))) {
      matched.push(tok);
    }
  }

  const uniqueMatches = [...new Set(matched)];
  const skillScore = Math.min(72, uniqueMatches.length * 14);
  let locBonus = 8;
  const prefLoc = String(profile.preferred_locations || "").toLowerCase();
  const stLoc = String(startup.location || "").toLowerCase();
  if (stLoc.includes("remote") || (prefLoc && (prefLoc.includes("india") && stLoc.includes("india")) || prefLoc.split(",").some(l => l.trim() && stLoc.includes(l.trim())))) {
    locBonus = 18;
  }

  const stageBonus = /seed|series a|yc/i.test(startup.stage || "") ? 10 : 6;
  const score = Math.min(99, Math.max(35, skillScore + locBonus + stageBonus));
  const whyFit = uniqueMatches.length > 0
    ? `Matches your resume stack (${uniqueMatches.slice(0, 4).join(", ")}) in ${startup.sector || "tech"}.`
    : `Aligned with ${startup.sector || "software engineering"} and ${startup.location || "remote/India"} preferences.`;

  return { score, matchedSkills: uniqueMatches, whyFit };
}

function buildLinkedinPeopleSearchUrl(companyName = "") {
  const q = `"${companyName}" (founder OR co-founder OR CTO OR "engineering manager" OR recruiter)`;
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(q)}`;
}

/**
 * Generates grounded, personalized cold email + LinkedIn connection note (<= 300 chars) + DM.
 */
async function generateStartupOutreachDrafts(db, target, profile = null, options = {}) {
  const prof = profile || db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const projects = db.prepare("SELECT * FROM profile_projects WHERE profile_id=1 ORDER BY id ASC LIMIT 4").all();
  const experiences = db.prepare("SELECT * FROM profile_experiences WHERE profile_id=1 ORDER BY id ASC LIMIT 3").all();

  let links = {};
  try {
    links = typeof prof.portfolio_links === "string" ? JSON.parse(prof.portfolio_links || "{}") : (prof.portfolio_links || {});
  } catch {}

  const sig = extractResumeQuerySignals(prof, db);
  const topProject = projects[0];
  const secondProject = projects[1];
  const fit = scoreStartupForProfile(target, prof, projects);
  const matchedList = fit.matchedSkills.slice(0, 3);

  const fallbackSubject = `${prof.degree || "B.Tech"} ${sig.branch} Student — Exploring ${sig.primaryRole} at ${target.company_name}`;
  const greetingName = target.contact_name ? `Hi ${target.contact_name.split(" ")[0]},` : `Hi ${target.company_name} team,`;
  const projectLine = topProject
    ? `Recently I built ${topProject.title}${topProject.tech_stack ? ` (${topProject.tech_stack})` : ""}${secondProject ? ` and worked on ${secondProject.title}` : ""}.`
    : `My background includes ${sig.topSkills.slice(0, 4).join(", ")}${prof.coursework ? ` and coursework in ${prof.coursework}` : ""}.`;
  const linkLines = [links.github ? `GitHub: ${links.github}` : "", links.linkedin ? `LinkedIn: ${links.linkedin}` : ""].filter(Boolean).join(" | ");

  const fallbackEmail = [
    greetingName,
    ``,
    `I'm ${prof.name || "an undergraduate engineering student"}, a ${prof.current_year ? `${prof.current_year}nd/3rd year` : "current"} ${prof.degree || "B.Tech"} ${prof.branch || "CSE"} student at ${prof.institution || "my university"} (graduating ${prof.graduation_year || "2029"}). I've been following ${target.company_name}'s work in ${target.sector || "software & AI"} and would love to explore engineering internship opportunities with your team.`,
    ``,
    `${projectLine}${matchedList.length ? ` My hands-on skills in ${matchedList.join(", ")} align closely with your stack (${target.tech_stack || sig.primarySkillPair}).` : ""}`,
    ``,
    `Could we connect for a brief 10-minute chat, or could you point me to the right engineering lead for ${prof.target_season || "upcoming"} internships?`,
    linkLines ? `\n${linkLines}` : "",
    ``,
    `Best regards,`,
    `${prof.name || "Candidate"}`
  ].filter(v => v !== undefined).join("\n").replace(/\n{3,}/g, "\n\n").trim();

  // LinkedIn connection requests have a strict 300-character limit
  const rawNote = `Hi${target.contact_name ? ` ${target.contact_name.split(" ")[0]}` : ""}! I'm a ${prof.degree || "B.Tech"} CS student at ${prof.institution || "university"} building with ${matchedList.join(", ") || sig.topSkills.slice(0, 2).join(", ")}. Big fan of ${target.company_name}'s work in ${target.sector || "tech"}—would love to connect & explore intern roles!`;
  const fallbackLinkedinNote = rawNote.length > 295 ? rawNote.slice(0, 292).trim() + "..." : rawNote;

  const fallbackLinkedinDm = [
    `Thanks for connecting! I'm ${prof.name || "an engineering student"} (${prof.degree || "B.Tech"} ${sig.branch}, ${prof.institution || ""}).`,
    topProject ? `I recently worked on ${topProject.title}${topProject.tech_stack ? ` using ${topProject.tech_stack}` : ""}, and I'm really excited about ${target.company_name}'s work in ${target.sector || "tech"}.` : `I work heavily with ${sig.topSkills.slice(0, 4).join(", ")} and follow ${target.company_name}'s work closely.`,
    `Are there any upcoming internship openings on your engineering team, or anyone you'd recommend I reach out to? Happy to share my resume${links.github ? ` or GitHub (${links.github})` : ""}.`
  ].join("\n\n");

  let result = {
    email_subject: fallbackSubject,
    email_draft: fallbackEmail,
    linkedin_note: fallbackLinkedinNote,
    linkedin_dm: fallbackLinkedinDm,
    provider_model: "deterministic-template"
  };

  if (!options.skipAi) {
    try {
      const prompt = `Write a personalized, authentic startup cold outreach kit for a student reaching out to "${target.company_name}" (${target.sector || "Tech Startup"}, stack: ${target.tech_stack || "software"}).
STRICT GROUNDING RULES:
- Use ONLY verified facts in the Student Context below. NEVER invent projects, internships, CGPA, or metrics.
- Keep email_draft concise (~110-140 words), crisp, builder-focused, not sycophantic.
- Keep linkedin_note STRICTLY under 285 characters (LinkedIn hard limit is 300 chars).
- Keep linkedin_dm ~65-90 words for after they accept.
Student Context: ${JSON.stringify({
      name: prof.name,
      degree: prof.degree,
      branch: prof.branch,
      institution: prof.institution,
      graduation_year: prof.graduation_year,
      skills: prof.skills,
      target_roles: prof.target_roles,
      target_season: prof.target_season,
      portfolio_links: links,
      projects: projects.map(p => ({ title: p.title, tech_stack: p.tech_stack, description: p.description })),
      experiences: experiences.map(e => ({ organization: e.organization, role: e.role }))
    })}
Target Startup: ${JSON.stringify({
      company_name: target.company_name,
      sector: target.sector,
      tech_stack: target.tech_stack,
      contact_name: target.contact_name,
      contact_role: target.contact_role
    })}
Return STRICT JSON:
{
  "email_subject": "...",
  "email_draft": "...",
  "linkedin_note": "<= 285 chars",
  "linkedin_dm": "..."
}`;

    const ai = await generateStructuredJson({
      prompt,
      db,
      actorKey: options.actorKey || "startup-outreach",
      userApiKey: options.userApiKey || "",
      timeoutMs: 9000
    });
    if (ai.ok && ai.data && ai.data.email_draft && ai.data.linkedin_note) {
      let note = String(ai.data.linkedin_note).trim();
      if (note.length > 295) note = note.slice(0, 292).trim() + "...";
      result = {
        email_subject: String(ai.data.email_subject || fallbackSubject).trim(),
        email_draft: String(ai.data.email_draft).trim(),
        linkedin_note: note,
        linkedin_dm: String(ai.data.linkedin_dm || fallbackLinkedinDm).trim(),
        provider_model: ai.model || ai.provider || "ai"
      };
    }
    } catch {}
  }

  db.prepare(`
    UPDATE outreach_targets SET
      email_subject = ?,
      email_draft = ?,
      linkedin_note = ?,
      linkedin_dm = ?,
      status = CASE WHEN status = 'QUEUED' THEN 'DRAFTED' ELSE status END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(result.email_subject, result.email_draft, result.linkedin_note, result.linkedin_dm, target.id);

  return result;
}

/**
 * Discovers and upserts startups aligned with the user's resume & preferences.
 */
async function discoverStartupsForProfile(db, options = {}) {
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const projects = db.prepare("SELECT * FROM profile_projects WHERE profile_id=1").all();
  const candidates = [];

  for (const s of CURATED_STARTUPS) {
    const scored = scoreStartupForProfile(s, profile, projects);
    candidates.push({
      ...s,
      match_score: scored.score,
      why_fit: scored.whyFit,
      source: "CURATED"
    });
  }

  // Optional live web discovery for startups matching user's resume skills
  if (options.liveSearch) {
    const sig = extractResumeQuerySignals(profile, db);
    const liveQueries = [
      `site:workatastartup.com/companies ${sig.primarySkillPair}`,
      `site:wellfound.com/company ${sig.topSkills[0] || "software"} startup ${sig.primaryLocation}`
    ];
    for (const q of liveQueries) {
      try {
        const res = await searchWebQuery(q, { timeoutMs: 6000, useBing: true });
        for (const hit of (res.results || []).slice(0, 6)) {
          let domain = "";
          try { domain = new URL(hit.url).hostname.replace(/^www\./, ""); } catch {}
          const companyName = String(hit.title || "")
            .split(/\s+[-|–:]\s+/)[0]
            .replace(/\b(jobs|careers|work at a startup|wellfound)\b/gi, "")
            .trim()
            .slice(0, 80);
          if (!companyName || companyName.length < 2) continue;
          const scored = scoreStartupForProfile({
            company_name: companyName,
            sector: hit.snippet || "Tech Startup",
            tech_stack: `${sig.primarySkillPair} ${hit.snippet || ""}`,
            location: profile.preferred_locations || "Remote"
          }, profile, projects);

          candidates.push({
            company_name: companyName,
            website: hit.url,
            domain: domain || companyName.toLowerCase().replace(/[^a-z0-9]/g, "") + ".com",
            sector: (hit.snippet || "Tech Startup").slice(0, 140),
            stage: "Startup",
            location: sig.primaryLocation || "Remote",
            tech_stack: sig.topSkills.slice(0, 4).join(", "),
            contact_role: "Founder / Engineering Team",
            linkedin_url: buildLinkedinPeopleSearchUrl(companyName),
            match_score: scored.score,
            why_fit: scored.whyFit,
            source: "DISCOVERED"
          });
        }
      } catch {}
    }
  }

  let added = 0;
  let updated = 0;
  const existingByName = new Map(
    db.prepare("SELECT id, LOWER(company_name) AS lname, match_score FROM outreach_targets").all()
      .map(r => [r.lname, r])
  );

  const insertStmt = db.prepare(`
    INSERT INTO outreach_targets (
      company_name, website, domain, sector, stage, location, tech_stack, why_fit,
      contact_role, linkedin_url, source, match_score, status, channel
    ) VALUES (
      @company_name, @website, @domain, @sector, @stage, @location, @tech_stack, @why_fit,
      @contact_role, @linkedin_url, @source, @match_score, 'QUEUED', 'BOTH'
    )
  `);

  for (const c of candidates) {
    const key = String(c.company_name || "").toLowerCase();
    const existing = existingByName.get(key);
    if (existing) {
      db.prepare("UPDATE outreach_targets SET match_score = ?, why_fit = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(c.match_score, c.why_fit, existing.id);
      updated++;
    } else {
      const r = insertStmt.run(c);
      existingByName.set(key, { id: r.lastInsertRowid, lname: key });
      added++;
    }
  }

  return { discovered: candidates.length, added, updated };
}

/**
 * Prepares the weekly batch of N startups (default 10) for the current week,
 * discovering resume-matched startups if needed and generating Email + LinkedIn drafts.
 */
async function prepareWeeklyStartupBatch(db, options = {}) {
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const goal = Number(options.goal || profile.weekly_outreach_goal || 10);
  const weekKey = getCurrentWeekKey(profile.timezone || "Asia/Kolkata");

  // Ensure startups pool is populated and scored against latest resume/profile
  await discoverStartupsForProfile(db, { liveSearch: Boolean(options.liveSearch) });

  const alreadyInWeek = db.prepare(`
    SELECT * FROM outreach_targets
    WHERE week_key = ? AND status != 'ARCHIVED'
  `).all(weekKey);

  const needed = Math.max(0, goal - alreadyInWeek.length);
  if (needed > 0) {
    const candidates = db.prepare(`
      SELECT * FROM outreach_targets
      WHERE (week_key IS NULL OR week_key = '') AND status IN ('QUEUED', 'DRAFTED')
      ORDER BY match_score DESC, id ASC
      LIMIT ?
    `).all(needed);

    for (const target of candidates) {
      db.prepare("UPDATE outreach_targets SET week_key = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(weekKey, target.id);
    }
  }

  // Generate drafts in bounded parallel batches for all week targets missing drafts
  const weekTargets = db.prepare(`
    SELECT * FROM outreach_targets
    WHERE week_key = ? AND status != 'ARCHIVED'
    ORDER BY match_score DESC, id ASC
  `).all(weekKey);

  const missingDrafts = weekTargets.filter(t => !t.email_draft || !t.linkedin_note);
  for (let i = 0; i < missingDrafts.length; i += 5) {
    await Promise.all(
      missingDrafts.slice(i, i + 5).map(t => generateStartupOutreachDrafts(db, t, profile, options))
    );
  }

  return getWeeklyOutreachSummary(db);
}

/**
 * Returns weekly outreach progress and sorted target list.
 */
function getWeeklyOutreachSummary(db) {
  const profile = db.prepare("SELECT timezone, weekly_outreach_goal FROM profile WHERE id=1").get() || {};
  const weekKey = getCurrentWeekKey(profile.timezone || "Asia/Kolkata");
  const goal = Math.max(1, Number(profile.weekly_outreach_goal || 10));

  const allTargets = db.prepare(`
    SELECT * FROM outreach_targets
    WHERE status != 'ARCHIVED'
    ORDER BY
      CASE WHEN week_key = ? THEN 0 ELSE 1 END ASC,
      CASE status WHEN 'QUEUED' THEN 0 WHEN 'DRAFTED' THEN 1 WHEN 'SENT' THEN 2 WHEN 'REPLIED' THEN 3 WHEN 'MEETING' THEN 4 ELSE 5 END ASC,
      match_score DESC,
      id ASC
  `).all(weekKey);

  const sentThisWeek = allTargets.filter(t =>
    t.week_key === weekKey && ["SENT", "REPLIED", "MEETING"].includes(t.status)
  ).length;
  const repliedCount = allTargets.filter(t => t.status === "REPLIED" || t.status === "MEETING").length;
  const meetingCount = allTargets.filter(t => t.status === "MEETING").length;
  const draftedCount = allTargets.filter(t => t.week_key === weekKey && t.status === "DRAFTED").length;
  const queuedCount = allTargets.filter(t => t.status === "QUEUED").length;
  const remaining = Math.max(0, goal - sentThisWeek);
  const percent = Math.min(100, Math.round((sentThisWeek / goal) * 100));

  return {
    weekKey,
    goal,
    sentCount: sentThisWeek,
    repliedCount,
    meetingCount,
    draftedCount,
    queuedCount,
    remaining,
    percent,
    targets: allTargets
  };
}

module.exports = {
  CURATED_STARTUPS,
  getCurrentWeekKey,
  addDaysIso,
  scoreStartupForProfile,
  buildLinkedinPeopleSearchUrl,
  generateStartupOutreachDrafts,
  discoverStartupsForProfile,
  prepareWeeklyStartupBatch,
  getWeeklyOutreachSummary
};
