/**
 * Shared Opportunity Refinement, Deduplication & Persistence Pipeline
 * Used by both DiscoveryEngine and SourceFetcher to extract, classify,
 * deduplicate, and store opportunities with structured funding & evidence.
 */

const { safeFetch } = require("./ssrf");
const { extractOpportunityFromContent, isGenuineInternshipNotice } = require("./extractor");
const { verifyOpportunity, isAuthoritativeDomain } = require("./verification");
const { evaluateSourceWithHeuristics } = require("./source-verifier");
const { findInstitutionByUrlOrText } = require("./institutions-catalog");
const { canonicalizeUrl } = require("./url-utils");
const { calculateMatchScore } = require("./matcher");

function stripHtml(html) {
  if (!html) return "";
  let src = String(html);

  // Strip noise blocks: scripts, styles, comments, navbars, footers, headers, svgs
  const cleanBlocks = s => s
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, " ");

  let cleaned = cleanBlocks(src);
  // If stripping header left too little text, strip only script/style/comments/nav/footer
  if (cleaned.replace(/<[^>]+>/g, " ").trim().length < 80) {
    cleaned = src
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ");
  }

  return cleaned
    .replace(/<(?:br|hr)\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|h[1-6]|section|article|td|th)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&ndash;|&mdash;/gi, " - ")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;|&quot;/gi, '"')
    .replace(/&copy;/gi, "©")
    .replace(/-->/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

function extractRelevantSublinks(html, baseUrl) {
  if (!html) return [];
  let baseHost = "";
  try { baseHost = new URL(baseUrl).hostname.toLowerCase(); } catch { return []; }

  const links = [];
  const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    try {
      const resolved = new URL(m[1], baseUrl);
      if (!["http:", "https:"].includes(resolved.protocol)) continue;
      if (resolved.hostname.toLowerCase() !== baseHost && !resolved.hostname.toLowerCase().endsWith("." + baseHost)) continue;
      const anchorText = stripHtml(m[2]).toLowerCase();
      const pathLower = resolved.pathname.toLowerCase();
      if (
        /(intern|fellowship|summer|winter|surge|spark|srip|srfp|research[-_]train|apply)/i.test(pathLower) ||
        /(intern|fellowship|summer research|apply online|notification|brochure)/i.test(anchorText)
      ) {
        if (!/\.(jpg|jpeg|png|gif|css|js|svg|ico|zip)$/i.test(pathLower)) {
          links.push(resolved.toString());
        }
      }
    } catch {}
  }
  return [...new Set(links)].slice(0, 4);
}

/**
 * Inserts or updates an opportunity cleanly without creating duplicates.
 * Matches existing records by canonical_url OR matching (organization + normalized title).
 */
