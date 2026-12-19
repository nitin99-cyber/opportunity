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
  const fsSync = require("fs");
  for (const ext of ["", "-wal", "-shm"]) { try { fsSync.unlinkSync(path.join(__dirname, "test-radar.db" + ext)); } catch {} }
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
    testDb.prepare(`
      UPDATE profile SET
        name='Test Student', degree='B.Tech', branch='Computer Science and Engineering',
        institution='MMMUT', current_year=2, graduation_year=2029, cgpa=8.5,
        skills='C, C++, Python, JavaScript, Linux, Git, SQL, Network Security',
        country='India', passport_held=1, preferred_locations='India, Remote'
      WHERE id=1
    `).run();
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
    assert.ok(supaSql.includes("CREATE TABLE IF NOT EXISTS source_snapshots"));
    assert.ok(supaSql.includes("CREATE TABLE IF NOT EXISTS discovered_urls"));
  });

  // 23. P0 Dynamic Eligibility, Verification States & Non-Fabricated Season
  console.log("\n[23] P0 Dynamic Eligibility & Verification States Tests:");
  test("evaluateEligibility dynamically evaluates degree, branch, year, and country", () => {
    const ugOpp = {
      degree_requirements: "B.Tech / B.E. Undergraduate",
      branch_requirements: "Computer Science, IT",
      year_requirements: "2nd or 3rd year",
      cgpa_requirements: "7.5",
      nationality_restrictions: "Indian nationals only"
    };
    assert.strictEqual(evaluateEligibility({ degree: "B.Tech", branch: "CSE", current_year: 3, cgpa: 8.2, country: "India" }, ugOpp).status, "ELIGIBLE");
    assert.strictEqual(evaluateEligibility({ degree: "M.Tech", branch: "CSE", current_year: 1, cgpa: 8.5, country: "India" }, ugOpp).status, "INELIGIBLE");
    assert.strictEqual(evaluateEligibility({ degree: "B.Tech", branch: "Mechanical Engineering", current_year: 2, cgpa: 8.5, country: "India" }, ugOpp).status, "INELIGIBLE");
    assert.strictEqual(evaluateEligibility({ degree: "B.Tech", branch: "CSE", current_year: 1, cgpa: 8.5, country: "India" }, ugOpp).status, "INELIGIBLE");
    assert.strictEqual(evaluateEligibility({ degree: "B.Tech", branch: "CSE", current_year: 2, cgpa: 8.5, country: "United States" }, ugOpp).status, "INELIGIBLE");
  });

  test("verifyOpportunity supports UPCOMING, PAUSED, CANCELLED, CONFLICTED, and PARTIALLY_VERIFIED", () => {
    assert.strictEqual(verifyOpportunity({ title: "Cancelled Programme 2027", application_status: "OPEN" }, 0).application_status, "CANCELLED");
    assert.strictEqual(verifyOpportunity({ title: "Summer Programme", description: "Intake is temporarily paused until further notice." }, 0).application_status, "PAUSED");
    assert.strictEqual(verifyOpportunity({ title: "Future Call", application_opens: "2029-01-01", deadline: "2029-02-01", official_url: "https://sfp.iitm.ac.in/", organization: "IIT Madras" }, 2).application_status, "UPCOMING");
    assert.strictEqual(verifyOpportunity({ title: "Conflict Call", description: "Applications closed", deadline: "2029-02-01", official_url: "https://sfp.iitm.ac.in/", organization: "IIT Madras" }, 2).verification_status, "CONFLICTED");
    assert.strictEqual(verifyOpportunity({ title: "Generic Portal", organization: "Academic Research Institution", official_url: "https://example.ac.in/", season: "Summer 2027" }, 0).verification_status, "PARTIALLY_VERIFIED");
  });

  test("extractWithHeuristics does not fabricate Summer 2027 when notice has no year/season", () => {
    const res = extractWithHeuristics({
      text: "Applications invited for student research internship in systems and security.",
      url: "https://www.iitk.ac.in/research",
      organizationHint: "IIT Kanpur",
      titleHint: "Click To Recruit"
    });
    assert.strictEqual(res.season, "");
    assert.ok(!res.title.includes("Click To Recruit"));
  });

  // 24. P1 Stage-Aware Kit Extensions & P2 Researcher Discovery
  console.log("\n[24] P1 Kit Extensions & P2 Researcher Discovery Tests:");
  await asyncTest("Kit generates grounded resume_diffs, noc_lor_drafts, follow_up_drafts, and interview_prep", async () => {
    const { generateApplicationKit } = require("../lib/kit-generator");
    const firstOpp = testDb.prepare("SELECT id FROM opportunities ORDER BY id ASC LIMIT 1").get();
    const kit = await generateApplicationKit(testDb, firstOpp.id, { skipAi: true });
    assert.ok(Array.isArray(kit.resume_diffs) && kit.resume_diffs.length >= 1);
    assert.ok(kit.resume_diffs.some(d => d.item_title.includes("ZeroTrust Packet Analyzer")));
    assert.ok(kit.noc_lor_drafts && kit.noc_lor_drafts.noc_email.includes("No Objection Certificate"));
    assert.ok(kit.noc_lor_drafts.lor_email.includes("Letter of Recommendation"));
    assert.ok(Array.isArray(kit.follow_up_drafts) && kit.follow_up_drafts.length >= 2);
    assert.ok(Array.isArray(kit.interview_prep?.technical_questions) && kit.interview_prep.technical_questions.length >= 3);
    assert.ok(Array.isArray(kit.roadmap) && kit.roadmap.length >= 4);
  });

  test("extractResearchersFromHtml separates research leads from confirmed vacancies and links orgs", () => {
    const { extractResearchersFromHtml, upsertDiscoveredResearchers, syncResearcherOpportunityLinks } = require("../lib/researcher-discovery");
    const html = `
      <div>
        <p>Prof. Rajesh Kumar - Associate Professor</p>
        <p>Research Interests: Intrusion Detection, Network Security</p>
        <p>Email: rajesh@cse.iitk.ac.in</p>
      </div>
      <div>
        <p>Dr. Ananya Sen - Assistant Professor</p>
        <p>Applications invited for summer intern in Applied Cryptography</p>
        <p>Email: ananya@cse.iitk.ac.in</p>
      </div>
    `;
    const leads = extractResearchersFromHtml(html, { url: "https://www.cse.iitk.ac.in/faculty", organization: "IIT Kanpur" });
    assert.strictEqual(leads.length, 2);
    assert.strictEqual(leads[0].signal_status, "RESEARCH_LEAD");
    assert.strictEqual(leads[1].signal_status, "CONFIRMED_OPEN");
    upsertDiscoveredResearchers(testDb, leads);
    const linkRes = syncResearcherOpportunityLinks(testDb);
    assert.ok(linkRes.linksCreated >= 1);
    const cnt = testDb.prepare("SELECT COUNT(*) AS n FROM researcher_opportunities").get().n;
    assert.ok(cnt >= 1);
  });

  // 25. P0 Source Monitoring Snapshot & Material Change Reminder
  console.log("\n[25] P0 Source Monitoring & Snapshot Diff Reminder Tests:");
  await asyncTest("SourceFetcher stores snapshots, updates next_check_at, and creates SOURCE_CHANGE reminder", async () => {
    const dnsPromises = require("dns").promises;
    const origLookup = dnsPromises.lookup;
    dnsPromises.lookup = async () => [{ address: "93.184.216.34", family: 4 }];

    const { SourceFetcher } = require("../lib/fetcher");
    const ins = testDb.prepare(`
      INSERT INTO sources (name, organization, source_type, url, frequency, status, allowed_domain)
      VALUES ('IITM Test Monitor', 'IIT Madras', 'INTERNSHIP_PAGE', 'https://www.iitm.ac.in/monitor-test', 'DAILY', 'APPROVED', 'iitm.ac.in')
    `).run();
    const srcId = ins.lastInsertRowid;

    const origFetch = global.fetch;
    let bodyText = "<html><body><main>IIT Madras Summer Fellowship Deadline 2027-02-28 Stipend Rs 6,000</main></body></html>";
    global.fetch = async () => ({
      ok: true,
      status: 200,
      url: "https://www.iitm.ac.in/monitor-test",
      headers: new Map([["content-type", "text/html"]]),
      text: async () => bodyText
    });

    try {
      const fetcher = new SourceFetcher(testDb);
      const r1 = await fetcher.checkSource(srcId);
      assert.strictEqual(r1.status, "SUCCESS");
      const srcRow = testDb.prepare("SELECT next_check_at FROM sources WHERE id = ?").get(srcId);
      assert.ok(srcRow.next_check_at, "next_check_at must be scheduled");

      bodyText = "<html><body><main>IIT Madras Summer Fellowship Deadline 2027-03-20 Stipend Rs 6,000</main></body></html>";
      const r2 = await fetcher.checkSource(srcId);
      assert.strictEqual(r2.status, "SUCCESS");
      assert.strictEqual(r2.diff.change_type, "DEADLINE_CHANGE");
      assert.strictEqual(r2.diff.needs_review, 1);

      const rem = testDb.prepare("SELECT * FROM reminders WHERE reference_id = ? AND reminder_type = 'SOURCE_CHANGE'").get(srcId);
      assert.ok(rem, "Material diff should insert SOURCE_CHANGE reminder");
    } finally {
      global.fetch = origFetch;
      dnsPromises.lookup = origLookup;
    }
  });

  // 26. Express HTTP Route Integration Tests (Isolated Ephemeral Server)
  console.log("\n[26] Express HTTP API Integration Tests:");
  await asyncTest("End-to-end HTTP lifecycle: auth gating, profile, explorer, dedup, kits, applied gate, researchers", async () => {
    const fs = require("fs");
    const httpDbPath = path.join(__dirname, "test-http-radar.db");
    const httpAuthPath = path.join(__dirname, "test-http-auth.db");
    const tenantsDir = path.join(__dirname, "tenants");
    for (const p of [httpDbPath, httpAuthPath]) {
      for (const ext of ["", "-wal", "-shm"]) { try { fs.unlinkSync(p + ext); } catch {} }
    }
    try { fs.rmSync(tenantsDir, { recursive: true, force: true }); } catch {}

    const prevDbEnv = process.env.RADAR_DB_PATH;
    const prevAuthEnv = process.env.RADAR_AUTH_DB_PATH;
    const prevSchedEnv = process.env.DISABLE_BACKGROUND_SCHEDULER;
    const prevSupa = process.env.DATABASE_URL;
    const prevSmtpHost = process.env.SMTP_HOST;
    process.env.RADAR_DB_PATH = httpDbPath;
    process.env.RADAR_AUTH_DB_PATH = httpAuthPath;
    process.env.DISABLE_BACKGROUND_SCHEDULER = "true";
    process.env.DATABASE_URL = "";
    process.env.SMTP_HOST = "";

    let server;
    try {
      delete require.cache[require.resolve("../server")];
      const { app } = require("../server");
      server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
      });
      const base = `http://127.0.0.1:${server.address().port}`;

      const health = await (await fetch(`${base}/api/health`)).json();
      assert.strictEqual(health.ok, true);

      const v1 = await (await fetch(`${base}/api/v1/health`)).json();
      assert.strictEqual(v1.ok, true);
      assert.strictEqual(v1.apiVersion, "1.0");

      // Private API routes require authentication
      const unauthApps = await fetch(`${base}/api/applications`);
      assert.strictEqual(unauthApps.status, 401);

      // Setup owner account and capture session cookie
      const setupRes = await fetch(`${base}/api/auth/setup-owner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Test Owner", email: "owner@test.local", password: "TestPassword123!" })
      });
      assert.strictEqual(setupRes.status, 201);
      const rawCookie = (setupRes.headers.get("set-cookie") || "").split(";")[0];
      assert.ok(rawCookie.startsWith("radar_session="), "Setup owner must set radar_session cookie");

      const authFetch = (url, opts = {}) => fetch(url, {
        ...opts,
        headers: { ...(opts.headers || {}), Cookie: rawCookie }
      });

      const opps = await (await authFetch(`${base}/api/opportunities?region=Worldwide&funding=FULLY_FUNDED_PREFERRED&season=Summer+2027`)).json();
      assert.ok(Array.isArray(opps) && opps.length >= 1);
      const targetOpp = opps[0];

      // Duplicate POST /api/opportunities deduplicates via canonical_url
      const post1 = await authFetch(`${base}/api/opportunities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Custom Test Lab", organization: "IIT Madras", official_url: "https://sfp.iitm.ac.in/custom-lab?utm_source=x", season: "Summer 2027" })
      });
      assert.strictEqual(post1.status, 201);
      const post2 = await authFetch(`${base}/api/opportunities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Custom Test Lab", organization: "IIT Madras", official_url: "http://www.sfp.iitm.ac.in/custom-lab/", season: "Summer 2027" })
      });
      const post2Json = await post2.json();
      assert.strictEqual(post2Json.deduplicated, true);

      // Save -> idempotent INTERESTED application
      await authFetch(`${base}/api/opportunities/${targetOpp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved: 1 })
      });
      const apps1 = await (await authFetch(`${base}/api/applications`)).json();
      const tracked = apps1.find(a => a.opportunity_id === targetOpp.id);
      assert.ok(tracked && tracked.status === "INTERESTED");

      // Explicit kit generation & checklist persistence
      const kitResp = await authFetch(`${base}/api/opportunities/${targetOpp.id}/kit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipAi: true })
      });
      assert.strictEqual(kitResp.status, 201);
      const kit = await kitResp.json();
      assert.ok(kit.id && kit.resume_diffs.length >= 1);

      kit.checklist[0].done = true;
      const patchedKit = await (await authFetch(`${base}/api/kits/${kit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklist: kit.checklist, status: "REVIEWED" })
      })).json();
      assert.strictEqual(patchedKit.status, "REVIEWED");
      assert.strictEqual(patchedKit.checklist[0].done, true);

      // APPLIED gate requires user_confirmed_submission
      const unconfirmedApply = await authFetch(`${base}/api/applications/${tracked.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "APPLIED" })
      });
      assert.strictEqual(unconfirmedApply.status, 400);

      const confirmedApply = await (await authFetch(`${base}/api/applications/${tracked.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "APPLIED", user_confirmed_submission: true })
      })).json();
      assert.strictEqual(confirmedApply.status, "APPLIED");
      assert.ok(confirmedApply.applied_date);
      assert.strictEqual(confirmedApply.submitted_kit_id, kit.id);

      // Explorer country, eligibility, verification & partial funding filters
      const countryFiltered = await (await authFetch(`${base}/api/opportunities?season=ALL&funding=ALL&country=India`)).json();
      assert.ok(countryFiltered.length >= 1 && countryFiltered.every(o => (o.country || "").toLowerCase().includes("india")));
      const eligFiltered = await (await authFetch(`${base}/api/opportunities?season=ALL&funding=ALL&eligibility=INELIGIBLE`)).json();
      assert.ok(eligFiltered.every(o => o.eligibility_status === "INELIGIBLE"));

      // Researcher linking, sync-links & outreach draft
      const resList = await (await authFetch(`${base}/api/researchers`)).json();
      assert.ok(resList.length >= 1);
      const syncRes = await (await authFetch(`${base}/api/researchers/sync-links`, { method: "POST" })).json();
      assert.strictEqual(syncRes.ok, true);
      const patchedKit2 = await (await authFetch(`${base}/api/kits/${kit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "REVIEWED",
          save_revision: true,
          sop_draft: "USER EDITED SOP BODY",
          roadmap: kit.roadmap.map((step, i) => (i === 0 ? { ...step, done: true } : step))
        })
      })).json();
      assert.strictEqual(patchedKit2.status, "REVIEWED");
      assert.strictEqual(patchedKit2.roadmap[0].done, true);
      assert.ok(patchedKit2.edited_sections.includes("sop"));

      // Studio context + 409 edit conflict + section regen + revision restore endpoints
      const ctxResp = await (await authFetch(`${base}/api/opportunities/${opps[0].id}/studio-context?hours_per_day=3`)).json();
      assert.strictEqual(ctxResp.constraints.hours_per_day, 3);
      const conflictResp = await authFetch(`${base}/api/kits/${kit.id}/regenerate-section`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: "sop", skipAi: true, confirmOverwrite: false })
      });
      assert.strictEqual(conflictResp.status, 409);
      const restored = await (await authFetch(`${base}/api/kits/${kit.id}/restore-revision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ index: 0 })
      })).json();
      assert.ok(restored.id === kit.id && restored.revisions.length >= 1);

      const outreach = await (await authFetch(`${base}/api/researchers/${resList[0].id}/outreach-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipAi: true })
      })).json();
      assert.strictEqual(outreach.ok, true);
      assert.ok(outreach.draft.includes("DO NOT SEND AUTOMATICALLY"));

      // Profile update dynamically recalculates eligibility
      await authFetch(`${base}/api/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ degree: "B.Tech", branch: "Civil Engineering", current_year: 1, cgpa: 6.0, country: "United States" })
      });
      const recalcOpps = await (await authFetch(`${base}/api/opportunities?season=ALL&funding=ALL`)).json();
      const sfpOpp = recalcOpps.find(o => o.title.includes("Summer Fellowship Programme"));
      assert.strictEqual(sfpOpp.eligibility_status, "INELIGIBLE");
    } finally {
      if (server) await new Promise(r => server.close(r));
      delete require.cache[require.resolve("../server")];
      if (prevDbEnv === undefined) delete process.env.RADAR_DB_PATH; else process.env.RADAR_DB_PATH = prevDbEnv;
      if (prevAuthEnv === undefined) delete process.env.RADAR_AUTH_DB_PATH; else process.env.RADAR_AUTH_DB_PATH = prevAuthEnv;
      if (prevSchedEnv === undefined) delete process.env.DISABLE_BACKGROUND_SCHEDULER; else process.env.DISABLE_BACKGROUND_SCHEDULER = prevSchedEnv;
      if (prevSupa !== undefined) process.env.DATABASE_URL = prevSupa;
      if (prevSmtpHost === undefined) delete process.env.SMTP_HOST; else process.env.SMTP_HOST = prevSmtpHost;
      for (const p of [httpDbPath, httpAuthPath]) {
        for (const ext of ["", "-wal", "-shm"]) { try { fs.unlinkSync(p + ext); } catch {} }
      }
      try { fs.rmSync(tenantsDir, { recursive: true, force: true }); } catch {}
    }
  });

  // 27. Stage 2 Backend Extensions (Roadmap, Interview Prep, Saved Researchers, Ignored/Viewed)
  console.log("\n[27] UI Redesign Backend Extensions Tests:");
  await asyncTest("generateApplicationKit returns grounded roadmap and interview_prep without fabricating projects", async () => {
    const { generateApplicationKit } = require("../lib/kit-generator");
    const oppRow = testDb.prepare("SELECT id FROM opportunities LIMIT 1").get();
    const kit = await generateApplicationKit(testDb, oppRow.id, { skipAi: true });
    assert.ok(Array.isArray(kit.roadmap) && kit.roadmap.length >= 4, "Kit must include multi-step roadmap");
    assert.ok(kit.roadmap[0].day && kit.roadmap[0].title && kit.roadmap[0].detail && kit.roadmap[0].done === false, "Roadmap item must match Studio schema");
    assert.ok(kit.interview_prep && kit.interview_prep.organization_briefing, "Kit must include organization_briefing");
    assert.ok(Array.isArray(kit.interview_prep.technical_questions), "Kit must include interview_prep technical_questions");
    assert.ok(Array.isArray(kit.interview_prep.research_questions), "Kit must include research_questions");
    assert.ok(Array.isArray(kit.interview_prep.project_explanation_prompts), "Kit must include project_explanation_prompts");
    assert.ok(Array.isArray(kit.interview_prep.questions_to_ask), "Kit must include questions_to_ask");
    assert.ok(Array.isArray(kit.resume_diffs) && kit.resume_diffs.length >= 1, "Kit must include resume_diffs");
    assert.ok(Array.isArray(kit.follow_up_drafts) && kit.follow_up_drafts.length >= 1, "Kit must include follow_up_drafts");
    assert.ok(kit.noc_lor_drafts && kit.noc_lor_drafts.noc_email && kit.noc_lor_drafts.lor_email, "Kit must include noc_lor_drafts");
  });

  test("opportunities support ignored/last_viewed_at and researchers support saved flag", () => {
    const oppRow = testDb.prepare("SELECT id FROM opportunities LIMIT 1").get();
    testDb.prepare("UPDATE opportunities SET ignored=1, last_viewed_at='2026-12-12T12:00:00Z' WHERE id=?").run(oppRow.id);
    const updatedOpp = testDb.prepare("SELECT ignored, last_viewed_at FROM opportunities WHERE id=?").get(oppRow.id);
    assert.strictEqual(updatedOpp.ignored, 1);
    assert.strictEqual(updatedOpp.last_viewed_at, "2026-12-12T12:00:00Z");

    const resRow = testDb.prepare("SELECT id FROM researchers LIMIT 1").get();
    if (resRow) {
      testDb.prepare("UPDATE researchers SET saved=1 WHERE id=?").run(resRow.id);
      const updatedRes = testDb.prepare("SELECT saved FROM researchers WHERE id=?").get(resRow.id);
      assert.strictEqual(updatedRes.saved, 1);
    }
  });

  // 28. Multi-Page Modern Resume Parser Regression Tests
  console.log("\n[28] Multi-Page Numbered-Project Resume Parser Tests:");
  test("extractResumeWithHeuristics extracts all projects, experiences, research interests, coursework & country from modern multi-section CV", () => {
    const cvText = `
NITIN DEEP
AI Automation | LLM Integration | Backend Development | Software Engineering
Gorakhpur, Uttar Pradesh, India · +91-9058035440 Email: nitindeep99@gmail.com GitHub: github.com/nitin99-cyber LinkedIn: linkedin.com/in/nitindeep9
CURRICULUM VITAE
Professional Summary
Computer Science undergraduate at Madan Mohan Malaviya University of Technology (MMMUT), interested in building practical AI-powered applications and backend solutions.
Education
Madan Mohan Malaviya University of Technology (MMMUT), Gorakhpur
Bachelor of Technology — Computer Science and Engineering
Graduation: 2029
Relevant coursework: Data Structures and Algorithms, Object-Oriented Programming, Database Management Systems, Computer Networks, Software Engineering, and Web Development.
Experience & Leadership
Executive Member - Nexsus Technical Club, MMMUT
2026 – Present · Collaborative technical-club work
Contributed to the development of the Nexsus technical-club website and associated digital initiatives.
Technical Team Member — Hack With India (HWI), MMMUT
2026 – Present
Contributed to technical activities and project execution.
SKILLS & COLLABORATIVE WORK
Technical Skills
Java, Python, JavaScript, SQL, Node.js, React, Django, PostgreSQL, Supabase, PyPDF2, OCR, Google Gemini API, Groq Cloud API
01 · Nexsus Builder
AI-Powered Workflow, Document Processing & Campus Operations Platform
Overview. Contributed to an AI-enabled workflow platform.
Key technologies: Google Gemini API, Groq Cloud API, Node.js, PyPDF2, Resend API.
02. MMMUT NOTICE INTELLIGENCE
AI-Powered University Notice Processing & Notification System
Overview. Automated PDF notice intelligence using OCR and LLMs.
Technology stack: Node.js, OCR, Gemini API, Supabase, REST API.
GitHub repository github.com/nitin99-cyber/mmmut-notices
03 · Wi-Fi Auto Login
Automated Campus Network Authentication for Windows
Overview. Automated captive portal login with Python and Tkinter.
GitHub repository github.com/nitin99-cyber/wifilogin
`;
    const parsed = extractResumeWithHeuristics(cvText);
    assert.strictEqual(parsed.name, "NITIN DEEP");
    assert.strictEqual(parsed.institution, "Madan Mohan Malaviya University of Technology");
    assert.strictEqual(parsed.country, "India");
    assert.strictEqual(parsed.graduation_year, 2029);
    assert.ok(parsed.bio.includes("MMMUT"));
    assert.ok(parsed.coursework.includes("Data Structures and Algorithms"));
    assert.ok(parsed.skills.includes("Google Gemini API") && parsed.skills.includes("OCR"));
    assert.ok(parsed.research_interests.includes("AI Automation") || parsed.research_interests.includes("LLM Integration"));
    assert.strictEqual(parsed.projects.length, 3);
    assert.ok(parsed.projects[1].link.includes("github.com/nitin99-cyber/mmmut-notices"));
    assert.strictEqual(parsed.experiences.length, 2);
    assert.strictEqual(parsed.experiences[1].organization, "Hack With India (HWI), MMMUT");
  });

  // 29. Application Studio Intelligence Upgrade Tests (Phases 2-7)
  console.log("\n[29] Application Studio Intelligence Upgrade Tests:");
  await asyncTest("Studio Context, AI Batch/Retry/Fallback, Claim Detection, All 9 Tools & Multi-Opp Differentiation", async () => {
    const { buildPersonalizationContext, detectUnsupportedClaims } = require("../lib/studio-context");
    const { generateApplicationKit, regenerateKitSection } = require("../lib/kit-generator");
    const { validateToolSection } = require("../lib/studio-tools");

    // Seed verified project on profile 1 so resume/sop/questions are anchored
    testDb.prepare("DELETE FROM profile_projects WHERE profile_id=1").run();
    testDb.prepare(`
      INSERT INTO profile_projects (profile_id, title, description, tech_stack, link, source, verified_by_user)
      VALUES (1, 'MMMUT Notice Intelligence', 'Automated PDF extraction using OCR and Gemini API.', 'Node.js, OCR, Gemini API', 'https://github.com/nitin99-cyber/mmmut-notices', 'resume', 1)
    `).run();

    const oppsTwo = testDb.prepare("SELECT id, title, organization, is_international FROM opportunities ORDER BY id ASC LIMIT 2").all();
    const oppA = oppsTwo[0];
    const oppB = oppsTwo[1] || oppsTwo[0];

    // 1 & 2: Context construction
    const ctxA = buildPersonalizationContext(testDb, oppA.id, { constraints: { hours_per_day: 3, deadline_override: new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0] } });
    assert.ok(ctxA.student.projects.some(p => p.title === "MMMUT Notice Intelligence"));
    assert.strictEqual(ctxA.constraints.hours_per_day, 3);
    assert.strictEqual(ctxA.constraints.roadmap_mode, "emergency");

    // 3 & 5: AI success + malformed retry
    let callNum = 0;
    const mockAiSuccessWithRetry = async ({ prompt }) => {
      callNum++;
      if (prompt.includes('"brief"') && callNum === 1) {
        return { ok: true, provider: "gemini", model: "gemini-2.5-flash", data: { bad: true } }; // triggers 1 retry
      }
      if (prompt.includes('"brief"')) {
        return {
          ok: true,
          provider: "gemini",
          model: "gemini-2.5-flash",
          data: {
            brief: { executive_summary: `Tailored executive strategy for ${oppA.title} at ${oppA.organization} anchored on MMMUT Notice Intelligence.`, recommended_strategy: "Submit tailored CV & SOP before deadline." },
            resume: { diagnosis: { overall_relevance: "Strong systems alignment" }, bullet_edits: [{ section: "Projects", item_title: "MMMUT Notice Intelligence", original_bullet: "OCR pipeline", suggested_bullet: "Engineered OCR + LLM extraction pipeline.", reason_for_change: "Matches automation", requirement_addressed: "Python", evidence_needed: "Repo benchmark" }] },
            gaps: { skills: [{ skill: "Linux", category: "ALREADY_DEMONSTRATED", required_proficiency: "Intermediate", current_proficiency: "Demonstrated", evidence_supporting: "Profile", gap_severity: "LOW", why_it_matters: "Core env", priority: 3, learning_sequence: ["Review CLI"], official_resources: ["Docs"], practical_exercises: ["Bash drill"], mini_project: "CLI test", completion_criteria: "Tests pass", estimated_time: "2h" }] }
          }
        };
      }
      if (prompt.includes('"sop"')) {
        return {
          ok: true,
          provider: "gemini",
          model: "gemini-2.5-flash",
          data: {
            sop: { full_draft: `Personalized academic Statement of Purpose for ${oppA.title} at ${oppA.organization} highlighting MMMUT Notice Intelligence and undergraduate research readiness across systems and AI workflows.`, short_draft: `Concise motivation statement for ${oppA.title} highlighting MMMUT Notice Intelligence and systems skills.` },
            pitch: { proposed_title: "Reproducible Workflow Automation Proposal", problem_statement: "Manual document classification bottlenecks.", methodology: "Modular evaluation pipeline." },
            questions: { questions: [{ question: "Why join?", what_it_assesses: "Motivation", word_limit: 120, draft: "Aligned with my OCR project." }, { question: "Key project?", what_it_assesses: "Depth", word_limit: 120, draft: "Built MMMUT Notice Intelligence." }] }
          }
        };
      }
      return {
        ok: true,
        provider: "gemini",
        model: "gemini-2.5-flash",
        data: {
          outreach: { short_email: "Short inquiry draft.", detailed_email: "Detailed inquiry draft grounded in MMMUT Notice Intelligence." },
          roadmap: { days: [{ day: "Day 1", priority: "HIGH", estimated_hours: "3h", title: "Verify eligibility", tasks: ["Check portal"], expected_deliverable: "Checklist" }] },
          checklist: { items: [{ id: "chk-cv", item: "Tailored CV", classification: "REQUIRED" }, { id: "chk-sop", item: "SOP", classification: "CONDITIONAL" }, { id: "chk-lor", item: "LOR", classification: "UNKNOWN" }] }
        }
      };
    };

    const aiKit = await generateApplicationKit(testDb, oppA.id, { aiRunner: mockAiSuccessWithRetry, constraints: { hours_per_day: 3 } });
    assert.strictEqual(aiKit.generation_status, "AI_GENERATED");
    assert.ok(aiKit.provider_model.includes("gemini/gemini-2.5-flash"));
    assert.strictEqual(aiKit.generation_meta.brief.status, "AI_GENERATED");
    assert.strictEqual(aiKit.generation_meta.brief.retries, 1);

    // 4 & 19 & 20: AI failure fallback + Multi-opportunity differentiation
    const fbKitA = await generateApplicationKit(testDb, oppA.id, {
      aiRunner: async () => ({ ok: false, reason: "QUOTA_EXCEEDED", errors: ["Mock 429"] }),
      constraints: { hours_per_day: 2, deadline_override: new Date(Date.now() + 4 * 86400000).toISOString().split("T")[0] }
    });
    const fbKitB = await generateApplicationKit(testDb, oppB.id, { skipAi: true });
    assert.strictEqual(fbKitA.generation_status, "DETERMINISTIC_FALLBACK");
    assert.notStrictEqual(fbKitA.tool_payloads.brief.executive_summary, fbKitB.tool_payloads.brief.executive_summary);
    // Emergency roadmap (<7 days) respects deadline and has <= 4 days
    assert.ok(fbKitA.roadmap.length <= 4, "Emergency plan must compress to <= days_remaining");
    const deadlineA = fbKitA.context.constraints.deadline;
    assert.ok(fbKitA.roadmap.every(d => !d.date || d.date <= deadlineA), "Roadmap must never schedule past deadline");
    // Checklist classifies strictly
    assert.ok(fbKitA.tool_payloads.checklist.some(c => ["REQUIRED", "OPTIONAL", "CONDITIONAL", "UNKNOWN"].includes(c.classification)));
    // Pitch 15-section depth
    assert.ok(fbKitA.tool_payloads.pitch.methodology && fbKitA.tool_payloads.pitch.evaluation_criteria.length >= 2);
    // Outreach inquiry framing when no confirmed vacancy
    assert.ok(fbKitA.tool_payloads.outreach.vacancy_note.includes("RESEARCH_LEAD") || fbKitA.tool_payloads.outreach.vacancy_note.includes("Confirmed"));

    // 12: Word limit validator
    const wlCheck = validateToolSection("questions", [
      { question: "Q1", word_limit: 5, draft: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twentyone twentytwo twentythree twentyfour twentyfive twentysix twentyseven twentyeight twentynine thirty thirtyone thirtytwo thirtythree thirtyfour thirtyfive thirtysix thirtyseven thirtyeight thirtynine forty" },
      { question: "Q2", word_limit: 50, draft: "Short valid answer." }
    ], ctxA);
    assert.strictEqual(wlCheck.valid, false, "Word limit overflow must fail section validation");

    // 7: Unsupported claim detector (CGPA null + invented paper reading)
    const noCgpaCtx = { ...ctxA, student: { ...ctxA.student, cgpa: null, publications: [] } };
    const claims = detectUnsupportedClaims("My CGPA of 9.45 and my published paper in IEEE support why I recently read your paper on X.", noCgpaCtx);
    assert.strictEqual(claims.clean, false);
    assert.ok(claims.warnings.length >= 2);

    // 16, 17, 18: User edit preservation, 409 conflict, section regen + revision restore
    // Simulate user editing SOP
    testDb.prepare("UPDATE application_kits SET edited_sections_json='[\"sop\"]', sop_draft='USER CUSTOM SOP' WHERE id=?").run(fbKitA.id);
    await assert.rejects(
      () => regenerateKitSection(testDb, fbKitA.id, "sop", { skipAi: true, confirmOverwrite: false }),
      /manual edits/
    );
    // Regenerating roadmap does NOT erase edited sop
    testDb.prepare("UPDATE application_kits SET roadmap_json=? WHERE id=?").run(
      JSON.stringify(fbKitA.roadmap.map((r, i) => (i === 0 ? { ...r, done: true } : r))),
      fbKitA.id
    );
    const updatedRm = await regenerateKitSection(testDb, fbKitA.id, "roadmap", { skipAi: true, confirmOverwrite: true });
    assert.strictEqual(updatedRm.sop_draft, "USER CUSTOM SOP");
    assert.ok(updatedRm.revisions.length >= 1, "Previous section snapshot preserved in revisions");

    // 6: Missing profile projects yields AWAITING_USER_INFO cleanly without fabricating projects
    testDb.prepare("DELETE FROM profile_projects WHERE profile_id=1").run();
    testDb.prepare("DELETE FROM profile_experiences WHERE profile_id=1").run();
    const emptyProjKit = await generateApplicationKit(testDb, oppA.id, { skipAi: true });
    assert.strictEqual(emptyProjKit.generation_status, "AWAITING_USER_INFO");
    assert.ok(emptyProjKit.tool_payloads.resume.missing_evidence_plan.some(m => m.what_is_absent.includes("No saved projects")));
  });

  // 30. Personalized Email Digest, MNC/Startup/LinkedIn Discovery, Weekly 10-Startup Outreach & PWA
  console.log("\n[30] Personalized Digest, MNC/Startup/LinkedIn Discovery & Weekly 10-Startup Outreach Tests:");
  await asyncTest("Discovery supports MNCs, Startups, LinkedIn hiring leads, and personalized search launchers", async () => {
    const { buildPersonalizedSearchLaunchers } = require("../lib/discovery");
    const { evaluateSourceWithHeuristics } = require("../lib/source-verifier");
    const { refineAndIngestCandidate } = require("../lib/ingestor");

    // 1. Catalog & ATS recognition
    const atsEval = evaluateSourceWithHeuristics({
      url: "https://boards.greenhouse.io/razorpay/jobs/12345",
      name: "Backend Intern",
      organization: "Razorpay"
    });
    assert.ok(atsEval.authenticity_score >= 85 && atsEval.is_official, "Greenhouse ATS board must score >= 85");

    // 2. Resume-driven query generation across TECH_MNC, STARTUP, LINKEDIN_PEOPLE
    testDb.prepare("UPDATE profile SET skills='Rust, Go, Kubernetes, Cybersecurity', target_roles='Systems Intern', preferred_locations='Bengaluru, Remote' WHERE id=1").run();
    const prof = testDb.prepare("SELECT * FROM profile WHERE id=1").get();
    const engine = new DiscoveryEngine(testDb);
    const mncQueries = engine.buildSpecDrivenQueries(prof, { institution_scope: "TECH_MNC" });
    const startupQueries = engine.buildSpecDrivenQueries(prof, { institution_scope: "STARTUP" });
    const liQueries = engine.buildSpecDrivenQueries(prof, { institution_scope: "LINKEDIN_PEOPLE" });
    assert.ok(mncQueries.some(q => q.category === "TECH_MNC" && /Rust|Go|careers\.google\.com/i.test(q.query)));
    assert.ok(startupQueries.some(q => q.category === "STARTUP" && /workatastartup|wellfound|Rust|Go/i.test(q.query)));
    assert.ok(liQueries.some(q => q.category === "LINKEDIN_JOBS" || q.category === "LINKEDIN_PEOPLE"));

    // 3. Personalized launchers reflect user resume skills & location
    const launchers = buildPersonalizedSearchLaunchers(prof, testDb);
    assert.ok(launchers.length >= 5);
    assert.ok(launchers.some(l => l.url.includes("linkedin.com/jobs/search") && l.url.includes("Bengaluru")));
    assert.ok(launchers.some(l => l.url.includes("linkedin.com/search/results/content")));
    assert.ok(launchers.some(l => l.url.includes("workatastartup.com")));

    // 4. Search-indexed LinkedIn lead ingests cleanly even when direct HTTP fetch is skipped/blocked
    const liRes = await refineAndIngestCandidate(testDb, {
      url: "https://www.linkedin.com/jobs/view/software-engineering-intern-at-acme-99887766",
      title: "Software Engineering Intern — Acme Cloud",
      snippet: "Acme Cloud is hiring B.Tech CSE summer research & backend engineering interns in Bengaluru. Stipend Rs. 50,000/month.",
      organization: "Acme Cloud"
    }, { skipFetch: true });
    assert.strictEqual(liRes.status, "EXTRACTED");
    assert.strictEqual(liRes.opportunity.verification_status, "PARTIALLY_VERIFIED");
  });

  await asyncTest("Weekly 10-Startup Outreach prepares 10 grounded Email + LinkedIn drafts and tracks weekly quota", async () => {
    const {
      prepareWeeklyStartupBatch,
      getWeeklyOutreachSummary,
      generateStartupOutreachDrafts,
      getCurrentWeekKey
    } = require("../lib/outreach");

    // Add a real project to verify grounded citation in outreach drafts
    testDb.prepare("INSERT INTO profile_projects (profile_id, title, tech_stack, description, source, verified_by_user) VALUES (1, 'ZeroTrust Packet Filter', 'Python, Linux, Docker', 'eBPF packet inspection', 'manual', 1)").run();

    const summary = await prepareWeeklyStartupBatch(testDb, { goal: 10, skipAi: true });
    assert.strictEqual(summary.goal, 10);
    const weekTargets = summary.targets.filter(t => t.week_key === summary.weekKey);
    assert.strictEqual(weekTargets.length, 10, "Must prepare exactly 10 startups for current week");
    assert.ok(weekTargets.every(t => t.email_subject && t.email_draft && t.linkedin_note && t.linkedin_dm));
    assert.ok(weekTargets.every(t => t.linkedin_note.length <= 300), "LinkedIn connection note must fit 300-char limit");
    assert.ok(weekTargets.some(t => t.email_draft.includes("ZeroTrust Packet Filter")), "Outreach email must cite actual saved project");

    // Refresh single draft deterministically
    const refreshed = await generateStartupOutreachDrafts(testDb, weekTargets[0], null, { skipAi: true });
    assert.ok(refreshed.linkedin_note.length <= 300);

    // Mark first target SENT and verify weekly quota increments
    testDb.prepare("UPDATE outreach_targets SET status='SENT', sent_at=CURRENT_TIMESTAMP WHERE id=?").run(weekTargets[0].id);
    const after = getWeeklyOutreachSummary(testDb);
    assert.strictEqual(after.weekKey, getCurrentWeekKey());
    assert.strictEqual(after.sentCount, 1);
    assert.strictEqual(after.remaining, 9);
  });

  await asyncTest("Personalized Email Digest builds tailored matches + outreach and deduplicates per frequency", async () => {
    const { buildPersonalizedDigest, dispatchPersonalizedDigest } = require("../lib/mailer");

    testDb.prepare(`
      UPDATE profile SET
        email='builder@example.com',
        email_notifications_enabled=1,
        email_digest_frequency='WEEKLY',
        email_min_match_score=40,
        email_include_outreach=1
      WHERE id=1
    `).run();

    const digest = buildPersonalizedDigest(testDb);
    assert.ok(digest.subject.includes("Opportunity Radar"));
    assert.ok(digest.html.includes("Weekly Startup Outreach"));
    assert.ok(digest.topMatches.length >= 1);

    let sentEmails = [];
    const mockTransport = {
      sendMail: async (opts) => { sentEmails.push(opts); return { messageId: `mock-${sentEmails.length}` }; }
    };

    const first = await dispatchPersonalizedDigest(testDb, { transportOverride: mockTransport });
    assert.strictEqual(first.sent, true);
    assert.strictEqual(sentEmails.length, 1);

    // Same week automatic run must deduplicate
    const second = await dispatchPersonalizedDigest(testDb, { transportOverride: mockTransport });
    assert.strictEqual(second.sent, false);
    assert.strictEqual(second.reason, "ALREADY_SENT_DEDUP");
    assert.strictEqual(sentEmails.length, 1);

    // Manual force send still delivers
    const forced = await dispatchPersonalizedDigest(testDb, { force: true, transportOverride: mockTransport });
    assert.strictEqual(forced.sent, true);
    assert.strictEqual(sentEmails.length, 2);
  });

  await asyncTest("HTTP API for Outreach, Launchers, Personalized Digest Preview & PWA assets works end-to-end", async () => {
    const fs = require("fs");
    assert.ok(fs.existsSync(path.join(__dirname, "..", "public", "manifest.json")));
    assert.ok(fs.existsSync(path.join(__dirname, "..", "public", "sw.js")));
    assert.ok(fs.existsSync(path.join(__dirname, "..", "public", "icon.svg")));

    const httpDbPath = path.join(__dirname, "test-http-outreach.db");
    const httpAuthPath = path.join(__dirname, "test-http-outreach-auth.db");
    const tenantsDir = path.join(__dirname, "tenants");
    for (const p of [httpDbPath, httpAuthPath]) {
      for (const ext of ["", "-wal", "-shm"]) { try { fs.unlinkSync(p + ext); } catch {} }
    }
    try { fs.rmSync(tenantsDir, { recursive: true, force: true }); } catch {}

    const prevDbEnv = process.env.RADAR_DB_PATH;
    const prevAuthEnv = process.env.RADAR_AUTH_DB_PATH;
    const prevSchedEnv = process.env.DISABLE_BACKGROUND_SCHEDULER;
    const prevSupa = process.env.DATABASE_URL;
    const prevSmtpHost = process.env.SMTP_HOST;
    process.env.RADAR_DB_PATH = httpDbPath;
    process.env.RADAR_AUTH_DB_PATH = httpAuthPath;
    process.env.DISABLE_BACKGROUND_SCHEDULER = "true";
    process.env.DATABASE_URL = "";
    process.env.SMTP_HOST = "";

    let server;
    try {
      delete require.cache[require.resolve("../server")];
      const { app } = require("../server");
      server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
      });
      const base = `http://127.0.0.1:${server.address().port}`;

      const setupRes = await fetch(`${base}/api/auth/setup-owner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Outreach Owner", email: "owner2@test.local", password: "TestPassword123!" })
      });
      assert.strictEqual(setupRes.status, 201);
      const ownerCookie = (setupRes.headers.get("set-cookie") || "").split(";")[0];
      const authFetch = (url, opts = {}) => fetch(url, {
        ...opts,
        headers: { ...(opts.headers || {}), Cookie: ownerCookie }
      });

      // Launchers endpoint
      const lRes = await (await authFetch(`${base}/api/discovery/launchers`)).json();
      assert.ok(Array.isArray(lRes.launchers) && lRes.launchers.length >= 5);

      // Prepare weekly 10 startups
      const prep = await (await authFetch(`${base}/api/outreach/prepare-weekly`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipAi: true })
      })).json();
      assert.strictEqual(prep.ok, true);
      assert.strictEqual(prep.goal, 10);
      assert.strictEqual(prep.targets.filter(t => t.week_key === prep.weekKey).length, 10);

      // Mark one startup SENT -> increments sentCount and creates follow-up reminder
      const firstTarget = prep.targets[0];
      const patchRes = await (await authFetch(`${base}/api/outreach/${firstTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "SENT", channel: "LINKEDIN", contact_email: "cto@startup.io" })
      })).json();
      assert.strictEqual(patchRes.summary.sentCount, 1);
      assert.strictEqual(patchRes.target.contact_email, "cto@startup.io");

      // Digest preview endpoint
      const preview = await (await authFetch(`${base}/api/notifications/digest-preview`)).json();
      assert.ok(preview.subject && preview.html && preview.outreach.sentCount === 1);

      // Access request -> triggers owner mail alert + approval + strict tenant isolation
      const nodemailer = require("nodemailer");
      const origCreateTransport = nodemailer.createTransport;
      const prevSmtpUser = process.env.SMTP_USER;
      const prevSmtpPass = process.env.SMTP_PASS;
      const alertMails = [];
      nodemailer.createTransport = () => ({
        sendMail: async (opts) => { alertMails.push(opts); return { messageId: `http-alert-${alertMails.length}` }; }
      });
      process.env.SMTP_HOST = "smtp.mock.local";
      process.env.SMTP_USER = "alerts@mock.local";
      process.env.SMTP_PASS = "mock-pass";
      let reqAccJson;
      try {
        const reqAcc = await fetch(`${base}/api/auth/request-access`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "guest@test.local", name: "Guest Student", note: "Summer 2027" })
        });
        assert.strictEqual(reqAcc.status, 201);
        reqAccJson = await reqAcc.json();
      } finally {
        nodemailer.createTransport = origCreateTransport;
        process.env.SMTP_HOST = "";
        if (prevSmtpUser === undefined) delete process.env.SMTP_USER; else process.env.SMTP_USER = prevSmtpUser;
        if (prevSmtpPass === undefined) delete process.env.SMTP_PASS; else process.env.SMTP_PASS = prevSmtpPass;
      }
      assert.strictEqual(reqAccJson.alertSent, true, "Access request must trigger mail alert to owner");
      assert.strictEqual(alertMails.length, 1);
      assert.strictEqual(alertMails[0].to, "owner2@test.local");
      assert.ok(alertMails[0].text.includes("guest@test.local"));

      const notifLogs = await (await authFetch(`${base}/api/notifications/logs`)).json();
      assert.ok(notifLogs.some(l => l.notification_type === "ACCESS_REQUEST_ALERT" && l.status === "SENT"));

      const adminList = await (await authFetch(`${base}/api/admin/access-requests`)).json();
      assert.strictEqual(adminList.requests.length, 1);
      assert.strictEqual(adminList.requests[0].email, "guest@test.local");

      const approveRes = await (await authFetch(`${base}/api/admin/access-requests/${adminList.requests[0].id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      })).json();
      assert.strictEqual(approveRes.ok, true);
      assert.ok(approveRes.tempPassword);

      const guestLogin = await fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "guest@test.local", password: approveRes.tempPassword })
      });
      assert.strictEqual(guestLogin.status, 200);
      const guestCookie = (guestLogin.headers.get("set-cookie") || "").split(";")[0];
      const guestApps = await (await fetch(`${base}/api/applications`, { headers: { Cookie: guestCookie } })).json();
      assert.strictEqual(guestApps.length, 0, "Approved user workspace must start isolated with zero owner applications");

      // PWA manifest served over HTTP
      const manifestRes = await fetch(`${base}/manifest.json`);
      assert.strictEqual(manifestRes.status, 200);
      const manifestJson = await manifestRes.json();
      assert.strictEqual(manifestJson.display, "standalone");
    } finally {
      if (server) await new Promise(r => server.close(r));
      delete require.cache[require.resolve("../server")];
      if (prevDbEnv === undefined) delete process.env.RADAR_DB_PATH; else process.env.RADAR_DB_PATH = prevDbEnv;
      if (prevAuthEnv === undefined) delete process.env.RADAR_AUTH_DB_PATH; else process.env.RADAR_AUTH_DB_PATH = prevAuthEnv;
      if (prevSchedEnv === undefined) delete process.env.DISABLE_BACKGROUND_SCHEDULER; else process.env.DISABLE_BACKGROUND_SCHEDULER = prevSchedEnv;
      if (prevSupa !== undefined) process.env.DATABASE_URL = prevSupa;
      if (prevSmtpHost === undefined) delete process.env.SMTP_HOST; else process.env.SMTP_HOST = prevSmtpHost;
      for (const p of [httpDbPath, httpAuthPath]) {
        for (const ext of ["", "-wal", "-shm"]) { try { fs.unlinkSync(p + ext); } catch {} }
      }
      try { fs.rmSync(tenantsDir, { recursive: true, force: true }); } catch {}
    }
  });

  // 31. Access Request Owner Email Alert & Supabase Hydration Resilience Tests
  console.log("\n[31] Access Request Mail Alert & Supabase Hydration Tests:");
  await asyncTest("sendAccessRequestAlert emails owner immediately (even if digest opt-in is off) and deduplicates repeats", async () => {
    const { sendAccessRequestAlert } = require("../lib/mailer");
    testDb.prepare("UPDATE profile SET email_notifications_enabled=0 WHERE id=1").run();

    const sentEmails = [];
    const mockTransport = {
      sendMail: async (opts) => { sentEmails.push(opts); return { messageId: `alert-${sentEmails.length}` }; }
    };

    const res1 = await sendAccessRequestAlert(testDb, {
      requesterEmail: "newuser@college.edu",
      requesterName: "Aarav Sharma",
      note: "Applying for Summer 2027",
      requestId: 42,
      ownerEmail: "owner@nitindeep.in",
      ownerName: "Nitin Deep",
      appUrl: "https://opportunity-radar.onrender.com",
      referenceKey: "access-req-42-first",
      transportOverride: mockTransport
    });
    assert.strictEqual(res1.sent, true);
    assert.strictEqual(sentEmails.length, 1);
    assert.strictEqual(sentEmails[0].to, "owner@nitindeep.in");
    assert.ok(sentEmails[0].subject.includes("Aarav Sharma"));
    assert.ok(sentEmails[0].text.includes("newuser@college.edu"));
    assert.ok(sentEmails[0].html.includes("https://opportunity-radar.onrender.com/dashboard/settings"));

    const resDup = await sendAccessRequestAlert(testDb, {
      requesterEmail: "newuser@college.edu",
      requesterName: "Aarav Sharma",
      note: "Applying for Summer 2027",
      requestId: 42,
      ownerEmail: "owner@nitindeep.in",
      ownerName: "Nitin Deep",
      appUrl: "https://opportunity-radar.onrender.com",
      referenceKey: "access-req-42-first",
      transportOverride: mockTransport
    });
    assert.strictEqual(resDup.sent, false);
    assert.strictEqual(resDup.reason, "ALREADY_SENT_DEDUP");
    assert.strictEqual(sentEmails.length, 1);
  });

  await asyncTest("hydrateFromSupabase cleanly replaces seed rows without UNIQUE conflicts and restores applications", async () => {
    const fs = require("fs");
    const { hydrateFromSupabase, DURABLE_TABLES } = require("../lib/postgres");
    const hydDbPath = path.join(__dirname, "test-hydrate.db");
    for (const ext of ["", "-wal", "-shm"]) { try { fs.unlinkSync(hydDbPath + ext); } catch {} }
    const hydDb = initDb(hydDbPath);
    try {
      setupSchema(hydDb);
      seedDatabase(hydDb);
      // Simulate conflicting seed ID vs remote source ID and stale local reminder
      hydDb.prepare("INSERT INTO reminders (title, reminder_type, due_date, reference_id, reference_type) VALUES ('Stale Local', 'DEADLINE', '2027-01-01', 1, 'opportunity')").run();

      const remoteRows = {
        organizations: hydDb.prepare("SELECT * FROM organizations").all(),
        sources: hydDb.prepare("SELECT * FROM sources").all().map((s, idx) => ({ ...s, id: idx + 1000 })), // shifted IDs!
        opportunities: hydDb.prepare("SELECT * FROM opportunities").all(),
        profile: [{ ...hydDb.prepare("SELECT * FROM profile WHERE id=1").get(), name: "Nitin Live", email: "nitin@live.test" }],
        applications: [{
          id: 99,
          opportunity_id: 1,
          status: "APPLIED",
          applied_date: "2026-12-19",
          follow_up_date: "2027-01-02",
          notes: "Migrated app",
          portal_login_info: "",
          submitted_kit_id: null,
          submitted_snapshot_json: "{}",
          created_at: new Date(),
          updated_at: new Date()
        }],
        reminders: []
      };

      const mockPg = {
        query: async (sql) => {
          if (sql.includes("COUNT(*)::int")) {
            if (sql.includes("FROM opportunities")) return { rows: [{ cnt: remoteRows.opportunities.length }] };
            if (sql.includes("FROM applications")) return { rows: [{ cnt: 1 }] };
            return { rows: [{ cnt: 0 }] };
          }
          for (const t of DURABLE_TABLES) {
            if (sql.includes(`FROM ${t} `)) return { rows: remoteRows[t] || [] };
          }
          return { rows: [] };
        }
      };

      const status = await hydrateFromSupabase(hydDb, mockPg);
      assert.strictEqual(status.hydrated, true);
      assert.strictEqual(hydDb.prepare("SELECT name FROM profile WHERE id=1").get().name, "Nitin Live");
      assert.strictEqual(hydDb.prepare("SELECT COUNT(*) AS c FROM applications").get().c, 1);
      assert.strictEqual(hydDb.prepare("SELECT COUNT(*) AS c FROM reminders").get().c, 0);
    } finally {
      hydDb.close();
      for (const ext of ["", "-wal", "-shm"]) { try { fs.unlinkSync(hydDbPath + ext); } catch {} }
    }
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
