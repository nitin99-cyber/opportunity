/**
 * Broad Global & National Discovery Engine for Opportunity Radar
 * Searches the live internet across IITs, NITs, IIITs, Government Institutions,
 * and International Research Labs according to user profile & specifications,
 * then fetches, refines, deduplicates, and classifies internships.
 */

const { runInternetSearchSweep } = require("./search-adapter");
const { refineAndIngestCandidate } = require("./ingestor");
const { findInstitutionByUrlOrText } = require("./institutions-catalog");
const { evaluateSourceWithHeuristics } = require("./source-verifier");
const { canonicalizeUrl } = require("./url-utils");
const { parseRss } = require("./fetcher");
const { safeFetch } = require("./ssrf");
const { syncResearcherOpportunityLinks } = require("./researcher-discovery");

const DISCOVERY_QUERIES = [
  // All 23 IITs
  { category: "IIT", query: "site:ac.in IIT summer research internship fellowship 2027" },
  { category: "IIT", query: "IIT SURGE SPARK SFP SRIP FOSSEE summer internship 2027" },
  { category: "IIT", query: "site:ac.in IIT winter research internship computer science 2026 2027" },
  // All 31 NITs
  { category: "NIT", query: "site:ac.in OR site:nitt.edu NIT summer research internship 2027" },
  { category: "NIT", query: "NIT Trichy Surathkal Warangal Rourkela Calicut MNNIT MNIT summer internship" },
  { category: "NIT", query: "National Institute of Technology summer research internship computer science 2026 2027" },
  // All 26 IIITs
  { category: "IIIT", query: "site:ac.in IIIT summer research internship fellowship 2027" },
  { category: "IIIT", query: "IIIT Hyderabad Delhi Bangalore Allahabad Sri City Nagpur summer internship" },
  // Indian Government Institutions & National Research Agencies
  { category: "GOV_RESEARCH", query: "site:gov.in student internship OR fellowship OR project assistant 2026 2027" },
  { category: "GOV_RESEARCH", query: "IASc INSA NASI JNCASR Summer Research Fellowship SRFP 2027" },
  { category: "GOV_RESEARCH", query: "DRDO ISRO CSIR C-DAC BARC TIFR IndiaAI AICTE student research internship" },
  { category: "GOV_RESEARCH", query: "IISc Bangalore IISER Pune Kolkata Bhopal Mohali summer research internship" },
  // Global Research Programmes
  { category: "GLOBAL_RESEARCH", query: "CERN Summer Student Programme ETH Zurich SSRF DAAD RISE 2027" },
  { category: "GLOBAL_RESEARCH", query: "MIT MSRP EPFL Max Planck Microsoft Research undergraduate summer internship 2027" },
  // Researcher Leads Worldwide
  { category: "RESEARCHER_LEADS", query: "IIT NIT IIIT faculty research group undergraduate internship opening" }
];