function upsertOpportunity(db, extracted) {
  const canon = canonicalizeUrl(extracted.official_url || extracted.source_url || extracted.application_url);
  const org = extracted.organization || "Research Institution";
  const inst = findInstitutionByUrlOrText(extracted.official_url || extracted.source_url, org);
  const instType = extracted.institution_type && extracted.institution_type !== "OTHER"
    ? extracted.institution_type
    : (inst ? inst.organization_type : "OTHER");

  const ver = verifyOpportunity(extracted, (extracted.evidence || []).length);

  // Deduplication check
  let existing = null;
  if (canon) {
    existing = db.prepare("SELECT * FROM opportunities WHERE canonical_url = ?").get(canon);
  }
  if (!existing && extracted.title && org) {
    existing = db.prepare(
      "SELECT * FROM opportunities WHERE LOWER(organization) = LOWER(?) AND LOWER(title) = LOWER(?)"
    ).get(org, extracted.title);
  }

  let oppId;
  let action;

  if (existing) {
    oppId = existing.id;
    action = "updated";

    // Only overwrite non-empty improved fields
    db.prepare(`
      UPDATE opportunities SET
        institution_type = CASE WHEN @institution_type != 'OTHER' THEN @institution_type ELSE institution_type END,
        canonical_url = CASE WHEN @canonical_url != '' THEN @canonical_url ELSE canonical_url END,
        department = CASE WHEN @department != '' THEN @department ELSE department END,
        category = COALESCE(NULLIF(@category, ''), category),
        region = COALESCE(NULLIF(@region, ''), region),
        country = COALESCE(NULLIF(@country, ''), country),
        location = COALESCE(NULLIF(@location, ''), location),
        work_mode = CASE WHEN @work_mode != 'UNKNOWN' THEN @work_mode ELSE work_mode END,
        season = CASE WHEN @season != '' THEN @season ELSE season END,
        is_international = @is_international,
        funding = CASE WHEN @funding != 'STIPEND_UNKNOWN' AND @funding != 'UNKNOWN' THEN @funding ELSE funding END,
        funding_classification = CASE WHEN @funding_classification != 'UNKNOWN' THEN @funding_classification ELSE funding_classification END,
        funding_score = CASE WHEN @funding_score > funding_score THEN @funding_score ELSE funding_score END,
        stipend_amount = CASE WHEN @stipend_amount != '' THEN @stipend_amount ELSE stipend_amount END,
        duration = CASE WHEN @duration != '' THEN @duration ELSE duration END,
        deadline = COALESCE(@deadline, CASE WHEN deadline GLOB '20[2-3][0-9]-[01][0-9]-[0-3][0-9]' THEN deadline ELSE NULL END),
        is_predicted_date = @is_predicted_date,
        description = CASE WHEN @description != '' THEN @description ELSE description END,
        eligibility = CASE WHEN LENGTH(@eligibility) > LENGTH(COALESCE(eligibility, '')) THEN @eligibility ELSE eligibility END,
        degree_requirements = CASE WHEN @degree_requirements != '' THEN @degree_requirements ELSE degree_requirements END,
        branch_requirements = CASE WHEN @branch_requirements != '' THEN @branch_requirements ELSE branch_requirements END,
        year_requirements = CASE WHEN @year_requirements != '' THEN @year_requirements ELSE year_requirements END,
        cgpa_requirements = CASE WHEN @cgpa_requirements != '' THEN @cgpa_requirements ELSE cgpa_requirements END,
        skills_required = CASE WHEN @skills_required != '' THEN @skills_required ELSE skills_required END,
        nationality_restrictions = CASE WHEN @nationality_restrictions != '' THEN @nationality_restrictions ELSE nationality_restrictions END,
        visa_support = CASE WHEN @visa_support != '' THEN @visa_support ELSE visa_support END,
        application_status = @application_status,
        verification_status = @verification_status,
        confidence_score = CASE WHEN @confidence_score > confidence_score THEN @confidence_score ELSE confidence_score END,
        last_verified_at = CURRENT_TIMESTAMP
      WHERE id = @id
    `).run({
      id: oppId,
      institution_type: instType,
      canonical_url: canon,
      department: extracted.department || "",
      category: extracted.category || "RESEARCH_INTERNSHIP",
      region: extracted.region || "India",
      country: extracted.country || "India",
      location: extracted.location || "India",
      work_mode: extracted.work_mode || "ON_SITE",
      season: extracted.season || "",
      is_international: extracted.is_international ? 1 : 0,
      funding: extracted.funding || "UNKNOWN",
      funding_classification: extracted.funding_classification || "UNKNOWN",
      funding_score: Number(extracted.funding_score) || 0,
      stipend_amount: extracted.stipend_amount || "",
      duration: extracted.duration || "",
      deadline: extracted.deadline || null,
      is_predicted_date: extracted.is_predicted_date ? 1 : 0,
      description: extracted.description || "",
      eligibility: extracted.eligibility || "",
      degree_requirements: extracted.degree_requirements || "",
      branch_requirements: extracted.branch_requirements || "",
      year_requirements: extracted.year_requirements || "",
      cgpa_requirements: extracted.cgpa_requirements || "",
      skills_required: extracted.skills_required || "",
      nationality_restrictions: extracted.nationality_restrictions || "",
      visa_support: extracted.visa_support || "",
      application_status: ver.application_status,
      verification_status: extracted.partialOnly ? "PARTIALLY_VERIFIED" : ver.verification_status,
      confidence_score: Number(extracted.confidence_score) || 0.8
    });
  } else {
    action = "created";
    const r = db.prepare(`
      INSERT INTO opportunities (
        title, organization, institution_type, canonical_url, department, laboratory, category,
        location, country, region, work_mode, season, is_international,
        funding, funding_classification, funding_score, stipend_amount, duration,
        deadline, is_predicted_date, official_url, application_url, application_procedure,
        description, eligibility, degree_requirements, branch_requirements, year_requirements,
        cgpa_requirements, skills_required, nationality_restrictions, language_requirements, visa_support,
        application_status, verification_status, confidence_score, source_url
      ) VALUES (
        @title, @organization, @institution_type, @canonical_url, @department, @laboratory, @category,
        @location, @country, @region, @work_mode, @season, @is_international,
        @funding, @funding_classification, @funding_score, @stipend_amount, @duration,
        @deadline, @is_predicted_date, @official_url, @application_url, @application_procedure,
        @description, @eligibility, @degree_requirements, @branch_requirements, @year_requirements,
        @cgpa_requirements, @skills_required, @nationality_restrictions, @language_requirements, @visa_support,
        @application_status, @verification_status, @confidence_score, @source_url
      )
    `).run({
      title: extracted.title,
      organization: org,
      institution_type: instType,
      canonical_url: canon,
      department: extracted.department || "",
      laboratory: extracted.laboratory || "",
      category: extracted.category || "RESEARCH_INTERNSHIP",
      location: extracted.location || "India",
      country: extracted.country || "India",
      region: extracted.region || "India",
      work_mode: extracted.work_mode || "ON_SITE",
      season: extracted.season || "",
      is_international: extracted.is_international ? 1 : 0,
      funding: extracted.funding || "UNKNOWN",
      funding_classification: extracted.funding_classification || "UNKNOWN",
      funding_score: Number(extracted.funding_score) || 0,
      stipend_amount: extracted.stipend_amount || "",
      duration: extracted.duration || "",
      deadline: extracted.deadline || null,
      is_predicted_date: extracted.is_predicted_date ? 1 : 0,
      official_url: extracted.official_url || extracted.source_url || null,
      application_url: extracted.application_url || extracted.official_url || extracted.source_url || null,
      application_procedure: extracted.application_procedure || "",
      description: extracted.description || "",
      eligibility: extracted.eligibility || "",
      degree_requirements: extracted.degree_requirements || "",
      branch_requirements: extracted.branch_requirements || "",
      year_requirements: extracted.year_requirements || "",
      cgpa_requirements: extracted.cgpa_requirements || "",
      skills_required: extracted.skills_required || "",
      nationality_restrictions: extracted.nationality_restrictions || "",
      language_requirements: extracted.language_requirements || "English",
      visa_support: extracted.visa_support || "",
      application_status: ver.application_status,
      verification_status: extracted.partialOnly ? "PARTIALLY_VERIFIED" : ver.verification_status,
      confidence_score: Number(extracted.confidence_score) || 0.85,
      source_url: extracted.source_url || extracted.official_url || null
    });
    oppId = r.lastInsertRowid;
  }

  // Persist funding components (replace if richer set extracted)
  if (extracted.funding_components && Array.isArray(extracted.funding_components) && extracted.funding_components.length > 0) {
    const existingFC = db.prepare("SELECT COUNT(*) AS n FROM opportunity_funding WHERE opportunity_id = ?").get(oppId).n;
    if (existingFC === 0 || extracted.funding_components.length >= existingFC) {
      db.prepare("DELETE FROM opportunity_funding WHERE opportunity_id = ?").run(oppId);
      const insertFC = db.prepare(`
        INSERT INTO opportunity_funding (opportunity_id, component, amount, currency, frequency, is_covered, is_unknown, evidence_snippet, source_url)
        VALUES (@opportunity_id, @component, @amount, @currency, @frequency, @is_covered, @is_unknown, @evidence_snippet, @source_url)
      `);
      for (const fc of extracted.funding_components) {
        insertFC.run({
          opportunity_id: oppId,
          component: fc.component,
          amount: fc.amount || "",
          currency: fc.currency || "",
          frequency: fc.frequency || "",
          is_covered: fc.is_covered !== undefined ? fc.is_covered : 1,
          is_unknown: fc.is_unknown !== undefined ? fc.is_unknown : 0,
          evidence_snippet: fc.evidence_snippet || "",
          source_url: fc.source_url || extracted.source_url || ""
        });
      }
    }
  }

  // Persist evidence snippets without creating duplicate identical snippets
  if (extracted.evidence && Array.isArray(extracted.evidence)) {
    const existingEv = new Set(
      db.prepare("SELECT snippet FROM opportunity_evidence WHERE opportunity_id = ?").all(oppId).map(e => e.snippet)
    );
    const insertEv = db.prepare(`
      INSERT INTO opportunity_evidence (opportunity_id, field_name, snippet, source_url)
      VALUES (?, ?, ?, ?)
    `);
    for (const ev of extracted.evidence) {
      if (ev.snippet && !existingEv.has(ev.snippet)) {
        insertEv.run(oppId, ev.field_name, ev.snippet, ev.source_url || extracted.source_url || "");
        existingEv.add(ev.snippet);
      }
    }
  }

  const row = db.prepare("SELECT * FROM opportunities WHERE id = ?").get(oppId);
  const profile = db.prepare("SELECT * FROM profile WHERE id = 1").get() || {};
  const match = calculateMatchScore(profile, {
    ...row,
    funding_components: db.prepare("SELECT * FROM opportunity_funding WHERE opportunity_id = ?").all(oppId)
  });

  return {
    action,
    opportunity_id: oppId,
    opportunity: row,
    match_score: match.score,
    eligibility_status: match.eligibility.status
  };
}

