/**
 * Phase 6 / P2 — Automated Researcher & Laboratory Discovery + Opportunity Linking
 * Extracts public faculty/scientist leads from official academic directory/lab pages
 * while strictly separating research leads from confirmed internship vacancies.
 */

const { stripHtml } = require("./ingestor");
const { splitAndCanonicalizeList, termMatchesText } = require("./skill-taxonomy");

function classifyRecruitmentSignal(snippet = "") {
  const s = String(snippet || "").toLowerCase();
  if (/\b(applications?\s+invited|now\s+hiring\s+intern|confirmed\s+opening|vacanc(?:y|ies)\s+for\s+(?:intern|project\s+assistant|research\s+assistant)|apply\s+for\s+summer\s+intern)\b/i.test(s)) {
    return "CONFIRMED_OPEN";
  }
  if (/\b(accept(?:s|ing)\s+(?:summer|winter|undergraduate|research)\s+interns?|interested\s+students?\s+(?:may|can)\s+(?:email|contact|apply)|looking\s+for\s+motivated\s+students?)\b/i.test(s)) {
    return "POTENTIAL_OPENING";
  }
  if (/\b(not\s+accepting\s+interns?|no\s+(?:summer|internship)\s+openings?|positions?\s+filled)\b/i.test(s)) {
    return "CLOSED";
  }
  return "RESEARCH_LEAD";
}

/**
 * Extracts structured faculty / PI records from a directory or lab HTML page.
 * Never fabricates names, emails, or vacancy claims.
 */
function extractResearchersFromHtml(html = "", { url = "", organization = "", department = "" } = {}) {
  const text = stripHtml(html);
  if (!text || text.length < 30) return [];

  const results = [];
  const seenNames = new Set();

  // Extract faculty profile links and emails indexed by local context
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const nameRe = /\b((?:Prof\.?|Dr\.?)\s+[A-Z][a-zA-Z.'-]{1,24}(?:\s+[A-Z][a-zA-Z.'-]{1,24}){1,3})\b/;
  const emailRe = /\b([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\b/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(nameRe);
    if (!m) continue;

    const name = m[1].replace(/\s+/g, " ").trim();
    const normKey = name.toLowerCase();
    if (seenNames.has(normKey)) continue;
    seenNames.add(normKey);

    const windowText = lines.slice(Math.max(0, i), Math.min(lines.length, i + 4)).join(" ");
    const emailMatch = windowText.match(emailRe);

    // Extract research areas if stated nearby
    let researchAreas = "";
    const areaMatch = windowText.match(/(?:research\s+(?:interests?|areas?|focus)|areas?\s+of\s+interest|specialization)[:\s]+([^.;\n]{5,180})/i);
    if (areaMatch) {
      researchAreas = areaMatch[1].trim();
    }

    let designation = "";
    const desigMatch = windowText.match(/\b((?:Assistant|Associate)?\s*Professor|Principal\s+Investigator|Senior\s+Scientist|Scientist\s+[A-G]|Lab\s+Director|Faculty\s+Fellow)\b/i);
    if (desigMatch) designation = desigMatch[1].trim();

    const signal = classifyRecruitmentSignal(windowText);
    const recruitmentEvidence = (signal === "CONFIRMED_OPEN" || signal === "POTENTIAL_OPENING" || signal === "CLOSED")
      ? windowText.slice(0, 280)
      : "";

    results.push({
      name,
      organization: organization || "Academic Research Institution",
      department: department || "",
      designation,
      research_areas: researchAreas,
      profile_url: url || null,
      lab_url: url || null,
      email: emailMatch ? emailMatch[1] : "",
      signal_status: signal,
      recruitment_evidence: recruitmentEvidence,
      notes: `Extracted from ${url || "directory"} (${signal === "RESEARCH_LEAD" ? "research lead only, not a confirmed vacancy" : signal})`
    });

    if (results.length >= 25) break;
  }

  return results;
}

/**
 * Upserts extracted researcher leads and links them to organizations.
 */
