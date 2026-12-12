const assert = require("assert");
const path = require("path");
const { initDb } = require("../db");
const { setupSchema } = require("../lib/schema");
const { seedDatabase } = require("../lib/seed-data");
const { isPrivateIP, validateUrl } = require("../lib/ssrf");
const { calculateMatchScore, evaluateEligibility, calculateFeasibilityScore, calculateFundingScore } = require("../lib/matcher");
const { verifyOpportunity, isAuthoritativeDomain } = require("../lib/verification");
const { extractWithHeuristics, isGenuineInternshipNotice } = require("../lib/extractor");
const { classifyFunding, extractFundingComponentsFromText } = require("../lib/funding");
const { DiscoveryEngine } = require("../lib/discovery");
const { ReminderManager } = require("../lib/reminders");
const { parsePdfBuffer, extractProfileFromResume, extractResumeWithHeuristics } = require("../lib/resume");
const { evaluateSourceWithHeuristics, auditAndApplySourceApproval } = require("../lib/source-verifier");
const { INSTITUTIONS_CATALOG, findInstitutionByUrlOrText } = require("../lib/institutions-catalog");
const { parseDuckDuckGoLiteHtml, parseBingRssXml, classifySearchHost } = require("../lib/search-adapter");
const { upsertOpportunity, refineAndIngestCandidate, stripHtml } = require("../lib/ingestor");
const { canonicalizeUrl } = require("../lib/url-utils");
const { evaluateExternalInternship, extractImageTextLocally, detectRedFlags, extractOfficialLinksFromContent } = require("../lib/evaluator");
const { generateStructuredJson, clearCooldowns } = require("../lib/ai-provider");