const KNOWN_OFFICIAL_DISCOVERY_TARGETS = [
  // IITs
  {
    organization: "IIT Madras",
    institution_type: "IIT",
    title: "IIT Madras Summer Fellowship Programme (SFP)",
    url: "https://sfp.iitm.ac.in/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Summer Fellowship Programme at IIT Madras for two months with stipend Rs. 6,000/month for engineering and science undergraduates."
  },
  {
    organization: "IIT Kanpur",
    institution_type: "IIT",
    title: "SURGE — Students Undergraduate Research Graduate Excellence",
    url: "https://surge.iitk.ac.in/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "SURGE programme at IIT Kanpur provides research opportunities to talented undergraduate students under faculty mentorship with stipend."
  },
  {
    organization: "IIT Roorkee",
    institution_type: "IIT",
    title: "SPARK — Institute Summer Internship Programme",
    url: "https://spark.iitr.ac.in/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "SPARK Summer Internship at IIT Roorkee for undergraduate students with weekly stipend Rs. 2,500/week and accommodation."
  },
  {
    organization: "IIT Delhi",
    institution_type: "IIT",
    title: "IIT Delhi Summer Research Fellowship Programme",
    url: "https://home.iitd.ac.in/academic-summer.php",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Summer research fellowships for outstanding undergraduate engineering students under IIT Delhi faculty with fellowship support."
  },
  {
    organization: "IIT Bombay",
    institution_type: "IIT",
    title: "IIT Bombay FOSSEE Summer Research Fellowship",
    url: "https://fossee.in/fellowship",
    category: "FELLOWSHIP",
    source_type: "PAGE_LINK",
    snippet: "MHRD & IIT Bombay sponsored fellowship for students in engineering, open source software, and computational science with stipend."
  },
  {
    organization: "IIT Gandhinagar",
    institution_type: "IIT",
    title: "SRIP — Summer Research Internship Program",
    url: "https://srip.iitgn.ac.in/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Summer research internship program at IIT Gandhinagar open to students across India with weekly stipend and hostel accommodation."
  },
  {
    organization: "IIT Hyderabad",
    institution_type: "IIT",
    title: "IIT Hyderabad SURE — Summer Undergraduate Research Exposure",
    url: "https://iith.ac.in/research/SURE/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "IIT Hyderabad SURE internship programme inviting non-IITH undergraduate students for summer research with fellowship."
  },
  {
    organization: "IIT Guwahati",
    institution_type: "IIT",
    title: "IIT Guwahati Summer Internship Programme",
    url: "https://www.iitg.ac.in/cse/summer_internship",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Department of Computer Science and Engineering IIT Guwahati undergraduate summer research internship."
  },
  // NITs
  {
    organization: "NIT Tiruchirappalli",
    institution_type: "NIT",
    title: "NIT Trichy Summer Research Internship Programme",
    url: "https://www.nitt.edu/home/academics/internship/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "NIT Tiruchirappalli academic internship guidelines and summer research opportunities for B.Tech students."
  },
  {
    organization: "NIT Karnataka Surathkal",
    institution_type: "NIT",
    title: "NITK Surathkal Summer Research Internship",
    url: "https://www.nitk.ac.in/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "NIT Karnataka Surathkal summer undergraduate research internship under engineering faculty mentorship."
  },
  {
    organization: "NIT Rourkela",
    institution_type: "NIT",
    title: "NIT Rourkela Summer Research Internship (SRIP)",
    url: "https://www.nitrkl.ac.in/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Summer Research Internship Programme at NIT Rourkela for external B.Tech and M.Tech students."
  },
  // IIITs
  {
    organization: "IIIT Delhi",
    institution_type: "IIIT",
    title: "IIIT Delhi Summer Internships Programme",
    url: "https://iiitd.ac.in/placement/summer-internships",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "IIIT Delhi summer research internships in computer science, AI, security, and systems for undergraduate students."
  },
  {
    organization: "IIIT Bangalore",
    institution_type: "IIIT",
    title: "IIIT Bangalore Summer Internship Programme",
    url: "https://www.iiitb.ac.in/summer-internship",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "IIIT Bangalore research summer internship opportunities for undergraduate students in computing and data science."
  },
  {
    organization: "IIIT Allahabad",
    institution_type: "IIIT",
    title: "IIIT Allahabad Research Internship Portal",
    url: "https://internship.iiita.ac.in/",
    category: "RESEARCH_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "IIIT Allahabad official portal for undergraduate summer and winter research internships."
  },
  {
    organization: "IIIT Sri City",
    institution_type: "IIIT",
    title: "IIIT Sri City Research & Development Internship",
    url: "https://iiits.ac.in/careersiiits/internship-2026/",
    category: "RESEARCH_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Official IIIT Sri City internship call for undergraduate B.Tech Computer Science and Electronics students."
  },
  // Indian Government Research Institutions
  {
    organization: "IASc-INSA-NASI",
    institution_type: "GOV_RESEARCH",
    title: "Science Academies (IASc-INSA-NASI) Summer Research Fellowship Programme",
    url: "https://webjapps.ias.ac.in/fellowship2026/index.html",
    category: "FELLOWSHIP",
    source_type: "PAGE_LINK",
    snippet: "Prestigious national fellowship by Indian Academy of Sciences placing B.Tech/B.Sc students with fellows across IITs, IISc, TIFR, and CSIR labs with monthly stipend."
  },
  {
    organization: "JNCASR",
    institution_type: "GOV_RESEARCH",
    title: "JNCASR Summer Research Fellowship Programme (SRFP)",
    url: "https://www.jncasr.ac.in/academic/fandeprogrammes/srfp",
    category: "FELLOWSHIP",
    source_type: "PAGE_LINK",
    snippet: "Jawaharlal Nehru Centre for Advanced Scientific Research (DST Govt of India) SRFP fellowship with Rs. 10,000/month stipend and travel."
  },
  {
    organization: "IndiaAI (MeitY)",
    institution_type: "GOV_RESEARCH",
    title: "IndiaAI Fellowship Programme (MeitY, Government of India)",
    url: "https://fellowship.indiaai.gov.in/",
    category: "FELLOWSHIP",
    source_type: "PAGE_LINK",
    snippet: "Government of India MeitY IndiaAI fellowship supporting B.Tech, M.Tech and PhD students working in Artificial Intelligence research."
  },
  {
    organization: "DRDO",
    institution_type: "GOV_RESEARCH",
    title: "DRDO Apprentice and Student Project Training Portal",
    url: "https://drdo.gov.in/drdo/careers/student-training",
    category: "GOV_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "DRDO laboratory research training and student internships for undergraduate engineering students in computing and cybersecurity."
  },
  {
    organization: "ISRO",
    institution_type: "GOV_RESEARCH",
    title: "ISRO Student Opportunities & Research Fellowships",
    url: "https://www.isro.gov.in/Student_Opportunities.html",
    category: "GOV_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "ISRO student research projects, live training schemes and RESPOND research grant fellowships for undergraduate and postgraduate students."
  },
  {
    organization: "C-DAC",
    institution_type: "GOV_RESEARCH",
    title: "C-DAC Student Project Internship in High Performance Computing & Security",
    url: "https://www.cdac.in/index.aspx?id=academic_internship",
    category: "GOV_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "C-DAC research internships for B.Tech CSE/IT students in distributed computing, network security, and AI."
  },
  {
    organization: "CSIR",
    institution_type: "GOV_RESEARCH",
    title: "CSIR Diamond Jubilee Research Intern Awards",
    url: "https://csir.res.in/career/internships",
    category: "RESEARCH_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Prestigious CSIR research intern awards across national laboratories with monthly stipend for science and engineering students."
  },
  // International Targets
  {
    organization: "CERN",
    institution_type: "INTL_RESEARCH",
    title: "CERN Summer Student Programme 2027",
    url: "https://home.cern/summer-student-programme",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Fully funded summer student programme at CERN in Geneva for undergraduate students in computing and physics."
  },
  {
    organization: "ETH Zürich",
    institution_type: "INTL_UNIV",
    title: "ETH Student Summer Research Fellowship 2027",
    url: "https://inf.ethz.ch/studies/summer-research-fellowship.html",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Fully funded summer research fellowship at ETH Zurich for undergraduate computer science students worldwide."
  },
  {
    organization: "DAAD",
    institution_type: "INTL_RESEARCH",
    title: "DAAD RISE Germany Research Internships in Science and Engineering",
    url: "https://www.daad.de/rise/en/rise-germany/",
    category: "RESEARCH_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Fully funded research internships for undergraduate students at top German university laboratories and research institutes."
  },
  {
    organization: "MIT",
    institution_type: "INTL_UNIV",
    title: "MIT Summer Research Program (MSRP)",
    url: "https://oge.mit.edu/msrp/",
    category: "RESEARCH_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Fully funded 9-week undergraduate research fellowship at MIT CSAIL and EECS laboratories with stipend, housing, and airfare."
  },
  {
    organization: "Microsoft Research",
    institution_type: "COMPANY",
    title: "Microsoft Research Student Research Internships",
    url: "https://www.microsoft.com/research/careers/",
    category: "RESEARCH_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Competitive paid corporate research internship in systems, security, and AI across global Microsoft Research labs."
  },
  // Tech MNCs & Startups
  {
    organization: "Google",
    institution_type: "COMPANY",
    title: "Google Software Engineering & STEP Internships",
    url: "https://www.google.com/about/careers/applications/students/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Official Google student internships in Software Engineering, Systems, and AI/ML with stipend and mentorship."
  },
  {
    organization: "Amazon",
    institution_type: "COMPANY",
    title: "Amazon SDE Intern — Student Programs",
    url: "https://www.amazon.jobs/en/teams/internships-for-students",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Amazon Software Development Engineer internship opportunities for B.Tech/M.Tech students across Bengaluru, Hyderabad, and global hubs."
  },
  {
    organization: "NVIDIA",
    institution_type: "COMPANY",
    title: "NVIDIA University Recruiting & Engineering Internships",
    url: "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "NVIDIA paid internships across deep learning, systems software, CUDA, networking, and security."
  },
  {
    organization: "Atlassian",
    institution_type: "COMPANY",
    title: "Atlassian University Engineering Internships",
    url: "https://www.atlassian.com/company/careers/students",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Atlassian software engineering summer internships in Bengaluru and remote hubs with competitive stipend."
  },
  {
    organization: "Razorpay",
    institution_type: "STARTUP",
    title: "Razorpay Engineering & Product Internships",
    url: "https://razorpay.com/jobs/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "FinTech engineering, backend, and security internships at Razorpay with paid stipend."
  },
  {
    organization: "Postman",
    institution_type: "STARTUP",
    title: "Postman Software Engineering Internships",
    url: "https://www.postman.com/company/careers/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "API platform engineering internships at Postman for backend, distributed systems, and developer tooling."
  },
  {
    organization: "Y Combinator Startups",
    institution_type: "STARTUP",
    title: "YC Work at a Startup — Engineering & AI Internships",
    url: "https://www.workatastartup.com/",
    category: "SUMMER_INTERNSHIP",
    source_type: "PAGE_LINK",
    snippet: "Direct engineering, AI, and security internships at vetted Y Combinator startups with founder access."
  }
];

