/**
 * Phase 2 — Skill Normalization, Alias Taxonomy & Concept Matching
 * Prevents short-token substring noise ("c" inside "computing", "go" inside "good"),
 * normalizes synonyms ("ML" <-> "Machine Learning", "infosec" <-> "Cybersecurity"),
 * and provides related-concept signals while keeping hard eligibility authoritative.
 */

const SKILL_ALIASES = {
  "ml": "machine learning",
  "machine learning": "machine learning",
  "dl": "deep learning",
  "deep learning": "deep learning",
  "ai": "artificial intelligence",
  "artificial intelligence": "artificial intelligence",
  "nlp": "natural language processing",
  "natural language processing": "natural language processing",
  "cv": "computer vision",
  "computer vision": "computer vision",
  "infosec": "cybersecurity",
  "cyber security": "cybersecurity",
  "cybersecurity": "cybersecurity",
  "cybersec": "cybersecurity",
  "netsec": "network security",
  "network security": "network security",
  "ids": "intrusion detection",
  "intrusion detection systems": "intrusion detection",
  "intrusion detection": "intrusion detection",
  "forensics": "digital forensics",
  "digital forensics": "digital forensics",
  "crypto": "cryptography",
  "cryptography": "cryptography",
  "applied cryptography": "cryptography",
  "js": "javascript",
  "javascript": "javascript",
  "ts": "typescript",
  "typescript": "typescript",
  "py": "python",
  "python": "python",
  "c++": "c++",
  "cpp": "c++",
  "golang": "go",
  "go": "go",
  "k8s": "kubernetes",
  "kubernetes": "kubernetes",
  "postgres": "postgresql",
  "postgresql": "postgresql",
  "dbms": "databases",
  "database": "databases",
  "databases": "databases",
  "os": "operating systems",
  "operating systems": "operating systems",
  "cn": "computer networks",
  "computer networks": "computer networks",
  "networking": "computer networks",
  "dsa": "algorithms",
  "data structures": "algorithms",
  "algorithms": "algorithms",
  "backend": "backend engineering",
  "backend engineering": "backend engineering",
  "distributed computing": "distributed systems",
  "distributed systems": "distributed systems"
};

const CONCEPT_CLUSTERS = {
  "cybersecurity": ["network security", "cryptography", "digital forensics", "intrusion detection", "information security", "penetration testing", "reverse engineering"],
  "network security": ["cybersecurity", "computer networks", "cryptography", "intrusion detection"],
  "cryptography": ["cybersecurity", "network security", "information security", "algorithms"],
  "digital forensics": ["cybersecurity", "operating systems", "computer networks"],
  "intrusion detection": ["cybersecurity", "network security", "machine learning"],
  "machine learning": ["artificial intelligence", "deep learning", "computer vision", "natural language processing", "data science", "pytorch", "tensorflow"],
  "deep learning": ["machine learning", "artificial intelligence", "pytorch", "tensorflow", "computer vision"],
  "artificial intelligence": ["machine learning", "deep learning", "natural language processing", "computer vision"],
  "distributed systems": ["backend engineering", "databases", "cloud computing", "docker", "kubernetes", "operating systems"],
  "databases": ["sql", "postgresql", "mysql", "sqlite", "distributed systems", "backend engineering"],
  "backend engineering": ["node.js", "express", "databases", "rest api", "docker", "distributed systems"]
};

const SHORT_OR_AMBIGUOUS_TOKENS = new Set(["c", "r", "go", "ai", "ml", "dl", "js", "ts", "os", "cn", "it", "cs"]);

