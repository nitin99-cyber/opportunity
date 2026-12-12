/**
 * Global Opportunity Matching and Scoring Engine
 * Evaluates 5 separate dimensions:
 * 1. Relevance Score (skills, research interests, career alignment)
 * 2. Eligibility Status (degree, branch, year, CGPA, nationality, affiliation)
 * 3. Funding Score (completeness and quality of financial support)
 * 4. Practical Feasibility Score (location, travel, visa, accommodation, work mode)
 * 5. Verification Status (official source strength and freshness)
 */

const { classifyFunding } = require("./funding");
const { compareSkillsAndInterests, splitAndCanonicalizeList } = require("./skill-taxonomy");

function normalizeText(text) {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, " ")
    .split(/\s+/)
    .filter(t => t.length > 1);
}

function tokenizeList(str) {
  if (!str) return [];
  return String(str)
    .split(/[,;\n|/]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Evaluates candidate eligibility across academic and global criteria.
 * States: ELIGIBLE, POSSIBLY_ELIGIBLE, INELIGIBLE, INSUFFICIENT_INFORMATION
 */
function evaluateEligibility(profile, opp) {
  const reasons = [];
  let isEligible = true;
  let isPossibly = false;
  let hasMissingInfo = false;

  const oppEligibility = (opp.eligibility || "").toLowerCase();
  const degreeReq = (opp.degree_requirements || "").toLowerCase();
  const branchReq = (opp.branch_requirements || "").toLowerCase();
  const yearReq = (opp.year_requirements || "").toLowerCase();
  const cgpaReq = opp.cgpa_requirements;
  const nationalityReq = (opp.nationality_restrictions || "").toLowerCase();
  const affiliationReq = (opp.institution_affiliation || opp.university_requirements || "").toLowerCase();

  // 1. Degree check
  const candidateDegree = (profile.degree || "B.Tech").toLowerCase();
  if (degreeReq) {
    if (degreeReq.includes("b.tech") || degreeReq.includes("b.e") || degreeReq.includes("undergraduate") || degreeReq.includes("ug") || degreeReq.includes("bachelor") || degreeReq.includes("all degrees")) {
      reasons.push("Degree criteria satisfied (B.Tech / Undergraduate)");
    } else if (degreeReq.includes("phd only") || degreeReq.includes("master only") || (degreeReq.includes("m.tech") && !degreeReq.includes("b.tech"))) {
      isEligible = false;
      reasons.push(`Degree mismatch: requires ${opp.degree_requirements}`);
    } else {
      isPossibly = true;
      reasons.push("Degree requirement partially matches or needs verification");
    }
  }

  // 2. Branch check
  const candidateBranch = (profile.branch || "Computer Science").toLowerCase();
  if (branchReq) {
    const directMatches = ["computer", "cse", "it", "information technology", "software", "circuital", "all branches", "any discipline", "any branch", "stem", "engineering and science"];
    const hasDirectMatch = directMatches.some(b => branchReq.includes(b));
    const nonCseBranches = ["mechanical only", "civil only", "civil engineering only", "chemical only", "biotech only", "metallurgy", "textile", "mining"];
    const hasNonCseBranch = nonCseBranches.some(b => branchReq.includes(b));

    if (hasDirectMatch) {
      reasons.push("Branch criteria satisfied (Computer Science / Allied STEM)");
    } else if (hasNonCseBranch) {
      isEligible = false;
      reasons.push(`Branch mismatch: requires ${opp.branch_requirements}`);
    } else if (branchReq.includes("engineering")) {
      reasons.push("General engineering disciplines eligible");
    } else {
      isPossibly = true;
      reasons.push("Specific branch restrictions require review");
    }
  }

  // 3. Year of study check
  const candidateYear = Number(profile.current_year) || 2;
  if (yearReq) {
    const yearMatches = (
      (yearReq.includes("all years") || yearReq.includes("any year") || yearReq.includes("2nd") || yearReq.includes("2") || yearReq.includes("second") || yearReq.includes("pre-final") || yearReq.includes("undergraduate") || yearReq.includes("sophomore")) &&
      !yearReq.includes("final year only") && !yearReq.includes("graduating only")
    );
    if (yearMatches) {
      reasons.push(`Academic year suitable (Year ${candidateYear} undergraduate)`);
    } else if (yearReq.includes("3rd year only") || yearReq.includes("final year only")) {
      isEligible = false;
      reasons.push(`Year mismatch: requires ${opp.year_requirements}`);
    } else {
      isPossibly = true;
      reasons.push("Year of study requirement requires review");
    }
  }

  // 4. CGPA check
  if (cgpaReq) {
    const minCgpaMatch = String(cgpaReq).match(/([0-9]+\.?[0-9]*)/);
    if (minCgpaMatch) {
      const minCgpa = parseFloat(minCgpaMatch[1]);
      const candCgpa = parseFloat(profile.cgpa) || 8.0;
      if (candCgpa >= minCgpa) {
        reasons.push(`CGPA requirement met (${candCgpa} >= ${minCgpa})`);
      } else {
        isEligible = false;
        reasons.push(`CGPA below required cutoff (${candCgpa} < ${minCgpa})`);
      }
    }
  }

  // 5. Global Nationality / Citizenship restriction check
  if (nationalityReq) {
    const candidateCountry = (profile.country || "India").toLowerCase();
    const isDomesticOnly = nationalityReq.includes("us citizens only") ||
      nationalityReq.includes("eu citizens only") ||
      nationalityReq.includes("singapore citizens only") ||
      nationalityReq.includes("permanent residents only") ||
      nationalityReq.includes("domestic students only");

    const isOpenInternational = nationalityReq.includes("all nationalities") ||
      nationalityReq.includes("open to international") ||
      nationalityReq.includes("worldwide") ||
      nationalityReq.includes("no restriction");

    const isIndianMatch = candidateCountry.includes("india") && (
      nationalityReq.includes("indian") ||
      nationalityReq.includes("recognized indian") ||
      nationalityReq.includes("india")
    );

    if (isOpenInternational) {
      reasons.push("International applicants explicitly eligible");
    } else if (isDomesticOnly) {
      isEligible = false;
      reasons.push(`Nationality restriction: ${opp.nationality_restrictions}`);
    } else if (isIndianMatch) {
      reasons.push("Indian nationality / institution criterion satisfied");
    } else {
      isPossibly = true;
      reasons.push("Specific citizenship/visa eligibility requires review");
    }
  }

  // 6. Institutional affiliation check
  if (affiliationReq) {
    if (affiliationReq.includes("internal students only") || affiliationReq.includes("host university only")) {
      isEligible = false;
      reasons.push("Restricted to internal host university students");
    } else if (affiliationReq.includes("external") || affiliationReq.includes("any accredited")) {
      reasons.push("Open to students from external universities");
    }
  }

  // General text checks if structured requirements are empty
  if (!degreeReq && !branchReq && !yearReq && !cgpaReq && !nationalityReq) {
    if (!oppEligibility || oppEligibility.includes("unknown") || oppEligibility.trim() === "") {
      return {
        status: "INSUFFICIENT_INFORMATION",
        reasons: ["Eligibility criteria not detailed in original announcement; official review advised."]
      };
    } else {
      if (oppEligibility.includes("undergraduate") || oppEligibility.includes("b.tech") || oppEligibility.includes("engineering") || oppEligibility.includes("students enrolled")) {
        reasons.push("Undergraduate engineering/science students generally eligible");
      } else {
        isPossibly = true;
        reasons.push("Requires verification against official guideline text");
      }
    }
  }

  let finalStatus;
  if (!isEligible) {
    finalStatus = "INELIGIBLE";
  } else if (isPossibly) {
    finalStatus = "POSSIBLY_ELIGIBLE";
  } else {
    finalStatus = "ELIGIBLE";
  }

  return {
    status: finalStatus,
    reasons
  };
}

/**
 * Calculates Practical Feasibility Score (0 to 100)
 * Evaluates work mode, travel, relocation, and international visa considerations.
 */
function calculateFeasibilityScore(profile, opp) {
  let score = 70; // baseline
  const reasons = [];
  const workMode = (opp.work_mode || "ON_SITE").toUpperCase();
  const oppRegion = (opp.region || "India").toLowerCase();
  const oppCountry = (opp.country || "India").toLowerCase();

  // Work mode
  if (workMode === "REMOTE") {
    score += 25;
    reasons.push("Remote participation available: No relocation or visa barriers (+25)");
  } else if (workMode === "HYBRID") {
    score += 15;
    reasons.push("Hybrid work mode (+15)");
  } else if (workMode === "ON_SITE") {
    if (oppCountry.includes("india") || oppRegion.includes("india")) {
      score += 20;
      reasons.push("Domestic on-site location: straightforward travel (+20)");
    } else {
      // International on-site
      const hasVisa = opp.visa_support && !opp.visa_support.toLowerCase().includes("no visa");
      const hasTravel = opp.funding_components && opp.funding_components.some(c => c.component === "TRAVEL" && c.is_covered);
      const hasAccommodation = opp.funding_components && opp.funding_components.some(c => c.component === "ACCOMMODATION" && c.is_covered);

      if (hasVisa && (hasTravel || hasAccommodation)) {
        score += 15;
        reasons.push("International on-site with visa & logistical support provided (+15)");
      } else if (hasVisa) {
        score += 5;
        reasons.push("International visa support documented (+5)");
      } else {
        score -= 15;
        reasons.push("International travel requires independent visa and accommodation arrangement (-15)");
      }

      if (profile.willing_to_relocate === 0) {
        score -= 20;
        reasons.push("Profile prefers minimal international relocation (-20)");
      }
    }
  }

  return {
    score: Math.min(100, Math.max(0, score)),
    reasons
  };
}

/**
 * Calculates Funding Score (0 to 100)
 */
function calculateFundingScore(opp) {
  const fClass = (opp.funding_classification || "UNKNOWN").toUpperCase();
  switch (fClass) {
    case "FULLY_FUNDED":
      return { score: 100, label: "Fully Funded (100/100)" };
    case "SUBSTANTIALLY_FUNDED":
      return { score: 80, label: "Substantially Funded (80/100)" };
    case "PARTIALLY_FUNDED":
      return { score: 55, label: "Partially Funded (55/100)" };
    case "STIPEND_ONLY":
      return { score: 50, label: "Stipend Only (50/100)" };
    case "UNFUNDED":
      return { score: 10, label: "Unfunded / Unpaid (10/100)" };
    case "UNKNOWN":
    default:
      return { score: 30, label: "Funding Details Unverified (30/100)" };
  }
}

/**
 * Computes composite match and retains 5 separate dimensions:
 * 1. relevance_score
 * 2. eligibility
 * 3. funding_score
 * 4. feasibility_score
 * 5. verification_status
 */
function calculateMatchScore(profile, opp) {
  const breakdown = [];

  // 1 & 2. Normalized Skill & Research Alignment (Taxonomy + Aliases + Word-Boundary + Related Concepts)
  const hybrid = compareSkillsAndInterests(profile, opp);
  const profileInterests = splitAndCanonicalizeList(`${profile.technical_interests || ""}, ${profile.research_interests || ""}, ${profile.coursework || ""}`);
  const candidateSkills = splitAndCanonicalizeList(`${profile.skills || ""}, ${profile.languages || ""}`);

  const effectiveInterestHits = hybrid.matched_interests.length + hybrid.related_interests.length * 0.45;
  const interestRatio = profileInterests.size > 0 ? Math.min(effectiveInterestHits / 3, 1.0) : 0.4;
  const interestScore = Math.round(interestRatio * 30);

  const effectiveSkillHits = hybrid.matched_skills.length + hybrid.related_skills.length * 0.45;
  const skillRatio = candidateSkills.size > 0 ? Math.min(effectiveSkillHits / 3, 1.0) : 0.4;
  const skillScore = Math.round(skillRatio * 25);

  const relevanceRaw = Math.min(
    100,
    Math.round(((interestRatio * 0.5) + (skillRatio * 0.4) + (hybrid.semantic_signal * 0.1)) * 100)
  );

  if (interestScore >= 20) {
    breakdown.push(`High research alignment in ${hybrid.matched_interests.length} topic(s) (+${interestScore}/30)`);
  } else if (interestScore > 0) {
    breakdown.push(`Research / domain overlap (${hybrid.matched_interests.length} direct, ${hybrid.related_interests.length} related) (+${interestScore}/30)`);
  } else {
    breakdown.push(`General STEM / Computing scope (+0/30)`);
  }

  if (skillScore >= 18) {
    breakdown.push(`Strong skill alignment (${hybrid.matched_skills.join(", ")}) (+${skillScore}/25)`);
  } else if (skillScore > 0) {
    breakdown.push(`Skill alignment (${hybrid.matched_skills.length} matched, ${hybrid.related_skills.length} related) (+${skillScore}/25)`);
  } else {
    breakdown.push(`General technical requirements (+0/25)`);
  }

  // 3. Academic Suitability & Eligibility
  const eligibility = evaluateEligibility(profile, opp);
  let academicScore = 0;
  if (eligibility.status === "ELIGIBLE") {
    academicScore = 15;
    breakdown.push(`Full academic suitability: Year, Degree & Branch fit (+15/15)`);
  } else if (eligibility.status === "POSSIBLY_ELIGIBLE") {
    academicScore = 10;
    breakdown.push(`Likely academic suitability; verify specific branch rules (+10/15)`);
  } else if (eligibility.status === "INSUFFICIENT_INFORMATION") {
    academicScore = 8;
    breakdown.push(`Academic criteria unstated; review required (+8/15)`);
  } else {
    academicScore = 0;
    breakdown.push(`Academic criteria mismatch (0/15)`);
  }

  // 4. Quality & Evidence Verification
  let qualityScore = 0;
  const orgUpper = (opp.organization || "").toUpperCase();
  const isOfficialOrg = ["IIT", "NIT", "IIIT", "IISC", "IISER", "ISRO", "DRDO", "CSIR", "BARC", "C-DAC", "TIFR", "IASC", "JNCASR", "INDIAAI", "AICTE", "CERN", "MIT", "ETH", "EPFL", "DAAD", "STANFORD", "MICROSOFT", "OXFORD", "CAMBRIDGE"].some(k => orgUpper.includes(k));
  if (isOfficialOrg) qualityScore += 5;
  if (opp.verification_status === "VERIFIED") qualityScore += 3;
  else if (opp.verification_status === "PARTIALLY_VERIFIED") qualityScore += 2;
  if (opp.official_url) qualityScore += 2;
  qualityScore = Math.min(qualityScore, 10);
  breakdown.push(`Authoritative institutional source & evidence verified (+${qualityScore}/10)`);

  // 5. Funding Score & Preference
  const fundingInfo = calculateFundingScore(opp);
  let fundingFactor = 0;
  const fundingUpper = String(opp.funding || "").toUpperCase();
  const fClass = String(opp.funding_classification || "").toUpperCase();

  if (fClass === "FULLY_FUNDED") {
    fundingFactor = 10;
    breakdown.push(`Fully Funded: Complete living, tuition, and travel coverage (+10/10)`);
  } else if (fClass === "SUBSTANTIALLY_FUNDED" || fundingUpper === "PAID" || fundingUpper === "FUNDED") {
    fundingFactor = 8;
    breakdown.push(`Funded / Stipendiary opportunity (+8/10)`);
  } else if (fClass === "PARTIALLY_FUNDED" || fClass === "STIPEND_ONLY") {
    fundingFactor = 6;
    breakdown.push(`Partial funding / stipend coverage (+6/10)`);
  } else if (fundingUpper === "UNPAID" || fClass === "UNFUNDED") {
    fundingFactor = profile.funding_preference === "PAID_ONLY" ? 2 : 4;
    breakdown.push(`Unpaid academic research position (+${fundingFactor}/10)`);
  } else {
    fundingFactor = 5;
    breakdown.push(`Funding not specified in notice (+5/10)`);
  }

  // 6. Recency and Summer 2027 Validity
  let recencyScore = 6;
  if (opp.season && opp.season.toLowerCase().includes("summer 2027")) {
    recencyScore += 2;
  }
  if (opp.deadline) {
    const today = new Date().toISOString().split("T")[0];
    if (opp.deadline >= today) {
      recencyScore = Math.min(10, recencyScore + 4);
      breakdown.push(`Active opening with upcoming deadline (+${recencyScore}/10)`);
    } else {
      recencyScore = 0;
      breakdown.push(`Announcement deadline expired (+0/10)`);
    }
  } else {
    recencyScore = 7;
    breakdown.push(`Rolling or upcoming season announcement (+7/10)`);
  }

  // Feasibility evaluation
  const feasibility = calculateFeasibilityScore(profile, opp);

  // Composite score calculation (0 to 100)
  let totalScore = interestScore + skillScore + academicScore + qualityScore + fundingFactor + recencyScore;

  // Modulate total if ineligible
  if (eligibility.status === "INELIGIBLE") {
    totalScore = Math.min(totalScore, 35);
  }

  // Collect explicit unknown criteria so missing info is transparent
  const unknownRequirements = [];
  if (!opp.degree_requirements) unknownRequirements.push("Degree requirement unstated");
  if (!opp.branch_requirements) unknownRequirements.push("Branch restriction unstated");
  if (!opp.cgpa_requirements) unknownRequirements.push("CGPA cutoff unstated");
  if (!opp.nationality_restrictions) unknownRequirements.push("Nationality policy unstated");
  if (!opp.funding_classification || opp.funding_classification === "UNKNOWN") unknownRequirements.push("Funding coverage unverified");

  return {
    score: Math.min(100, Math.max(0, totalScore)),
    relevance_score: relevanceRaw,
    eligibility,
    funding_score: fundingInfo.score,
    funding_label: fundingInfo.label,
    feasibility_score: feasibility.score,
    feasibility_reasons: feasibility.reasons,
    verification_status: opp.verification_status || "UNVERIFIED",
    matched_skills: hybrid.matched_skills,
    related_skills: hybrid.related_skills,
    missing_skills: hybrid.missing_skills,
    matched_interests: hybrid.matched_interests,
    related_interests: hybrid.related_interests,
    semantic_signal: hybrid.semantic_signal,
    unknown_requirements: unknownRequirements,
    match_disclaimer: "Suitability alignment based on published requirements and profile overlap — not admission probability.",
    breakdown,
    factors: {
      research_interest: interestScore,
      skills: skillScore,
      academic: academicScore,
      quality: qualityScore,
      funding: fundingFactor,
      recency: recencyScore,
      feasibility: feasibility.score
    }
  };
}

module.exports = {
  calculateMatchScore,
  evaluateEligibility,
  calculateFeasibilityScore,
  calculateFundingScore
};