function extractResumeQuerySignals(profile = {}, db = null) {
  const skills = String(profile.skills || "Python, C++, JavaScript, Machine Learning, Backend")
    .split(/[,;\n|/]+/)
    .map(s => s.trim())
    .filter(s => s.length >= 2);
  const interests = String(profile.technical_interests || profile.research_interests || "Software Engineering, AI")
    .split(/[,;\n|/]+/)
    .map(s => s.trim())
    .filter(s => s.length >= 2);
  const roles = String(profile.target_roles || "Software Engineering Intern, AI/ML Intern, Backend Intern")
    .split(/[,;\n|/]+/)
    .map(s => s.trim())
    .filter(Boolean);

  let projectTechs = [];
  if (db) {
    try {
      const rows = db.prepare("SELECT tech_stack FROM profile_projects WHERE profile_id = 1").all();
      projectTechs = rows
        .flatMap(r => String(r.tech_stack || "").split(/[,;\n|/]+/))
        .map(s => s.trim())
        .filter(s => s.length >= 2);
    } catch {}
  }

  const topSkills = [...new Set([...projectTechs, ...skills])].slice(0, 5);
  const primarySkillPair = topSkills.slice(0, 2).join(" ") || "Python Software";
  const primaryRole = roles[0] || "Software Engineering Intern";
  const secondaryRole = roles[1] || "Backend AI Intern";
  const primaryInterest = interests[0] || "Software Engineering";
  const locationTokens = String(profile.preferred_locations || "India, Remote")
    .split(/[,;]+/)
    .map(s => s.trim())
    .filter(Boolean);
  const primaryLocation = locationTokens[0] || "India";

  return {
    topSkills,
    primarySkillPair,
    primaryRole,
    secondaryRole,
    primaryInterest,
    primaryLocation,
    branch: (profile.branch || "Computer Science").split(/\band\b|,/i)[0].trim()
  };
}