async function runTests() {
  console.log("==========================================");
  console.log("OPPORTUNITY RADAR — TEST SUITE");
  console.log("==========================================\n");

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  // 1. SSRF & Security Tests
  console.log("[1] SSRF Protection Tests:");
  test("Blocks loopback IPv4 (127.0.0.1)", () => {
    assert.strictEqual(isPrivateIP("127.0.0.1"), true);
  });
  test("Blocks RFC1918 Private IPs (10.x, 172.16.x, 192.168.x)", () => {
    assert.strictEqual(isPrivateIP("10.0.0.1"), true);
    assert.strictEqual(isPrivateIP("172.20.10.2"), true);
    assert.strictEqual(isPrivateIP("192.168.1.1"), true);
  });
  test("Blocks Cloud Metadata IP (169.254.169.254)", () => {
    assert.strictEqual(isPrivateIP("169.254.169.254"), true);
  });
  test("Allows public IP addresses", () => {
    assert.strictEqual(isPrivateIP("8.8.8.8"), false);
    assert.strictEqual(isPrivateIP("142.250.190.46"), false);
  });
  await asyncTest("URL validator blocks localhost & internal hosts", async () => {
    const res = await validateUrl("http://localhost:8080/secret");
    assert.strictEqual(res.valid, false);
    assert.match(res.error, /prohibited/i);
  });

  // 2. Database & Schema
  console.log("\n[2] Database & Schema Tests:");
  const testDb = initDb(path.join(__dirname, "test-radar.db"));
  test("Setup schema runs cleanly with global columns and funding tables", () => {
    setupSchema(testDb);
    const tables = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);
    assert.ok(tables.includes("opportunities"));
    assert.ok(tables.includes("opportunity_funding"));
    assert.ok(tables.includes("researchers"));
    assert.ok(tables.includes("sources"));
    assert.ok(tables.includes("profile"));
    assert.ok(tables.includes("opportunity_evidence"));
    assert.ok(tables.includes("applications"));
    assert.ok(tables.includes("reminders"));
    assert.ok(tables.includes("discovery_runs"));
    assert.ok(tables.includes("discovered_urls"));
  });

  test("Seed database populates initial authentic data with global coverage", () => {
    seedDatabase(testDb);
    const oppCount = testDb.prepare("SELECT COUNT(*) AS n FROM opportunities").get().n;
    const resCount = testDb.prepare("SELECT COUNT(*) AS n FROM researchers").get().n;
    const orgCount = testDb.prepare("SELECT COUNT(*) AS n FROM organizations").get().n;
    const fundingCount = testDb.prepare("SELECT COUNT(*) AS n FROM opportunity_funding").get().n;
    assert.ok(oppCount >= 10, `Expected >= 10 opps, got ${oppCount}`);
    assert.ok(resCount >= 8, `Expected >= 8 researchers, got ${resCount}`);
    assert.ok(orgCount >= 40, `Expected >= 40 orgs, got ${orgCount}`);
    assert.ok(fundingCount >= 15, `Expected >= 15 funding components, got ${fundingCount}`);
  });

  // 3. Matching & Eligibility Engine
  console.log("\n[3] Eligibility & Matching Engine Tests:");
  const testProfile = {
    degree: "B.Tech",
    branch: "Computer Science and Engineering",
    institution: "MMMUT",
    country: "India",
    current_year: 2,
    graduation_year: 2029,
    cgpa: 8.5,
    skills: "Python, C++, Linux, Git, SQL, Network Security, Machine Learning",
    technical_interests: "Cybersecurity, AI/ML, Computer Networks, Systems",
    research_interests: "Network Security, Cryptography, Intrusion Detection",
    funding_preference: "PRIORITIZE_PAID",
    willing_to_relocate: 1,
    passport_held: 1,
    open_to_international: 1
  };

  test("Evaluates undergraduate CSE 2nd year candidate as ELIGIBLE for matched opp", () => {
    const opp = {
      title: "IIT Kanpur SURGE",
      degree_requirements: "B.Tech / B.E.",
      branch_requirements: "Computer Science, IT",
      year_requirements: "2nd or 3rd year",
      cgpa_requirements: "7.5",
      eligibility: "B.Tech CSE students in 2nd/3rd year with CGPA >= 7.5"
    };
    const elig = evaluateEligibility(testProfile, opp);
    assert.strictEqual(elig.status, "ELIGIBLE");
  });

  test("Flags INELIGIBLE when academic branch is incompatible", () => {
    const opp = {
      title: "Civil Materials Project",
      degree_requirements: "B.Tech",
      branch_requirements: "Civil Engineering only",
      year_requirements: "2nd year",
      cgpa_requirements: "6.0"
    };
    const elig = evaluateEligibility(testProfile, opp);
    assert.strictEqual(elig.status, "INELIGIBLE");
  });

  test("Calculates 0-100 relevance match score with explainable factors", () => {
    const opp = {
      title: "IIT Bombay Cybersecurity & Open Source Fellowship",
      organization: "IIT Bombay",
      department: "Computer Science and Engineering",
      category: "FELLOWSHIP",
      funding: "PAID",
      funding_classification: "SUBSTANTIALLY_FUNDED",
      deadline: "2027-03-15",
      official_url: "https://fossee.in/fellowship",
      description: "Research fellowship in network security, applied cryptography and Linux systems.",
      skills_required: "Linux, Python, C++, Network Security",
      verification_status: "VERIFIED",
      degree_requirements: "B.Tech",
      branch_requirements: "Computer Science"
    };
    const match = calculateMatchScore(testProfile, opp);
    assert.ok(match.score >= 70, `Expected score >= 70, got ${match.score}`);
    assert.ok(match.breakdown.length >= 4);
    assert.ok(match.factors.research_interest > 0);
    assert.ok(match.factors.skills > 0);
  });

  // 4. Verification Engine
  console.log("\n[4] Verification Engine Tests:");
  test("Authoritative domain check recognizes IIT, Gov, and International domains", () => {
    assert.strictEqual(isAuthoritativeDomain("https://sfp.iitm.ac.in/apply"), true);
    assert.strictEqual(isAuthoritativeDomain("https://drdo.gov.in/careers"), true);
    assert.strictEqual(isAuthoritativeDomain("https://home.cern/summer-student-programme"), true);
    assert.strictEqual(isAuthoritativeDomain("https://inf.ethz.ch/studies/summer-research-fellowship.html"), true);
    assert.strictEqual(isAuthoritativeDomain("https://oge.mit.edu/msrp"), true);
    assert.strictEqual(isAuthoritativeDomain("https://random-blog.com/internship"), false);
  });

  test("Marks past deadline opportunity as CLOSED and STALE", () => {
    const oldOpp = {
      deadline: "2025-01-01",
      official_url: "https://surge.iitk.ac.in/",
      application_status: "OPEN",
      verification_status: "VERIFIED"
    };
    const res = verifyOpportunity(oldOpp, 2);
    assert.strictEqual(res.application_status, "CLOSED");
    assert.strictEqual(res.verification_status, "STALE");
  });

  // 5. Extractor & Evidence Generation
  console.log("\n[5] Extractor & Evidence Generation Tests:");
  test("Heuristic extraction extracts deadline, stipend and evidence snippets without fabricating", () => {
    const rawText = `
      IIT Roorkee SPARK Summer Internship Programme 2027.
      Applications are invited from undergraduate students.
      Eligibility: Students currently enrolled in 2nd year B.Tech in Computer Science with CGPA 7.5.
      Stipend: Rs. 2,500 per week for 8 weeks.
      Last date: 2027-03-31. Apply online at official portal.
    `;
    const extracted = extractWithHeuristics({
      text: rawText,
      url: "https://spark.iitr.ac.in/",
      organizationHint: "IIT Roorkee",
      titleHint: "SPARK Summer Internship"
    });

    assert.strictEqual(extracted.organization, "IIT Roorkee");
    assert.strictEqual(extracted.funding, "PAID");
    assert.strictEqual(extracted.deadline, "2027-03-31");
    assert.ok(extracted.evidence.length >= 2);
  });

  // 6. Discovery Engine & Deduplication
  console.log("\n[6] Discovery Engine & Deduplication Tests:");
  const discovery = new DiscoveryEngine(testDb);
  await asyncTest("Discovery run inserts discovered URLs without duplicates", async () => {
    const res1 = await discovery.runDiscovery("SEARCH", null, { offlineOnly: true });
    assert.ok(res1.urlsFound > 0);

    const res2 = await discovery.runDiscovery("SEARCH", null, { offlineOnly: true });
    assert.strictEqual(res2.newUrls, 0, "Duplicate URLs should be rejected");
  });

  // 7. Reminders Engine
  console.log("\n[7] Reminder Manager Tests:");
  const reminders = new ReminderManager(testDb);
  test("Generates deadline reminders without duplicate inserts", () => {
    const list1 = reminders.generateReminders();
    assert.ok(Array.isArray(list1));
    const list2 = reminders.generateReminders();
    assert.strictEqual(list1.length, list2.length);
  });

  // 8. Resume PDF & Profile Extraction
  console.log("\n[8] PDF Resume Parsing & Profile Extraction Tests:");
  await asyncTest("parsePdfBuffer extracts text from a binary PDF stream", async () => {
    const pdfData = Buffer.from(
      '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>/Contents 4 0 R>>endobj\n4 0 obj<</Length 100>>stream\nBT /F1 12 Tf 72 712 Td (Aarav Sharma B.Tech Computer Science MMMUT CGPA 8.92 Python C++ Docker Linux) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000216 00000 n \ntrailer<</Size 5/Root 1 0 R>>\nstartxref\n365\n%%EOF'
    );
    const text = await parsePdfBuffer(pdfData);
    assert.ok(text.includes("Aarav Sharma") || text.includes("Computer Science"));
  });

  test("extractResumeWithHeuristics extracts full candidate profile from resume text", () => {
    const resumeText = `
      AARAV SHARMA
      Email: aarav@example.com | Phone: +91 9123456789 | Location: Gorakhpur
      
      EDUCATION
      Madan Mohan Malaviya University of Technology (MMMUT), Gorakhpur
      Bachelor of Technology (B.Tech) in Computer Science and Engineering
      Year of Study: 2nd Year | Expected Graduation: 2029
      CGPA: 8.92 / 10.0
      
      TECHNICAL SKILLS
      Languages: Python, C++, C, JavaScript, SQL, Bash
      Developer Tools: Git, Linux, Docker, Wireshark, SQLite
      Libraries: PyTorch, TensorFlow, OpenCV
      
      AREAS OF INTEREST
      Cybersecurity, Network Security, Cryptography, Artificial Intelligence, Digital Forensics
    `;

    const profile = extractResumeWithHeuristics(resumeText);
    assert.strictEqual(profile.degree, "B.Tech");
    assert.strictEqual(profile.branch, "Computer Science and Engineering");
    assert.strictEqual(profile.institution, "Madan Mohan Malaviya University of Technology");
    assert.strictEqual(profile.current_year, 2);
    assert.strictEqual(profile.graduation_year, 2029);
    assert.strictEqual(profile.cgpa, 8.92);
    assert.ok(profile.skills.includes("Linux"));
    assert.ok(profile.skills.includes("Docker"));
    assert.ok(profile.languages.includes("Python"));
    assert.ok(profile.languages.includes("C++"));
    assert.ok(profile.technical_interests.includes("Cybersecurity"));
    assert.ok(profile.research_interests.includes("Cryptography") || profile.research_interests.includes("Security"));
  });

  // 9. AI Source Authenticity & Auto-Approval Tests
  console.log("\n[9] AI Source Authenticity & Auto-Approval Tests:");
  test("Calculates authenticity score > 85% for official IIT portal", () => {
    const res = evaluateSourceWithHeuristics({
      name: "IIT Madras Summer Fellowship Portal",
      organization: "IIT Madras",
      url: "https://sfp.iitm.ac.in/",
      organization_type: "IIT"
    });
    assert.ok(res.authenticity_score >= 85, `Expected score >= 85, got ${res.authenticity_score}`);
    assert.strictEqual(res.is_official, true);
    assert.strictEqual(res.trust_level, "OFFICIAL_CONFIRMED");
  });

  test("Calculates authenticity score < 85% for third-party aggregator", () => {
    const res = evaluateSourceWithHeuristics({
      name: "Third-party Internship Blog",
      organization: "IIT Bombay",
      url: "https://careers360.com/iit-summer-internship",
      organization_type: "OTHER"
    });
    assert.ok(res.authenticity_score < 85, `Expected score < 85, got ${res.authenticity_score}`);
    assert.strictEqual(res.is_official, false);
  });

  await asyncTest("auditAndApplySourceApproval auto-approves sources with score >= 85%", async () => {
    const officialSrc = testDb.prepare(`
      INSERT INTO sources (name, organization, source_type, url, frequency, status, trust_level)
      VALUES ('IIT Kanpur SURGE Portal', 'IIT Kanpur', 'INTERNSHIP_PAGE', 'https://surge.iitk.ac.in/', 'WEEKLY', 'PENDING_REVIEW', 'OFFICIAL_DOMAIN_UNCONFIRMED')
    `).run();
    const srcRow = testDb.prepare("SELECT * FROM sources WHERE id = ?").get(officialSrc.lastInsertRowid);
    const auditRes = await auditAndApplySourceApproval(srcRow, testDb);
    assert.strictEqual(auditRes.auto_approved, true);
    assert.strictEqual(auditRes.status, "APPROVED");
    const updated = testDb.prepare("SELECT * FROM sources WHERE id = ?").get(srcRow.id);
    assert.strictEqual(updated.status, "APPROVED");
    assert.strictEqual(updated.trust_level, "OFFICIAL_CONFIRMED");
  });

  await asyncTest("auditAndApplySourceApproval leaves sources with score < 85% in PENDING_REVIEW", async () => {
    const untrustedSrc = testDb.prepare(`
      INSERT INTO sources (name, organization, source_type, url, frequency, status, trust_level)
      VALUES ('Random Blog Portal', 'DRDO', 'INTERNSHIP_PAGE', 'https://unverified-blog.com/drdo-internships', 'WEEKLY', 'PENDING_REVIEW', 'USER_ADDED_UNVERIFIED')
    `).run();
    const srcRow = testDb.prepare("SELECT * FROM sources WHERE id = ?").get(untrustedSrc.lastInsertRowid);
    const auditRes = await auditAndApplySourceApproval(srcRow, testDb);
    assert.strictEqual(auditRes.auto_approved, false);
    assert.strictEqual(auditRes.status, "PENDING_REVIEW");
    const updated = testDb.prepare("SELECT * FROM sources WHERE id = ?").get(srcRow.id);
    assert.strictEqual(updated.status, "PENDING_REVIEW");
  });

  // 10. Structured Funding Intelligence Tests
  console.log("\n[10] Structured Funding Intelligence Tests:");
  test("Classifies FULLY_FUNDED when stipend + accommodation + travel/tuition are verified", () => {
    const components = [
      { component: "STIPEND", is_covered: 1, is_unknown: 0, amount: "90 CHF/day" },
      { component: "ACCOMMODATION", is_covered: 1, is_unknown: 0, amount: "Hostel provided" },
      { component: "TRAVEL", is_covered: 1, is_unknown: 0, amount: "Return airfare" },
      { component: "TUITION", is_covered: 1, is_unknown: 0, amount: "0" }
    ];
    const res = classifyFunding(components, "CERN Summer Student Programme");
    assert.strictEqual(res.classification, "FULLY_FUNDED");
    assert.strictEqual(res.score, 1.0);
  });

  test("Refuses to label FULLY_FUNDED when accommodation is missing or unstated (marks STIPEND_ONLY)", () => {
    const components = [
      { component: "STIPEND", is_covered: 1, is_unknown: 0, amount: "Rs. 10,000/mo" },
      { component: "ACCOMMODATION", is_covered: 0, is_unknown: 0, amount: "Self-arranged" }
    ];
    const res = classifyFunding(components, "Generic stipend notice");
    assert.notStrictEqual(res.classification, "FULLY_FUNDED");
    assert.strictEqual(res.classification, "STIPEND_ONLY");
    assert.strictEqual(res.score, 0.5);
  });

  test("Classifies UNFUNDED when explicitly unpaid", () => {
    const components = [
      { component: "STIPEND", is_covered: 0, is_unknown: 0, amount: "0" },
      { component: "ACCOMMODATION", is_covered: 0, is_unknown: 0 }
    ];
    const res = classifyFunding(components, "Unpaid research notice");
    assert.strictEqual(res.classification, "UNFUNDED");
    assert.strictEqual(res.score, 0.05);
  });

  test("extractFundingComponentsFromText extracts structured components from text", () => {
    const noticeText = `
      ETH Zurich Student Summer Research Fellowship 2027.
      Fellows receive a monthly stipend of CHF 1,750 to cover living costs.
      Free accommodation is arranged in student housing.
      Return airfare travel reimbursement up to CHF 800 provided.
      Visa assistance and health insurance covered. No tuition fee charged.
    `;
    const comps = extractFundingComponentsFromText(noticeText, "https://inf.ethz.ch/");
    const compNames = comps.map(c => c.component);
    assert.ok(compNames.includes("STIPEND"));
    assert.ok(compNames.includes("ACCOMMODATION"));
    assert.ok(compNames.includes("TRAVEL"));
    assert.ok(compNames.includes("TUITION"));
    assert.ok(compNames.includes("VISA"));
  });

  // 11. Global Eligibility & Nationality Restriction Tests
  console.log("\n[11] Global Eligibility & Nationality Restriction Tests:");
  test("Allows Indian applicant for open international programme", () => {
    const opp = {
      title: "CERN Summer Student Programme",
      nationality_restrictions: "Open to all nationalities worldwide",
      degree_requirements: "B.Tech / Bachelor in STEM",
      branch_requirements: "Computer Science, Engineering",
      year_requirements: "2nd or 3rd year"
    };
    const elig = evaluateEligibility(testProfile, opp);
    assert.strictEqual(elig.status, "ELIGIBLE");
  });

  test("Flags INELIGIBLE when nationality restriction prohibits applicant", () => {
    const opp = {
      title: "US National Laboratory Fellowship",
      nationality_restrictions: "US Citizens Only due to security clearance",
      degree_requirements: "B.Tech",
      branch_requirements: "Computer Science",
      year_requirements: "2nd year"
    };
    const elig = evaluateEligibility(testProfile, opp);
    assert.strictEqual(elig.status, "INELIGIBLE");
  });

  test("Returns INSUFFICIENT_INFORMATION when eligibility is unstated", () => {
    const opp = {
      title: "Unspecified Academic Project",
      eligibility: ""
    };
    const elig = evaluateEligibility(testProfile, opp);
    assert.strictEqual(elig.status, "INSUFFICIENT_INFORMATION");
  });

  // 12. Summer 2027 Date Disambiguation Tests
  console.log("\n[12] Summer 2027 Date Disambiguation Tests:");
  test("Flags is_predicted_date when deadline year is in the past for Summer 2027 annual cycle", () => {
    const oldText = `
      Annual Summer Research Programme (Summer 2027 Cycle).
      Last date for previous year submission was 2025-02-15.
      New call will follow the same annual timeline.
    `;
    const res = extractWithHeuristics({
      text: oldText,
      url: "https://example.edu/summer-research",
      organizationHint: "CERN",
      titleHint: "Summer Student Programme"
    });
    assert.strictEqual(res.is_predicted_date, 1, "Prior year dates should be marked as predicted");
  });

  // 13. Practical Feasibility & Work Mode Tests
  console.log("\n[13] Practical Feasibility & Work Mode Tests:");
  test("Calculates high practical feasibility for remote opportunities", () => {
    const opp = {
      work_mode: "REMOTE",
      region: "North America",
      country: "United States"
    };
    const feas = calculateFeasibilityScore(testProfile, opp);
    assert.ok(feas.score >= 90, `Expected feasibility >= 90, got ${feas.score}`);
  });

  test("Considers visa and travel support for international on-site opportunities", () => {
    const oppWithVisa = {
      work_mode: "ON_SITE",
      region: "Europe",
      country: "Switzerland",
      visa_support: "Official Swiss visa documentation provided",
      funding_components: [{ component: "TRAVEL", is_covered: 1 }, { component: "ACCOMMODATION", is_covered: 1 }]
    };
    const feas1 = calculateFeasibilityScore(testProfile, oppWithVisa);

    const oppWithoutVisa = {
      work_mode: "ON_SITE",
      region: "Europe",
      country: "Switzerland",
      visa_support: "",
      funding_components: []
    };
    const feas2 = calculateFeasibilityScore(testProfile, oppWithoutVisa);

    assert.ok(feas1.score > feas2.score, "Opportunity with visa and housing support should score higher feasibility");
  });

  // 14. 5 Separate Scoring Dimensions Decoupling
  console.log("\n[14] 5 Separate Scoring Dimensions Decoupling Tests:");
  test("Separates Relevance, Eligibility, Funding, Feasibility, and Verification scores", () => {
    const opp = {
      title: "ETH Zurich SSRF Computer Science",
      organization: "ETH Zürich",
      category: "SUMMER_INTERNSHIP",
      region: "Europe",
      country: "Switzerland",
      work_mode: "ON_SITE",
      season: "Summer 2027",
      funding_classification: "FULLY_FUNDED",
      verification_status: "VERIFIED",
      skills_required: "Python, C++, Linux, Algorithms",
      degree_requirements: "B.Tech",
      branch_requirements: "Computer Science",
      year_requirements: "2nd year",
      deadline: "2027-02-01",
      official_url: "https://inf.ethz.ch/studies/summer-research-fellowship.html",
      visa_support: "Official visa assistance provided",
      funding_components: [
        { component: "STIPEND", is_covered: 1 },
        { component: "ACCOMMODATION", is_covered: 1 },
        { component: "TRAVEL", is_covered: 1 }
      ]
    };
    const res = calculateMatchScore(testProfile, opp);
    assert.ok(typeof res.relevance_score === "number");
    assert.ok(typeof res.funding_score === "number");
    assert.ok(typeof res.feasibility_score === "number");
    assert.ok(typeof res.eligibility.status === "string");
    assert.ok(typeof res.verification_status === "string");
    assert.strictEqual(res.eligibility.status, "ELIGIBLE");
    assert.strictEqual(res.funding_score, 100);
    assert.strictEqual(res.verification_status, "VERIFIED");
  });

  // 15. Broad Institutional Discovery, Internet Search & Refinement Tests
  console.log("\n[15] Broad Discovery, Internet Search & Refinement Tests:");
  test("Institutional catalog covers all IITs, NITs, IIITs, and Govt labs", () => {
    const types = new Set(INSTITUTIONS_CATALOG.map(i => i.organization_type));
    assert.ok(types.has("IIT"));
    assert.ok(types.has("NIT"));
    assert.ok(types.has("IIIT"));
    assert.ok(types.has("GOV_RESEARCH"));
    assert.ok(INSTITUTIONS_CATALOG.filter(i => i.organization_type === "IIT").length >= 23);
    assert.ok(INSTITUTIONS_CATALOG.filter(i => i.organization_type === "NIT").length >= 30);
    assert.ok(INSTITUTIONS_CATALOG.filter(i => i.organization_type === "IIIT").length >= 25);

    assert.strictEqual(isAuthoritativeDomain("https://www.nitt.edu/home/academics/internship/"), true);
    assert.strictEqual(isAuthoritativeDomain("https://iiitd.ac.in/placement/summer-internships"), true);
    assert.strictEqual(isAuthoritativeDomain("https://fellowship.indiaai.gov.in/"), true);
  });

  test("Identifies NIT, IIIT, and Government institutions from URL or title", () => {
    const nit = findInstitutionByUrlOrText("https://www.nitk.ac.in/internship", "");
    assert.strictEqual(nit.organization_type, "NIT");
    const iiit = findInstitutionByUrlOrText("https://www.iiitb.ac.in/summer-internship", "");
    assert.strictEqual(iiit.organization_type, "IIIT");
    const govt = findInstitutionByUrlOrText("https://www.jncasr.ac.in/academic/fandeprogrammes/srfp", "");
    assert.strictEqual(govt.organization_type, "GOV_RESEARCH");
  });

  test("Builds specification-driven internet search queries across IIT/NIT/IIIT/Govt", () => {
    const queries = discovery.buildSpecDrivenQueries(testProfile, {
      institution_scope: "ALL",
      keywords: "cybersecurity",
      season: "Summer 2027"
    });
    const combined = queries.map(q => q.query).join(" | ");
    assert.ok(combined.includes("IIT"), "Should include IIT queries");
    assert.ok(combined.includes("NIT"), "Should include NIT queries");
    assert.ok(combined.includes("IIIT"), "Should include IIIT queries");
    assert.ok(combined.includes("gov.in") || combined.includes("DRDO"), "Should include Govt queries");
    assert.ok(combined.includes("cybersecurity"), "Should include user custom keywords");
  });

  test("Parses DuckDuckGo Lite HTML & Bing RSS XML and filters junk/aggregator hosts", () => {
    const sampleDdgHtml = `
      <a rel="nofollow" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.nitt.edu%2Fhome%2Facademics%2Finternship%2F&amp;rut=abc" class='result-link'>NIT Trichy Summer Internship</a>
      <td class='result-snippet'>Official NIT Tiruchirappalli summer research internship notice.</td>
    `;
    const ddgHits = parseDuckDuckGoLiteHtml(sampleDdgHtml);
    assert.strictEqual(ddgHits.length, 1);
    assert.strictEqual(ddgHits[0].url, "https://www.nitt.edu/home/academics/internship/");

    const sampleBingXml = `<rss><channel><item><title>IIIT Allahabad Internship</title><link>https://internship.iiita.ac.in/</link><description>Apply for research internship</description></item></channel></rss>`;
    const bingHits = parseBingRssXml(sampleBingXml);
    assert.strictEqual(bingHits.length, 1);
    assert.strictEqual(bingHits[0].url, "https://internship.iiita.ac.in/");

    const hostAgg = classifySearchHost("https://www.csestack.org/summer-internship/");
    assert.strictEqual(hostAgg.isAggregator, true);
    assert.strictEqual(hostAgg.isOfficial, false);

    const hostOff = classifySearchHost("https://www.iiitb.ac.in/summer-internship");
    assert.strictEqual(hostOff.isOfficial, true);
    assert.strictEqual(hostOff.isAggregator, false);
  });

  test("Filters genuine internship notices from unrelated pages", () => {
    assert.strictEqual(isGenuineInternshipNotice("Applications invited for Summer Research Internship 2027 with stipend.", "NITK Summer Internship", "https://nitk.ac.in/").valid, true);
    assert.strictEqual(isGenuineInternshipNotice("404 Page Not Found", "Error 404", "https://example.ac.in/404").valid, false);
  });

  await asyncTest("Refines, classifies, and deduplicates opportunities cleanly via canonical_url", async () => {
    const candidate = {
      url: "https://www.nitt.edu/home/academics/internship/?utm_source=test",
      title: "NIT Trichy Summer Research Internship 2027",
      snippet: "Summer internship at NIT Tiruchirappalli for B.Tech Computer Science students with stipend Rs. 5,000 per month. Deadline: 2027-03-10.",
      organization: "NIT Tiruchirappalli"
    };
    const res1 = await refineAndIngestCandidate(testDb, candidate, { skipFetch: true });
    assert.strictEqual(res1.status, "EXTRACTED");
    assert.strictEqual(res1.action, "created");
    assert.strictEqual(res1.opportunity.institution_type, "NIT");

    // Re-ingest with http vs https / trailing slash variant -> must deduplicate and update
    const duplicate = {
      url: "http://nitt.edu/home/academics/internship",
      title: "NIT Trichy Summer Research Internship 2027",
      snippet: "Updated notice with stipend Rs. 6,000 per month.",
      organization: "NIT Tiruchirappalli"
    };
    const res2 = await refineAndIngestCandidate(testDb, duplicate, { skipFetch: true });
    assert.strictEqual(res2.status, "EXTRACTED");
    assert.strictEqual(res2.action, "updated");
    assert.strictEqual(res2.opportunity_id, res1.opportunity_id);
  });

  // 16. Third-Party Internship Verification, Detail Lookup & Profile Comparison
  console.log("\n[16] Third-Party Internship Verifier & Evaluator Tests:");
  test("detectRedFlags flags fee demands, shorteners, and informal channels", () => {
    const flags = detectRedFlags(
      "IIT Bombay guaranteed summer internship! Pay registration fee of Rs. 999 via WhatsApp to hr@gmail.com",
      "https://bit.ly/fake-intern"
    );
    const codes = flags.map(f => f.code);
    assert.ok(codes.includes("FEE_OR_PAYMENT_DEMAND"));
    assert.ok(codes.includes("SHORTENED_URL"));
    assert.ok(codes.includes("PERSONAL_EMAIL_CLAIMING_INSTITUTION"));
    assert.ok(codes.includes("INFORMAL_CHANNEL"));
  });

  test("extractOfficialLinksFromContent discovers official .ac.in / .gov.in URLs inside third-party text", () => {
    const links = extractOfficialLinksFromContent(
      'Check out details at <a href="https://surge.iitk.ac.in/">SURGE Portal</a> or https://drdo.gov.in/careers',
      "https://careers360.com/post"
    );
    assert.ok(links.includes("https://surge.iitk.ac.in/"));
    assert.ok(links.includes("https://drdo.gov.in/careers"));
  });

  await asyncTest("evaluateExternalInternship verifies third-party IIT post, enriches from catalog & recommends suitable", async () => {
    const report = await evaluateExternalInternship(testDb, {
      url: "https://careers360.com/articles/iit-kanpur-surge-internship",
      description: "IIT Kanpur SURGE Summer Internship 2027 in Computer Science, Python, C++, Linux, Network Security. Eligible: 2nd year B.Tech CSE with CGPA 7.5."
    }, { skipFetch: true, skipWebLookup: true });

    assert.strictEqual(report.ok, true);
    assert.strictEqual(report.verification.is_official, false);
    assert.ok(report.verification.official_counterpart, "Should locate official IIT Kanpur counterpart in catalog");
    assert.ok(report.verification.official_counterpart.url.includes("iitk.ac.in"));
    assert.strictEqual(report.eligibility.status, "ELIGIBLE");
    assert.ok(report.comparison.matched_skills.some(s => s.toLowerCase() === "python"));
    assert.ok(["HIGHLY_SUITABLE", "SUITABLE_WITH_CAUTION"].includes(report.recommendation.verdict));
  });

  await asyncTest("evaluateExternalInternship flags scam fee-demanding posts as AVOID_SCAM_RISK", async () => {
    const report = await evaluateExternalInternship(testDb, {
      description: "Pay registration fee of Rs. 1500 for guaranteed AI certificate internship via WhatsApp at coordinator@gmail.com"
    }, { skipFetch: true, skipWebLookup: true });

    assert.strictEqual(report.ok, true);
    assert.ok(report.verification.red_flags.length >= 1);
    assert.strictEqual(report.recommendation.verdict, "AVOID_SCAM_RISK");
  });

  await asyncTest("evaluateExternalInternship rejects expired internships as NOT_SUITABLE", async () => {
    const report = await evaluateExternalInternship(testDb, {
      url: "https://sfp.iitm.ac.in/",
      description: "IIT Madras Summer Fellowship Programme. B.Tech CSE 2nd year. Last date: 2024-02-28. Stipend: Rs. 6,000 per month."
    }, { skipFetch: true, skipWebLookup: true });

    assert.strictEqual(report.ok, true);
    assert.strictEqual(report.verification.is_official, true);
    assert.strictEqual(report.recommendation.verdict, "NOT_SUITABLE");
  });

  await asyncTest("evaluateExternalInternship falls back to local offline OCR when Gemini Vision returns 429", async () => {
    if (process.platform !== "win32") return;
    const { execFileSync } = require("child_process");
    const psRender = `
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap(900, 220)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::White)
$font = New-Object System.Drawing.Font("Arial", 20)
$g.DrawString("IIT Kanpur SURGE Summer Internship 2027", $font, [System.Drawing.Brushes]::Black, 20, 30)
$g.DrawString("Stipend Rs 12500 per month | Free Accommodation", $font, [System.Drawing.Brushes]::Black, 20, 80)
$g.DrawString("Apply https://surge.iitk.ac.in before 15 February 2027", $font, [System.Drawing.Brushes]::Black, 20, 130)
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
[Convert]::ToBase64String($ms.ToArray())
$g.Dispose(); $bmp.Dispose(); $ms.Dispose()
`;
    const pngB64 = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", psRender], { encoding: "utf8" }).trim();
    const localOcr = await extractImageTextLocally(pngB64, "image/png");
    assert.ok(localOcr && localOcr.transcribed_text.includes("SURGE"), "Local OCR should read poster text");

    const origFetch = global.fetch;
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-quota-429-key";
    global.fetch = async () => ({ ok: false, status: 429, json: async () => ({ error: "quota" }) });
    try {
      const report = await evaluateExternalInternship(testDb, {
        imageBase64: `data:image/png;base64,${pngB64}`,
        imageMimeType: "image/png"
      }, { skipFetch: true, skipWebLookup: true });
      assert.strictEqual(report.ok, true);
      assert.ok(!report.needs_manual_text, "Should not demand manual text fallback when local OCR succeeds");
      assert.ok(report.verification.ocr_source, "Should record fallback OCR source");
      assert.strictEqual(report.verification.is_official, true);
      assert.ok(report.extracted.title.includes("IIT Kanpur"));
    } finally {
      global.fetch = origFetch;
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  // 17. Stale Year, Date Parsing & Navbar Cleaning Regression Tests
  console.log("\n[17] Stale Year, Date Parsing & Navbar Cleaning Regression Tests:");
  test("stripHtml removes nav/footer/comments and preserves clean content lines", () => {
    const html = `
      <html><body>
        <nav>Silver Jubilee Year NIRF IQAC Remote Sensing Lab</nav>
        <!-- broken comment -->
        <main>
          <p>Call for Applications for IIIT-B Summer Research Internship Programme SRIP 2025.</p>
          <p>Last Date to Apply April 30, 2025 3:00 PM</p>
          <p>Hybrid Mode Mandatory 4 weeks of on-campus work.</p>
        </main>
        <footer>&copy; 2026 IIIT-Bangalore</footer>
      </body></html>
    `;
    const text = stripHtml(html);
    assert.ok(!text.includes("Silver Jubilee"), "Navbar should be stripped");
    assert.ok(!text.includes("Remote Sensing"), "Navbar lab menu should be stripped");
    assert.ok(!text.includes("-->"), "Comment arrows should be stripped");
    assert.ok(text.includes("April 30, 2025"));
  });

  test("Detects 2025 deadline, Summer 2025 season, HYBRID work mode, and CLOSED/STALE status", () => {
    const html = `
      <nav>NIRF Remote Sensing GIS Lab</nav>
      <main>
        <p>IIIT-B Summer Research Internship Program (SRIP) 2025</p>
        <p>Minimum eligibility: Students who have completed 2nd Year in BE/BTech can apply.</p>
        <p>Internship Dates: 8 weeks duration between May 15 - July 31, 2025.</p>
        <p>Hybrid Mode Mandatory 4 weeks of on-campus work.</p>
        <p>Last Date to Apply April 30, 2025 3:00 PM</p>
      </main>
      <footer>&copy; 2026 IIIT-Bangalore</footer>
    `;
    const clean = stripHtml(html);
    const extracted = extractWithHeuristics({
      text: clean,
      url: "https://www.iiitb.ac.in/summer-internship",
      organizationHint: "IIIT Bangalore",
      titleHint: "IIIT Bangalore Summer Internship Programme"
    });
    assert.strictEqual(extracted.deadline, "2025-04-30");
    assert.strictEqual(extracted.season, "Summer 2025");
    assert.strictEqual(extracted.work_mode, "HYBRID");
    const ver = verifyOpportunity(extracted, extracted.evidence.length);
    assert.strictEqual(ver.application_status, "CLOSED");
    assert.strictEqual(ver.verification_status, "STALE");
  });

  test("Rejects invalid toll-free numbers as deadlines and detects URL-based past season", () => {
    const extracted = extractWithHeuristics({
      text: "Undergraduate students are invited to apply for summer internship. Helpline deadline: 1800-11-8600.",
      url: "https://iiits.ac.in/careersiiits/internship-2026/",
      organizationHint: "IIIT Sri City",
      titleHint: "IIIT Sri City Internship"
    });
    assert.strictEqual(extracted.deadline, null, "Toll-free number 1800-11-86 must not become a deadline");
    assert.strictEqual(extracted.season, "Summer 2026", "URL /internship-2026/ should resolve to Summer 2026");
    const ver = verifyOpportunity(extracted, extracted.evidence.length);
    assert.strictEqual(ver.application_status, "CLOSED");
    assert.strictEqual(ver.verification_status, "STALE");
  });

  // 18. Phase 1: Multi-Provider AI Router, Quota & Structured Resume Tests
  console.log("\n[18] Phase 1 — Multi-Provider AI Router & Structured Resume Tests:");
  await asyncTest("AI router falls back across exhausted Gemini models to Groq and respects daily tester quota", async () => {
    clearCooldowns();
    const origFetch = global.fetch;
    const prevGem = process.env.GEMINI_API_KEY;
    const prevGroq = process.env.GROQ_API_KEY;
    const prevLimit = process.env.AI_DAILY_USER_LIMIT;
    process.env.GEMINI_API_KEY = "gem-test";
    process.env.GROQ_API_KEY = "groq-test";
    process.env.AI_DAILY_USER_LIMIT = "2";

    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      if (String(url).includes("generativelanguage.googleapis.com")) {
        return { ok: false, status: 429, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: JSON.stringify({ status: "ok-groq" }) } }] })
      };
    };

    try {
      const r1 = await generateStructuredJson({ prompt: "Return JSON", db: testDb, actorKey: "tester-ip-1" });
      assert.strictEqual(r1.ok, true);
      assert.strictEqual(r1.provider, "groq");
      assert.ok(calledUrls.some(u => u.includes("gemini-2.5-flash")));

      const r2 = await generateStructuredJson({ prompt: "Return JSON", db: testDb, actorKey: "tester-ip-1" });
      assert.strictEqual(r2.ok, true);

      // 3rd request without BYOK hits daily limit
      const r3 = await generateStructuredJson({ prompt: "Return JSON", db: testDb, actorKey: "tester-ip-1" });
      assert.strictEqual(r3.ok, false);
      assert.strictEqual(r3.reason, "QUOTA_EXCEEDED");

      // BYOK bypasses owner quota
      const r4 = await generateStructuredJson({ prompt: "Return JSON", db: testDb, actorKey: "tester-ip-1", userApiKey: "gsk_user_own_key" });
      assert.strictEqual(r4.ok, true);
      assert.strictEqual(r4.byok, true);
    } finally {
      global.fetch = origFetch;
      clearCooldowns();
      if (prevGem === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = prevGem;
      if (prevGroq === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = prevGroq;
      if (prevLimit === undefined) delete process.env.AI_DAILY_USER_LIMIT; else process.env.AI_DAILY_USER_LIMIT = prevLimit;
    }
  });

  await asyncTest("parsePdfBuffer rejects empty and corrupted PDF buffers cleanly", async () => {
    let emptyErr = false;
    try { await parsePdfBuffer(Buffer.alloc(0)); } catch { emptyErr = true; }
    assert.strictEqual(emptyErr, true);

    let corruptErr = false;
    try { await parsePdfBuffer(Buffer.from("NOT_A_PDF_FILE_RANDOM_BYTES")); } catch { corruptErr = true; }
    assert.strictEqual(corruptErr, true);
  });

  test("extractResumeWithHeuristics extracts projects, experience, publications, coursework & portfolio without fabrication", () => {
    const resumeText = `
      NITIN VERMA
      github.com/nitinverma | linkedin.com/in/nitinverma | nitin@example.com
      
      EDUCATION
      B.Tech in Computer Science and Engineering, NIT Trichy (2025-2029), CGPA: 9.1 / 10
      
      COURSEWORK
      Operating Systems, Computer Networks, Applied Cryptography
      
      PROJECTS
      PacketShield IDS | Python, Scapy, Linux
      - Built an intrusion detection prototype capturing live network anomalies.
      
      EXPERIENCE
      Security Research Intern - CERT-In Lab
      - Analyzed TLS handshake misconfigurations across campus servers.
      
      PUBLICATIONS
      Lightweight TLS Auditing for IoT Gateways, IEEE Access 2026
    `;
    const p = extractResumeWithHeuristics(resumeText);
    assert.ok(p.portfolio_links.github.includes("github.com/nitinverma"));
    assert.ok(p.coursework.includes("Operating Systems"));
    assert.ok(p.projects.some(pr => pr.title.includes("PacketShield")));
    assert.ok(p.experiences.some(ex => ex.role.includes("Security Research Intern")));
    assert.ok(p.publications.some(pub => pub.title.includes("Lightweight TLS")));
    assert.strictEqual(p.provenance.fact_grounded, true);
  });

  // 19. Phase 2: Skill Normalization, Short-Token Noise & Hybrid Matching Tests
  console.log("\n[19] Phase 2 — Skill Normalization & Hybrid Matching Tests:");
  test("Eliminates short-token substring noise and resolves skill aliases (ML <-> Machine Learning, InfoSec <-> Cybersecurity)", () => {
    const { termMatchesText, canonicalizeSkill } = require("../lib/skill-taxonomy");
    assert.strictEqual(canonicalizeSkill("ML"), "machine learning");
    assert.strictEqual(canonicalizeSkill("infosec"), "cybersecurity");
    assert.strictEqual(termMatchesText("C", "Summer research category and computing"), false, "'C' must not match inside 'research' or 'computing'");
    assert.strictEqual(termMatchesText("Go", "Good internship category for students"), false, "'Go' must not match inside 'Good' or 'category'");
    assert.strictEqual(termMatchesText("ML", "Opportunity in Machine Learning and Deep Learning"), true, "'ML' should match 'Machine Learning'");
  });

  test("Hybrid matching explains matched/related/missing/unknown and never promotes INELIGIBLE from high skill overlap", () => {
    const prof = {
      degree: "B.Tech",
      branch: "Computer Science and Engineering",
      current_year: 2,
      cgpa: 8.8,
      skills: "ML, InfoSec, C, Go, Python",
      technical_interests: "Network Security",
      research_interests: "Cryptography",
      funding_preference: "PRIORITIZE_PAID"
    };
    const restrictedOpp = {
      title: "PhD Machine Learning & Cybersecurity Fellowship",
      description: "Looking for Machine Learning, Cybersecurity, Rust, and Kubernetes researchers.",
      skills_required: "Machine Learning, Cybersecurity, Rust, Kubernetes",
      degree_requirements: "PhD only",
      verification_status: "VERIFIED",
      funding_classification: "UNKNOWN"
    };
    const m = calculateMatchScore(prof, restrictedOpp);
    assert.strictEqual(m.eligibility.status, "INELIGIBLE");
    assert.ok(m.score <= 35, "INELIGIBLE must cap composite score even when skills overlap");
    assert.ok(m.matched_skills.includes("ML"));
    assert.ok(m.matched_skills.includes("InfoSec"));
    assert.ok(m.missing_skills.some(s => s.toLowerCase().includes("rust")));
    assert.ok(m.unknown_requirements.some(u => u.toLowerCase().includes("funding")));
    assert.ok(m.match_disclaimer.toLowerCase().includes("not admission probability"));
  });

  // 20. Phase 3: Versioned Application Kit Foundation Tests
  console.log("\n[20] Phase 3 — Application Kit Foundation Tests:");
  await asyncTest("generateApplicationKit creates versioned, grounded DRAFT without fabricating unseen projects", async () => {
    const { generateApplicationKit, TEMPLATE_VERSION } = require("../lib/kit-generator");
    const firstOpp = testDb.prepare("SELECT id FROM opportunities ORDER BY id ASC LIMIT 1").get();
    assert.ok(firstOpp, "Seed opportunity must exist");

    // Ensure profile has one verified project and verify kit references it without inventing others
    testDb.prepare("DELETE FROM profile_projects WHERE profile_id = 1").run();
    testDb.prepare("INSERT INTO profile_projects (profile_id, title, tech_stack, source, verified_by_user) VALUES (1, 'ZeroTrust Packet Analyzer', 'Python, C++', 'manual', 1)").run();

    const kit = await generateApplicationKit(testDb, firstOpp.id, { skipAi: true });
    assert.ok(kit.id);
    assert.strictEqual(kit.status, "DRAFT");
    assert.strictEqual(kit.template_version, TEMPLATE_VERSION);
    assert.strictEqual(kit.provider_model, "deterministic-template");
    assert.ok(kit.profile_version && kit.opportunity_version);
    assert.ok(kit.sop_draft.includes("REQUIRES USER REVIEW"));
    assert.ok(kit.sop_draft.includes("ZeroTrust Packet Analyzer"));
    assert.ok(kit.outreach_draft.includes("DO NOT SEND AUTOMATICALLY"));
    assert.ok(Array.isArray(kit.checklist) && kit.checklist.length >= 4);
  });

  // 21. Phase 5 & Security: Atom Feeds, Semantic Snapshot Diffs & SSRF Redirect Defense
  console.log("\n[21] Phase 5 & Security — Atom Feed, Semantic Diffs & SSRF Redirect Tests:");
  test("parseRss supports Atom <entry> feeds and resolves relative hrefs", () => {
    const { parseRss } = require("../lib/fetcher");
    const atomXml = `
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>IITB Summer Fellowship Call 2027</title>
          <link href="/fellowship-2027"/>
          <updated>2026-12-01T10:00:00Z</updated>
          <summary>Open for B.Tech CSE 2nd year students with Rs 10,000/month stipend.</summary>
        </entry>
      </feed>
    `;
    const items = parseRss(atomXml, "https://www.iitb.ac.in/feed.xml");
    assert.strictEqual(items.length, 1);
    assert.strictEqual(items[0].link, "https://www.iitb.ac.in/fellowship-2027");
    assert.ok(items[0].description.includes("Rs 10,000/month"));
  });

  test("classifySnapshotChange separates LAYOUT_ONLY from DEADLINE_CHANGE and FUNDING_CHANGE", () => {
    const { classifySnapshotChange } = require("../lib/fetcher");
    const layoutOnly = classifySnapshotChange(
      "IIT Madras Summer Fellowship Deadline 2027-02-28 Stipend Rs 6,000",
      "IIT Madras   Summer Fellowship   Deadline 2027-02-28   Stipend Rs 6,000"
    );
    assert.strictEqual(layoutOnly.change_type, "LAYOUT_ONLY");
    assert.strictEqual(layoutOnly.needs_review, 0);

    const deadlineShift = classifySnapshotChange(
      "IIT Madras Summer Fellowship Deadline 2027-02-28 Stipend Rs 6,000",
      "IIT Madras Summer Fellowship Deadline 2027-03-15 Stipend Rs 6,000"
    );
    assert.strictEqual(deadlineShift.change_type, "DEADLINE_CHANGE");
    assert.strictEqual(deadlineShift.needs_review, 1);
  });

  await asyncTest("safeFetch blocks SSRF redirect hops to loopback/private IPs", async () => {
    const { safeFetch } = require("../lib/ssrf");
    const origFetch = global.fetch;
    global.fetch = async (url) => {
      if (String(url).includes("example.com")) {
        return {
          status: 302,
          headers: new Map([["location", "http://127.0.0.1:8080/internal-admin"]])
        };
      }
      throw new Error("Should not reach private redirect target");
    };
    let blocked = false;
    try {
      await safeFetch("https://example.com/start");
    } catch (err) {
      blocked = /SSRF redirect hop 1 blocked|prohibited private or loopback IP/i.test(err.message);
    } finally {
      global.fetch = origFetch;
    }
    assert.strictEqual(blocked, true, "Redirect to 127.0.0.1 must be blocked");
  });

  // 22. Nodemailer Opt-In Alerts, Supabase Schema & Render Without-Docker Checks
  console.log("\n[22] Production Mailer, Supabase Schema & Render Readiness Tests:");
  await asyncTest("dispatchDeadlineAlerts stays silent by default and deduplicates when opted in", async () => {
    const { dispatchDeadlineAlerts } = require("../lib/mailer");
    testDb.prepare("UPDATE profile SET email='student@example.com', email_notifications_enabled=0 WHERE id=1").run();
    const skipped = await dispatchDeadlineAlerts(testDb);
    assert.strictEqual(skipped.dispatched, 0);
    assert.strictEqual(skipped.skipped, true);

    // Ensure at least one active reminder exists, enable opt-in, and use mock transport
    testDb.prepare("INSERT OR IGNORE INTO reminders (title, reminder_type, due_date, reference_id, reference_type, is_dismissed) VALUES ('Test Deadline Alert', 'DEADLINE', '2027-02-15', 999, 'opportunity', 0)").run();
    testDb.prepare("UPDATE profile SET email='student@example.com', email_notifications_enabled=1 WHERE id=1").run();

    let sentCalls = 0;
    const mockTransport = {
      sendMail: async (mail) => {
        sentCalls++;
        assert.strictEqual(mail.to, "student@example.com");
        return { messageId: "mock-msg-1" };
      }
    };

    const first = await dispatchDeadlineAlerts(testDb, { transportOverride: mockTransport });
    assert.strictEqual(first.dispatched, 1);
    assert.strictEqual(sentCalls, 1);

    // Repeat call same day must deduplicate cleanly
    const second = await dispatchDeadlineAlerts(testDb, { transportOverride: mockTransport });
    assert.strictEqual(second.dispatched, 0);
    assert.strictEqual(second.reason, "ALREADY_SENT_DEDUP");
    assert.strictEqual(sentCalls, 1);
  });

  test("Supabase SQL schema and Render no-Docker config are present", () => {
    const fs = require("fs");
    const renderYaml = fs.readFileSync(path.join(__dirname, "..", "render.yaml"), "utf8");
    const supaSql = fs.readFileSync(path.join(__dirname, "..", "supabase-schema.sql"), "utf8");
    assert.ok(renderYaml.includes("runtime: node"));
    assert.ok(renderYaml.includes("DATABASE_URL"));
    assert.ok(supaSql.includes("CREATE TABLE IF NOT EXISTS application_kits"));
    assert.ok(supaSql.includes("CREATE TABLE IF NOT EXISTS profile_projects"));
  });

  console.log("\n==========================================");
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("==========================================");

  // Clean up test db
  testDb.close();
  const fs = require("fs");
  try {
    fs.unlinkSync(path.join(__dirname, "test-radar.db"));
    fs.unlinkSync(path.join(__dirname, "test-radar.db-wal"));
    fs.unlinkSync(path.join(__dirname, "test-radar.db-shm"));
  } catch {}

  if (failed > 0) process.exit(1);
}

runTests().catch(e => {
  console.error("FATAL ERROR IN TESTS:", e);
  process.exit(1);
});