function upsertDiscoveredResearchers(db, leads = []) {
  let created = 0;
  let updated = 0;
  const selectOrg = db.prepare("SELECT id, country, region, is_international FROM organizations WHERE LOWER(name) = LOWER(?)");
  const selectExisting = db.prepare("SELECT id, email, research_areas, recruitment_evidence, signal_status FROM researchers WHERE LOWER(name) = LOWER(?) AND LOWER(organization) = LOWER(?)");

  const insertStmt = db.prepare(`
    INSERT INTO researchers (
      name, organization, organization_id, department, designation, research_areas,
      profile_url, lab_url, email, country, region, is_international,
      signal_status, recruitment_evidence, notes
    ) VALUES (
      @name, @organization, @organization_id, @department, @designation, @research_areas,
      @profile_url, @lab_url, @email, @country, @region, @is_international,
      @signal_status, @recruitment_evidence, @notes
    )
  `);

  const updateStmt = db.prepare(`
    UPDATE researchers SET
      organization_id = COALESCE(organization_id, @organization_id),
      designation = CASE WHEN @designation != '' THEN @designation ELSE designation END,
      research_areas = CASE WHEN LENGTH(@research_areas) > LENGTH(COALESCE(research_areas, '')) THEN @research_areas ELSE research_areas END,
      email = CASE WHEN @email != '' THEN @email ELSE email END,
      signal_status = CASE WHEN @signal_status IN ('CONFIRMED_OPEN', 'POTENTIAL_OPENING', 'CLOSED') THEN @signal_status ELSE signal_status END,
      recruitment_evidence = CASE WHEN @recruitment_evidence != '' THEN @recruitment_evidence ELSE recruitment_evidence END,
      last_verified_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `);

  for (const r of leads) {
    if (!r.name || !r.organization) continue;
    const orgRow = selectOrg.get(r.organization);
    const existing = selectExisting.get(r.name, r.organization);
    if (existing) {
      updateStmt.run({
        id: existing.id,
        organization_id: orgRow ? orgRow.id : null,
        designation: r.designation || "",
        research_areas: r.research_areas || "",
        email: r.email || "",
        signal_status: r.signal_status || "RESEARCH_LEAD",
        recruitment_evidence: r.recruitment_evidence || ""
      });
      updated++;
    } else {
      insertStmt.run({
        name: r.name,
        organization: r.organization,
        organization_id: orgRow ? orgRow.id : null,
        department: r.department || "",
        designation: r.designation || "",
        research_areas: r.research_areas || "",
        profile_url: r.profile_url || null,
        lab_url: r.lab_url || null,
        email: r.email || "",
        country: orgRow ? orgRow.country : "India",
        region: orgRow ? orgRow.region : "India",
        is_international: orgRow ? orgRow.is_international : 0,
        signal_status: r.signal_status || "RESEARCH_LEAD",
        recruitment_evidence: r.recruitment_evidence || "",
        notes: r.notes || ""
      });
      created++;
    }
  }

  return { created, updated };
}

/**
 * Automatically populates `researcher_opportunities` by matching researchers
 * to opportunities at the same organization (or explicit name/email mention).
 */
function syncResearcherOpportunityLinks(db) {
  const researchers = db.prepare("SELECT * FROM researchers").all();
  const opportunities = db.prepare("SELECT id, title, organization, department, description, skills_required, contact_info FROM opportunities").all();
  const orgs = db.prepare("SELECT id, name FROM organizations").all();
  const orgByName = new Map(orgs.map(o => [o.name.toLowerCase(), o.id]));

  const linkStmt = db.prepare(`
    INSERT INTO researcher_opportunities (researcher_id, opportunity_id, relationship_type, evidence_snippet)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(researcher_id, opportunity_id) DO NOTHING
  `);
  const updateResOrg = db.prepare("UPDATE researchers SET organization_id = ? WHERE id = ? AND organization_id IS NULL");

  let linksCreated = 0;
  for (const res of researchers) {
    const orgId = orgByName.get((res.organization || "").toLowerCase());
    if (orgId && !res.organization_id) {
      updateResOrg.run(orgId, res.id);
    }

    const resAreas = splitAndCanonicalizeList(res.research_areas || "");
    for (const opp of opportunities) {
      const sameOrg = (res.organization || "").toLowerCase() === (opp.organization || "").toLowerCase();
      const oppHay = `${opp.title} ${opp.department} ${opp.description} ${opp.skills_required} ${opp.contact_info}`;
      const mentionsName = res.name && oppHay.toLowerCase().includes(res.name.replace(/^(Prof\.?|Dr\.?)\s+/i, "").toLowerCase());
      const mentionsEmail = res.email && oppHay.toLowerCase().includes(res.email.toLowerCase());

      if (mentionsName || mentionsEmail) {
        const r = linkStmt.run(res.id, opp.id, "PI", `Mentioned directly in ${opp.title}`);
        if (r.changes > 0) linksCreated++;
        continue;
      }

      if (sameOrg) {
        const overlapping = [];
        for (const [canon, label] of resAreas.entries()) {
          if (termMatchesText(label, oppHay) || termMatchesText(canon, oppHay)) {
            overlapping.push(label);
          }
        }
        const relType = overlapping.length > 0 ? "HOST_LAB" : "MENTIONED_FACULTY";
        const snippet = overlapping.length > 0
          ? `Same organization (${res.organization}); overlapping focus: ${overlapping.slice(0, 3).join(", ")}`
          : `Faculty group at ${res.organization}`;
        const r = linkStmt.run(res.id, opp.id, relType, snippet);
        if (r.changes > 0) linksCreated++;
      }
    }
  }

  return { linksCreated };
}

module.exports = {
  classifyRecruitmentSignal,
  extractResearchersFromHtml,
  upsertDiscoveredResearchers,
  syncResearcherOpportunityLinks
};