function buildPersonalizedSearchLaunchers(profile = {}, db = null) {
  const sig = extractResumeQuerySignals(profile, db);
  const skillClause = sig.topSkills.slice(0, 3).join(" OR ");
  const roleKeyword = sig.primaryRole.replace(/\bIntern(?:ship)?\b/i, "").trim() || "Software Engineer";
  const location = sig.primaryLocation || "India";

  return [
    {
      id: "linkedin-jobs",
      platform: "LinkedIn Jobs",
      badge: "Verified Company & Startup Listings",
      description: `Live LinkedIn internships filtered to ${roleKeyword} + ${sig.topSkills.slice(0, 2).join(", ")} in ${location}`,
      url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`${roleKeyword} intern ${sig.topSkills.slice(0, 2).join(" ")}`)}&location=${encodeURIComponent(location)}&f_E=1`
    },
    {
      id: "linkedin-people-posts",
      platform: "LinkedIn Hiring Posts (Founders & Managers)",
      badge: "Direct People Signals",
      description: `Recent posts by founders, CTOs, and recruiters hiring ${roleKeyword} interns (${sig.topSkills.slice(0, 2).join(", ")})`,
      url: `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(`"hiring" "intern" (${skillClause})`)}&sortBy=%22date_posted%22`
    },
    {
      id: "yc-workatastartup",
      platform: "YC Work at a Startup",
      badge: "Vetted Startups",
      description: `Direct engineering & AI internships at Y Combinator startups matching ${sig.primarySkillPair}`,
      url: `https://www.workatastartup.com/jobs?query=${encodeURIComponent(`${roleKeyword} intern ${sig.topSkills[0] || ""}`)}`
    },
    {
      id: "wellfound",
      platform: "Wellfound (AngelList Talent)",
      badge: "Startups & Seed-Series B",
      description: `High-growth startup internships in ${location} & Remote`,
      url: `https://wellfound.com/jobs?query=${encodeURIComponent(`${roleKeyword} intern`)}`
    },
    {
      id: "ats-greenhouse-lever",
      platform: "Greenhouse & Lever ATS Boards",
      badge: "Direct Official Company Portals",
      description: `Official company ATS pages (no middleman aggregators) matching ${sig.topSkills.slice(0, 2).join(", ")}`,
      url: `https://www.google.com/search?q=${encodeURIComponent(`(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) ("intern" OR "internship") (${skillClause})`)}`
    },
    {
      id: "mnc-careers",
      platform: "Big Tech & MNC Career Portals",
      badge: "Official MNC Portals",
      description: `Direct listings on Google, Amazon, Microsoft, NVIDIA, Atlassian & Adobe careers`,
      url: `https://www.google.com/search?q=${encodeURIComponent(`(site:careers.google.com OR site:amazon.jobs OR site:careers.microsoft.com OR site:atlassian.com/company/careers OR site:nvidia.com) ("intern" OR "internship") ${sig.topSkills[0] || "software"}`)}`
    }
  ];
}