/**
 * Fetches, refines, verifies, extracts, and classifies a discovered candidate URL.
 */
async function refineAndIngestCandidate(db, candidate, options = {}) {
  const { url, title = "", snippet = "", organization = "" } = candidate;
  const authEval = evaluateSourceWithHeuristics({
    url,
    name: title,
    organization: organization || (findInstitutionByUrlOrText(url, title)?.name || ""),
    organization_type: findInstitutionByUrlOrText(url, title)?.organization_type || "OTHER"
  });

  // 1. Pre-check relevance if it's an untrusted aggregator and user requires verified portals
  let hostname = "";
  try { hostname = new URL(url).hostname.toLowerCase(); } catch {}
  const isLinkedinLead = hostname === "linkedin.com" || hostname.endsWith(".linkedin.com");
  const isOfficial = isAuthoritativeDomain(url) || authEval.authenticity_score >= 75;
  if (!isOfficial && !isLinkedinLead && authEval.authenticity_score < 25 && !options.allowAggregators) {
    return {
      status: "IGNORED",
      reason: `Low-trust aggregator domain (${authEval.reasoning})`,
      authenticity_score: authEval.authenticity_score
    };
  }

  // 2. Fetch page via SSRF-guarded fetch
  let text = "";
  let html = "";
  let fetchSucceeded = false;

  if (!options.skipFetch) {
    try {
      const resp = await safeFetch(url, { timeoutMs: options.timeoutMs || 7000 });
      if (resp.ok && resp.text) {
        html = resp.text;
        text = stripHtml(html);
        fetchSucceeded = text.length > 150;
      }
    } catch (err) {
      fetchSucceeded = false;
    }
  }

  // 3. Evaluate content or official snippet fallback
  const analysisText = fetchSucceeded ? text : `${title}. ${snippet}`;
  const relevanceCheck = isGenuineInternshipNotice(analysisText, title, url);

  if (!relevanceCheck.valid) {
    return {
      status: "IGNORED",
      reason: relevanceCheck.reason,
      authenticity_score: authEval.authenticity_score
    };
  }

  // Reject un-fetched non-official links (except search-indexed LinkedIn jobs/hiring posts with rich snippet)
  const allowLinkedinSnippet = isLinkedinLead && options.allowSearchIndexedLinkedin !== false && (title.length + snippet.length) >= 35;
  if (!fetchSucceeded && !isOfficial && !allowLinkedinSnippet) {
    return {
      status: "IGNORED",
      reason: "Could not reach non-official page to verify announcement",
      authenticity_score: authEval.authenticity_score
    };
  }

  // 4. Extract structured opportunity
  const extracted = await extractOpportunityFromContent({
    text: analysisText,
    url,
    organizationHint: organization,
    titleHint: title
  });

  if (!fetchSucceeded) {
    extracted.partialOnly = true;
    extracted.confidence_score = 0.65;
    extracted.evidence = [
      ...(extracted.evidence || []),
      {
        field_name: "discovery_snippet",
        snippet: `${title} — ${snippet}`.slice(0, 260),
        source_url: url
      }
    ];
  }

  // 5. Upsert into opportunities
  const saved = upsertOpportunity(db, extracted);

  // 6. Auto-register high-authenticity official internship URLs into sources if not already registered
  if (authEval.authenticity_score >= 85) {
    try {
      const parsed = new URL(url);
      db.prepare(`
        INSERT INTO sources (name, organization, source_type, url, frequency, status, trust_level, organization_type, allowed_domain, review_note)
        VALUES (?, ?, 'INTERNSHIP_PAGE', ?, 'WEEKLY', 'APPROVED', 'OFFICIAL_CONFIRMED', ?, ?, ?)
        ON CONFLICT(url) DO NOTHING
      `).run(
        extracted.title.slice(0, 120),
        extracted.organization,
        url,
        extracted.institution_type || "OTHER",
        parsed.hostname,
        `[Auto-Registered via Discovery ${authEval.authenticity_score}%]: ${authEval.reasoning}`
      );
    } catch {}
  }

  const sublinks = fetchSucceeded ? extractRelevantSublinks(html, url) : [];

  return {
    status: "EXTRACTED",
    action: saved.action,
    opportunity_id: saved.opportunity_id,
    opportunity: saved.opportunity,
    match_score: saved.match_score,
    eligibility_status: saved.eligibility_status,
    authenticity_score: authEval.authenticity_score,
    fetchSucceeded,
    sublinks
  };
}

module.exports = {
  stripHtml,
  extractRelevantSublinks,
  upsertOpportunity,
  refineAndIngestCandidate
};