function canonicalizeSkill(term = "") {
  const cleaned = String(term || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return SKILL_ALIASES[cleaned] || cleaned;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks whether a canonical term or one of its known surface forms appears
 * at valid token boundaries (avoiding substring matches like "c" in "research").
 */
function termMatchesText(rawTerm = "", haystack = "") {
  if (!rawTerm || !haystack) return false;
  const canon = canonicalizeSkill(rawTerm);
  const forms = new Set([rawTerm.toLowerCase().trim(), canon]);
  for (const [alias, target] of Object.entries(SKILL_ALIASES)) {
    if (target === canon) {
      // Avoid ultra-noisy 2-letter acronyms matching prose unless uppercase or boundary-delimited
      if (!SHORT_OR_AMBIGUOUS_TOKENS.has(alias) || alias === rawTerm.toLowerCase().trim()) {
        forms.add(alias);
      } else if (alias.length === 2) {
        forms.add(alias);
      }
    }
  }

  for (const form of forms) {
    if (!form) continue;
    // Strict boundary around alphanumeric/+# tokens
    const escaped = escapeRegExp(form);
    const re = new RegExp(`(?:^|[^a-z0-9+#])${escaped}(?:$|[^a-z0-9+#])`, "i");
    if (re.test(haystack)) {
      return true;
    }
  }
  return false;
}

function splitAndCanonicalizeList(str = "") {
  const seen = new Map();
  for (const raw of String(str || "").split(/[,;\n|/]+/)) {
    const t = raw.trim();
    if (!t) continue;
    const canon = canonicalizeSkill(t);
    if (!seen.has(canon)) {
      seen.set(canon, t);
    }
  }
  return seen; // Map<canonical, originalLabel>
}

function compareSkillsAndInterests(profile = {}, opp = {}) {
  // Include project tech stacks & coursework in candidate capability pool
  const projectStacks = Array.isArray(profile.projects)
    ? profile.projects.map(p => p.tech_stack || "").filter(Boolean).join(", ")
    : "";

  const candidateSkillMap = splitAndCanonicalizeList(
    `${profile.skills || ""}, ${profile.languages || ""}, ${projectStacks}`
  );
  const candidateInterestMap = splitAndCanonicalizeList(
    `${profile.technical_interests || ""}, ${profile.research_interests || ""}, ${profile.coursework || ""}`
  );

  const oppRequiredText = `${opp.skills_required || ""} ${opp.description || ""} ${opp.title || ""}`;
  const oppFullText = `${opp.title || ""} ${opp.description || ""} ${opp.department || ""} ${opp.laboratory || ""} ${opp.category || ""} ${opp.skills_required || ""}`;
  const oppRequiredTokens = splitAndCanonicalizeList(opp.skills_required || "");

  const matchedSkills = [];
  const relatedSkills = [];
  const missingSkills = [];

  // Match candidate skills -> opportunity text
  for (const [canon, label] of candidateSkillMap.entries()) {
    if (termMatchesText(label, oppRequiredText) || termMatchesText(canon, oppRequiredText)) {
      matchedSkills.push(label);
    } else {
      const neighbors = CONCEPT_CLUSTERS[canon] || [];
      if (neighbors.some(n => termMatchesText(n, oppFullText))) {
        relatedSkills.push(label);
      }
    }
  }

  // Identify explicit required skills the candidate does NOT list
  for (const [reqCanon, reqLabel] of oppRequiredTokens.entries()) {
    if (reqLabel.length < 2) continue;
    const hasExact = candidateSkillMap.has(reqCanon) || candidateInterestMap.has(reqCanon);
    const neighbors = CONCEPT_CLUSTERS[reqCanon] || [];
    const hasRelated = neighbors.some(n => candidateSkillMap.has(canonicalizeSkill(n)) || candidateInterestMap.has(canonicalizeSkill(n)));
    if (!hasExact && !hasRelated) {
      missingSkills.push(reqLabel);
    }
  }

  const matchedInterests = [];
  const relatedInterests = [];
  for (const [canon, label] of candidateInterestMap.entries()) {
    if (termMatchesText(label, oppFullText) || termMatchesText(canon, oppFullText)) {
      matchedInterests.push(label);
    } else {
      const neighbors = CONCEPT_CLUSTERS[canon] || [];
      if (neighbors.some(n => termMatchesText(n, oppFullText))) {
        relatedInterests.push(label);
      }
    }
  }

  // Semantic supporting similarity (0.0 to 1.0), down-weighting ambiguous short tokens
  const candidateAllCount = Math.max(1, candidateSkillMap.size + candidateInterestMap.size);
  const directHits = matchedSkills.length + matchedInterests.length;
  const relatedHits = relatedSkills.length + relatedInterests.length;
  const semanticSignal = Math.min(1, Number(((directHits + relatedHits * 0.45) / Math.min(candidateAllCount, 6)).toFixed(3)));

  return {
    matched_skills: matchedSkills,
    related_skills: relatedSkills,
    missing_skills: missingSkills.slice(0, 8),
    matched_interests: matchedInterests,
    related_interests: relatedInterests,
    semantic_signal: semanticSignal
  };
}

module.exports = {
  canonicalizeSkill,
  termMatchesText,
  splitAndCanonicalizeList,
  compareSkillsAndInterests,
  SKILL_ALIASES,
  CONCEPT_CLUSTERS
};