class DiscoveryEngine {
  constructor(db) {
    this.db = db;
  }

  getQueries() {
    return DISCOVERY_QUERIES;
  }

  /**
   * Generates specification-driven internet search queries from the user's
   * profile and explicit discovery parameters.
   */
  buildSpecDrivenQueries(profile = {}, specs = {}) {
    const scope = (specs.institution_scope || profile.target_company_types || "ALL").toUpperCase();
    const season = specs.season || profile.target_season || "Summer 2027";
    const yearToken = season.includes("2027") ? "2027" : (season.includes("2026") ? "2026" : "2027");
    const customKeywords = String(specs.keywords || "").trim();

    const sig = extractResumeQuerySignals(profile, this.db);
    const focusTerm = customKeywords || `${sig.primaryRole} ${sig.primarySkillPair}`;

    const queries = [];

    if (customKeywords) {
      queries.push({
        category: "CUSTOM_SPEC",
        query: `${customKeywords} undergraduate internship fellowship ${yearToken} IIT NIT IIIT`
      });
    }

    if (scope === "ALL" || scope === "TECH_MNC") {
      queries.push({
        category: "TECH_MNC",
        query: `(site:careers.google.com OR site:amazon.jobs OR site:careers.microsoft.com OR site:nvidia.com OR site:atlassian.com) intern ${sig.primarySkillPair} ${yearToken}`
      });
      queries.push({
        category: "TECH_MNC",
        query: `(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) "${sig.primaryRole}" ${sig.topSkills[0] || "software"} ${sig.primaryLocation}`
      });
    }

    if (scope === "ALL" || scope === "STARTUP") {
      queries.push({
        category: "STARTUP",
        query: `(site:workatastartup.com OR site:wellfound.com OR site:jobs.ashbyhq.com) intern ${sig.primarySkillPair}`
      });
      queries.push({
        category: "STARTUP",
        query: `tech startup software engineering AI intern ${sig.primarySkillPair} ${sig.primaryLocation} apply`
      });
    }

    if (scope === "ALL" || scope === "LINKEDIN_PEOPLE") {
      queries.push({
        category: "LINKEDIN_JOBS",
        query: `site:linkedin.com/jobs/view "${sig.primaryRole}" ${sig.topSkills[0] || "software"} ${sig.primaryLocation}`
      });
      queries.push({
        category: "LINKEDIN_PEOPLE",
        query: `site:linkedin.com/posts hiring intern ${sig.primarySkillPair} ${sig.primaryLocation}`
      });
    }

    if (scope === "ALL" || scope === "ACADEMIC" || scope === "IIT") {
      queries.push({
        category: "IIT",
        query: `IIT summer research internship ${yearToken} SURGE SPARK SFP SRIP ${customKeywords || ""}`.trim()
      });
      queries.push({
        category: "IIT",
        query: `site:ac.in IIT summer research internship ${yearToken}`.trim()
      });
    }

    if (scope === "ALL" || scope === "ACADEMIC" || scope === "NIT") {
      queries.push({
        category: "NIT",
        query: `NIT Trichy Surathkal Warangal Rourkela Calicut MNNIT summer research internship ${yearToken} ${customKeywords || ""}`.trim()
      });
      queries.push({
        category: "NIT",
        query: `National Institute of Technology summer internship portal apply ${yearToken}`
      });
    }

    if (scope === "ALL" || scope === "ACADEMIC" || scope === "IIIT") {
      queries.push({
        category: "IIIT",
        query: `IIIT Hyderabad Delhi Bangalore Allahabad Sri City Nagpur summer research internship ${yearToken} ${customKeywords || ""}`.trim()
      });
      queries.push({
        category: "IIIT",
        query: `site:ac.in IIIT summer research internship ${yearToken}`
      });
    }

    if (scope === "ALL" || scope === "ACADEMIC" || scope === "GOV") {
      queries.push({
        category: "GOV_RESEARCH",
        query: `IASc INSA NASI JNCASR DRDO ISRO CSIR IndiaAI AICTE fellowship internship ${yearToken}`
      });
      queries.push({
        category: "GOV_RESEARCH",
        query: `IISc IISER BARC C-DAC TIFR summer research fellowship internship ${yearToken} ${customKeywords || ""}`.trim()
      });
    }

    if ((scope === "ALL" || scope === "ACADEMIC" || scope === "INTERNATIONAL") && (profile.open_to_international !== 0) && specs.region !== "India") {
      queries.push({
        category: "GLOBAL_RESEARCH",
        query: `CERN ETH SSRF DAAD RISE MIT MSRP Max Planck summer research internship ${yearToken}`
      });
    }

    if (specs.useProfileSpecs !== false && !customKeywords) {
      queries.push({
        category: "PROFILE_MATCH",
        query: `${focusTerm} undergraduate research internship India IIT NIT IIIT ${yearToken}`
      });
    }

    return queries;
  }

  /**
   * Executes broad discovery (live internet search + official institutional catalog),
   * deduplicates into discovered_urls, and optionally fetches, refines, and classifies
   * new opportunities into the main catalog.
   */
  async runDiscovery(runType = "SEARCH", customQuery = null, options = {}) {
    const profile = this.db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
    const specs = options.specs || {};
    const scope = (specs.institution_scope || "ALL").toUpperCase();

    const specQueries = customQuery
      ? [{ category: "CUSTOM", query: customQuery }]
      : this.buildSpecDrivenQueries(profile, specs);

    const runSummaryLabel = customQuery || `${scope} (${specQueries.length} queries)`;

    // Create run record
    const runRes = this.db.prepare(`
      INSERT INTO discovery_runs (run_type, query_or_target, urls_found, new_urls, status)
      VALUES (?, ?, 0, 0, 'RUNNING')
    `).run(runType, runSummaryLabel);
    const runId = runRes.lastInsertRowid;

    let urlsFound = 0;
    let newUrls = 0;
    let providersUsed = [];
    let ingestResult = { processed: 0, created: 0, updated: 0, ignored: 0, opportunities: [] };

    try {
      const candidatesMap = new Map();

      const addCandidate = (item) => {
        const canon = canonicalizeUrl(item.url);
        if (!canon || candidatesMap.has(canon)) return;
        const inst = findInstitutionByUrlOrText(item.url, `${item.organization || ""} ${item.title || ""}`);
        const instType = item.institution_type || (inst ? inst.organization_type : "OTHER");
        const authScore = item.authenticity_hint || evaluateSourceWithHeuristics({
          url: item.url,
          name: item.title || "",
          organization: item.organization || (inst ? inst.name : ""),
          organization_type: instType
        }).authenticity_score;

        candidatesMap.set(canon, {
          url: item.url,
          title: item.title || "",
          snippet: item.snippet || "",
          source_type: item.source_type || "SEARCH_RESULT",
          organization: item.organization || (inst ? inst.name : ""),
          institution_type: instType,
          authenticity_score: authScore
        });
      };

      // 1. Live Internet Search Sweep (unless offlineOnly is passed by deterministic tests)
      if (!options.offlineOnly && runType !== "RSS") {
        const searchSweep = await runInternetSearchSweep(specQueries, {
          maxQueries: options.maxQueries || 10,
          concurrency: options.concurrency || 3,
          timeoutMs: options.timeoutMs || 7000,
          useBing: options.useBing !== false,
          useGeminiGrounding: Boolean(options.useGeminiGrounding),
          db: this.db,
          actorKey: options.actorKey || "discovery-search",
          userApiKey: options.userApiKey || ""
        });
        providersUsed = searchSweep.providersUsed;
        for (const hit of searchSweep.results) {
          addCandidate({
            url: hit.url,
            title: hit.title,
            snippet: hit.snippet,
            source_type: "SEARCH_RESULT",
            organization: hit.organization,
            institution_type: hit.institution_type,
            authenticity_hint: hit.authenticity_hint
          });
        }
      }

      // 2. Include matching official institutional catalog portals for the selected scope
      for (const target of KNOWN_OFFICIAL_DISCOVERY_TARGETS) {
        const tType = target.institution_type || "OTHER";
        const includeTarget =
          scope === "ALL" ||
          (scope === "ACADEMIC" && ["IIT", "NIT", "IIIT", "GOV_RESEARCH", "INTL_UNIV", "INTL_RESEARCH"].includes(tType)) ||
          (scope === "IIT" && tType === "IIT") ||
          (scope === "NIT" && tType === "NIT") ||
          (scope === "IIIT" && tType === "IIIT") ||
          (scope === "GOV" && tType === "GOV_RESEARCH") ||
          (scope === "TECH_MNC" && tType === "COMPANY") ||
          (scope === "STARTUP" && tType === "STARTUP") ||
          (scope === "INTERNATIONAL" && ["INTL_UNIV", "INTL_RESEARCH", "COMPANY"].includes(tType));
        if (includeTarget) {
          addCandidate(target);
        }
      }

      if (runType === "RSS") {
        const rssSources = this.db.prepare("SELECT * FROM sources WHERE source_type = 'RSS_FEED' AND status = 'APPROVED'").all();
        const feedTargets = [
          ...rssSources.map(s => ({ organization: s.organization, institution_type: s.organization_type, url: s.url })),
          { organization: "IIT Kharagpur", institution_type: "IIT", url: "https://www.iitkgp.ac.in/announcements/feed" }
        ];
        const seenFeeds = new Set();
        for (const feed of feedTargets) {
          if (!feed.url || seenFeeds.has(feed.url)) continue;
          seenFeeds.add(feed.url);
          try {
            const resp = await safeFetch(feed.url, { timeoutMs: 7000 });
            if (resp.ok && resp.text) {
              providersUsed.push("RSS/Atom");
              const items = parseRss(resp.text, feed.url);
              for (const item of items.slice(0, 10)) {
                addCandidate({
                  organization: feed.organization,
                  institution_type: feed.institution_type || "OTHER",
                  title: item.title,
                  url: item.link,
                  source_type: "RSS_FEED",
                  snippet: item.description.slice(0, 300)
                });
              }
            }
          } catch {
            addCandidate({
              organization: feed.organization,
              institution_type: feed.institution_type || "OTHER",
              title: `${feed.organization} Announcements Feed`,
              url: feed.url,
              source_type: "RSS_FEED",
              snippet: `Official RSS/Atom feed for ${feed.organization}.`
            });
          }
        }
        providersUsed = [...new Set(providersUsed)];
      }

      const candidates = [...candidatesMap.values()];
      urlsFound = candidates.length;

      const insertUrl = this.db.prepare(`
        INSERT INTO discovered_urls (
          url, title, snippet, source_type, discovery_run_id,
          organization, institution_type, authenticity_score, status
        )
        VALUES (
          @url, @title, @snippet, @source_type, @discovery_run_id,
          @organization, @institution_type, @authenticity_score, 'NEW'
        )
        ON CONFLICT(url) DO NOTHING
      `);

      for (const item of candidates) {
        const res = insertUrl.run({
          url: item.url,
          title: item.title,
          snippet: item.snippet,
          source_type: item.source_type,
          discovery_run_id: runId,
          organization: item.organization,
          institution_type: item.institution_type,
          authenticity_score: item.authenticity_score
        });
        if (res.changes > 0) newUrls++;
      }

      // 3. Auto-Fetch, Refine & Classify queued URLs into Opportunities
      if (options.autoIngest && !options.offlineOnly) {
        ingestResult = await this.processDiscoveryQueue({
          limit: options.ingestLimit || 15,
          allowAggregators: Boolean(options.allowAggregators),
          timeoutMs: options.fetchTimeoutMs || 6000
        });
      }

      this.db.prepare(`
        UPDATE discovery_runs 
        SET urls_found = ?, new_urls = ?, opportunities_created = ?, opportunities_updated = ?, providers_used = ?, status = 'COMPLETED'
        WHERE id = ?
      `).run(
        urlsFound,
        newUrls,
        ingestResult.created,
        ingestResult.updated,
        providersUsed.join(", "),
        runId
      );

      return {
        runId,
        query: runSummaryLabel,
        queriesRun: specQueries.map(q => q.query),
        providersUsed,
        urlsFound,
        newUrls,
        opportunitiesCreated: ingestResult.created,
        opportunitiesUpdated: ingestResult.updated,
        ignoredCount: ingestResult.ignored,
        refinedOpportunities: ingestResult.opportunities,
        status: "COMPLETED"
      };
    } catch (err) {
      this.db.prepare(`
        UPDATE discovery_runs 
        SET status = 'FAILED', error_message = ?
        WHERE id = ?
      `).run(err.message, runId);
      throw err;
    }
  }

  /**
   * Fetches, refines, verifies, deduplicates, and classifies queued URLs from `discovered_urls`.
   */
  async processDiscoveryQueue(options = {}) {
    const limit = options.limit || 15;
    const queue = this.db.prepare(`
      SELECT * FROM discovered_urls
      WHERE status = 'NEW'
      ORDER BY authenticity_score DESC, id DESC
      LIMIT ?
    `).all(limit);

    let processed = 0;
    let created = 0;
    let updated = 0;
    let ignored = 0;
    const opportunities = [];
    const seenSublinks = new Set();

    // Process in small concurrent batches for fast completion
    const batchSize = options.concurrency || 4;
    for (let i = 0; i < queue.length; i += batchSize) {
      const batch = queue.slice(i, i + batchSize);
      const batchOutcomes = await Promise.all(
        batch.map(row =>
          refineAndIngestCandidate(this.db, row, options)
            .then(outcome => ({ row, outcome }))
            .catch(err => ({
              row,
              outcome: { status: "IGNORED", reason: err.message, authenticity_score: row.authenticity_score || 0 }
            }))
        )
      );

      for (const { row, outcome } of batchOutcomes) {
        processed++;
        if (outcome.status === "EXTRACTED") {
          if (outcome.action === "created") created++;
          else updated++;

          this.db.prepare(`
            UPDATE discovered_urls
            SET status = 'EXTRACTED', opportunity_id = ?, authenticity_score = ?
            WHERE id = ?
          `).run(outcome.opportunity_id, outcome.authenticity_score || row.authenticity_score || 0, row.id);

          opportunities.push({
            ...outcome.opportunity,
            match_score: outcome.match_score,
            eligibility_status: outcome.eligibility_status
          });

          // Enqueue discovered internship sublinks for future crawl sweeps
          for (const sub of (outcome.sublinks || []).slice(0, 2)) {
            if (seenSublinks.has(sub)) continue;
            seenSublinks.add(sub);
            this.db.prepare(`
              INSERT INTO discovered_urls (url, title, snippet, source_type, organization, institution_type, authenticity_score, status)
              VALUES (?, ?, ?, 'PAGE_LINK', ?, ?, ?, 'NEW')
              ON CONFLICT(url) DO NOTHING
            `).run(
              sub,
              `${row.organization || outcome.opportunity.organization} — Internship Subpage`,
              `Discovered via ${row.url}`,
              row.organization || outcome.opportunity.organization,
              row.institution_type || outcome.opportunity.institution_type || "OTHER",
              outcome.authenticity_score || 85
            );
          }
        } else {
          ignored++;
          this.db.prepare(`
            UPDATE discovered_urls
            SET status = 'IGNORED', rejection_reason = ?, authenticity_score = ?
            WHERE id = ?
          `).run(outcome.reason || "Filtered out during refinement", outcome.authenticity_score || row.authenticity_score || 0, row.id);
        }
      }
    }

    // Rank extracted opportunities by user match score
    opportunities.sort((a, b) => (b.match_score || 0) - (a.match_score || 0));

    // Sync researcher <-> opportunity links automatically
    try { syncResearcherOpportunityLinks(this.db); } catch {}

    return { processed, created, updated, ignored, opportunities };
  }

  getDiscoveryStats() {
    const totalRuns = this.db.prepare("SELECT COUNT(*) AS n FROM discovery_runs").get().n;
    const totalUrls = this.db.prepare("SELECT COUNT(*) AS n FROM discovered_urls").get().n;
    const newUrls = this.db.prepare("SELECT COUNT(*) AS n FROM discovered_urls WHERE status='NEW'").get().n;
    const extractedUrls = this.db.prepare("SELECT COUNT(*) AS n FROM discovered_urls WHERE status='EXTRACTED'").get().n;
    const ignoredUrls = this.db.prepare("SELECT COUNT(*) AS n FROM discovered_urls WHERE status='IGNORED'").get().n;
    const latestRuns = this.db.prepare("SELECT * FROM discovery_runs ORDER BY id DESC LIMIT 6").all();
    return { totalRuns, totalUrls, newUrls, extractedUrls, ignoredUrls, latestRuns };
  }
}

module.exports = {
  DiscoveryEngine,
  DISCOVERY_QUERIES,
  KNOWN_OFFICIAL_DISCOVERY_TARGETS,
  buildPersonalizedSearchLaunchers,
  extractResumeQuerySignals
};
