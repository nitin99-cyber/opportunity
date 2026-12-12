const crypto = require("crypto");
const { safeFetch } = require("./ssrf");
const { extractOpportunityFromContent, isGenuineInternshipNotice } = require("./extractor");
const { stripHtml, upsertOpportunity } = require("./ingestor");
const { extractResearchersFromHtml, upsertDiscoveredResearchers, syncResearcherOpportunityLinks } = require("./researcher-discovery");

function extractLinks(html, baseUrl) {
  const links = [];
  const re = /href=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    try {
      const resolved = new URL(m[1], baseUrl).toString();
      if (resolved.startsWith("http:") || resolved.startsWith("https:")) {
        links.push(resolved);
      }
    } catch {}
  }
  return [...new Set(links)];
}

function parseRss(xml, feedUrl) {
  const items = [];
  if (!xml) return items;

  // 1. RSS 2.0 <item> entries
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(xml)) !== null) {
    const itemContent = match[1];
    const titleMatch = itemContent.match(/<title\b[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const linkMatch = itemContent.match(/<link\b[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
    const descMatch = itemContent.match(/<description\b[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i);
    const dateMatch = itemContent.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);

    if (titleMatch && linkMatch) {
      items.push({
        title: stripHtml(titleMatch[1]),
        link: linkMatch[1].trim(),
        description: stripHtml(descMatch ? descMatch[1] : ""),
        pubDate: dateMatch ? dateMatch[1].trim() : null
      });
    }
  }

  // 2. Atom 1.0 <entry> entries
  const entryRe = /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi;
  while ((match = entryRe.exec(xml)) !== null) {
    const entryContent = match[1];
    const titleMatch = entryContent.match(/<title\b[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const hrefMatch = entryContent.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i)
      || entryContent.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch = entryContent.match(/<(?:summary|content)\b[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/(?:summary|content)>/i);
    const dateMatch = entryContent.match(/<(?:updated|published)\b[^>]*>([\s\S]*?)<\/(?:updated|published)>/i);

    if (titleMatch && hrefMatch) {
      let resolvedLink = hrefMatch[1].trim();
      try { if (feedUrl) resolvedLink = new URL(resolvedLink, feedUrl).toString(); } catch {}
      items.push({
        title: stripHtml(titleMatch[1]),
        link: resolvedLink,
        description: stripHtml(descMatch ? descMatch[1] : ""),
        pubDate: dateMatch ? dateMatch[1].trim() : null
      });
    }
  }

  return items;
}

/**
 * Phase 5: Classifies semantic differences between previous and current normalized page text,
 * distinguishing layout-only HTML changes from material deadline/status/funding/eligibility updates.
 */
function classifySnapshotChange(prevText = "", nextText = "") {
  const norm = s => String(s || "").replace(/\s+/g, " ").trim();
  const a = norm(prevText);
  const b = norm(nextText);

  if (!a) {
    return { change_type: "INITIAL_SNAPSHOT", diff_summary: "Initial normalized snapshot captured.", change_confidence: 1.0, needs_review: 0 };
  }
  if (a === b) {
    return { change_type: "LAYOUT_ONLY", diff_summary: "HTML markup changed; normalized text content is unchanged.", change_confidence: 0.95, needs_review: 0 };
  }

  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();
  const signals = [];

  const dateRe = /\b(?:\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+20\d{2})\b/gi;
  const datesA = [...new Set(a.match(dateRe) || [])].sort().join("|");
  const datesB = [...new Set(b.match(dateRe) || [])].sort().join("|");
  if (datesA !== datesB) signals.push("DEADLINE_CHANGE");

  const statusRe = /\b(?:applications?\s+(?:open|closed|reopened|invited|extended)|portal\s+(?:open|closed)|last\s+date\s+extended)\b/gi;
  const stA = [...new Set((aLower.match(statusRe) || []).map(x => x.trim()))].sort().join("|");
  const stB = [...new Set((bLower.match(statusRe) || []).map(x => x.trim()))].sort().join("|");
  if (stA !== stB) signals.push("STATUS_CHANGE");

  const fundRe = /\b(?:rs\.?|inr|\$|eur|€)\s*[0-9,]+(?:\s*\/?\s*(?:month|week))?|fully\s+funded|stipend|accommodation\b/gi;
  const fA = [...new Set((aLower.match(fundRe) || []).map(x => x.trim()))].sort().join("|");
  const fB = [...new Set((bLower.match(fundRe) || []).map(x => x.trim()))].sort().join("|");
  if (fA !== fB) signals.push("FUNDING_CHANGE");

  const eligRe = /\b(?:cgpa|b\.?tech|m\.?tech|2nd\s+year|3rd\s+year|final\s+year|nationality|citizen|eligibility)\b/gi;
  const eA = [...new Set((aLower.match(eligRe) || []).map(x => x.trim()))].sort().join("|");
  const eB = [...new Set((bLower.match(eligRe) || []).map(x => x.trim()))].sort().join("|");
  if (eA !== eB) signals.push("ELIGIBILITY_CHANGE");

  if (signals.length === 0) {
    return {
      change_type: "TEXT_UPDATE",
      diff_summary: `Minor text edit (${Math.abs(b.length - a.length)} chars delta); no deadline/funding/status keywords shifted.`,
      change_confidence: 0.65,
      needs_review: 0
    };
  }

  return {
    change_type: signals[0],
    diff_summary: `Detected material change(s): ${signals.join(", ")}.`,
    change_confidence: 0.88,
    needs_review: 1
  };
}

function computeNextCheckAt(frequency = "WEEKLY") {
  const now = Date.now();
  const freq = String(frequency || "WEEKLY").toUpperCase();
  if (freq === "MANUAL") return null;
  const hours = freq === "DAILY" ? 24 : (freq === "MONTHLY" ? 24 * 30 : 24 * 7);
  return new Date(now + hours * 3600 * 1000).toISOString();
}

class SourceFetcher {
  constructor(db) {
    this.db = db;
  }

  async checkSource(sourceId) {
    const source = this.db.prepare("SELECT * FROM sources WHERE id = ?").get(sourceId);
    if (!source) throw new Error("Source not found");

    const startTime = Date.now();
    let checkStatus = "FAILED";
    let httpStatus = 0;
    let contentLength = 0;
    let newLinksFound = 0;
    let oppsFound = 0;
    let researchersFound = 0;
    let diffInfo = null;
    let errorMessage = "";

    try {
      const response = await safeFetch(source.url, {
        timeoutMs: 12000,
        allowedDomains: source.allowed_domain ? [source.allowed_domain] : null,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
        }
      });

      httpStatus = response.status;
      const body = response.text;
      contentLength = body.length;

      const cleanNormalized = stripHtml(body);
      const hash = crypto.createHash("sha256").update(body).digest("hex");

      // Check snapshot & classify semantic diffs
      const lastSnapshot = this.db.prepare("SELECT content_hash, normalized_text, content_preview FROM source_snapshots WHERE source_id = ? ORDER BY id DESC LIMIT 1").get(source.id);
      if (!lastSnapshot || lastSnapshot.content_hash !== hash) {
        const diff = classifySnapshotChange(lastSnapshot ? (lastSnapshot.normalized_text || lastSnapshot.content_preview) : "", cleanNormalized);
        diffInfo = diff;
        this.db.prepare(`
          INSERT INTO source_snapshots (source_id, content_hash, content_preview, normalized_text, change_type, diff_summary, change_confidence, needs_review)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          source.id,
          hash,
          cleanNormalized.slice(0, 500),
          cleanNormalized.slice(0, 8000),
          diff.change_type,
          diff.diff_summary,
          diff.change_confidence,
          diff.needs_review
        );

        // Surface material website changes as dashboard reminders (without alert storms)
        if (diff.needs_review === 1) {
          const todayStr = new Date().toISOString().split("T")[0];
          this.db.prepare(`
            INSERT INTO reminders (title, reminder_type, due_date, reference_id, reference_type)
            SELECT ?, 'SOURCE_CHANGE', ?, ?, 'source'
            WHERE NOT EXISTS (
              SELECT 1 FROM reminders
              WHERE reference_id = ? AND reference_type = 'source' AND reminder_type = 'SOURCE_CHANGE' AND is_dismissed = 0
            )
          `).run(`${source.organization}: ${diff.change_type.replace(/_/g, " ")} detected on ${source.name}`, todayStr, source.id, source.id);
        }
      }

      // Check if it's an RSS/Atom feed or HTML page
      if (source.source_type === "RSS_FEED" || response.contentType.includes("xml")) {
        const items = parseRss(body, source.url);
        newLinksFound = items.length;
        for (const item of items) {
          this.db.prepare(`
            INSERT INTO discovered_urls (url, title, snippet, source_type, organization, institution_type, status)
            VALUES (?, ?, ?, 'RSS_FEED', ?, ?, 'NEW')
            ON CONFLICT(url) DO NOTHING
          `).run(item.link, item.title, item.description.slice(0, 300), source.organization, source.organization_type || "OTHER");
        }
      } else {
        // HTML page
        const links = extractLinks(body, source.url);
        newLinksFound = links.length;

        // Extract researcher leads if this is a faculty/lab source (or contains faculty directory lines)
        if (source.status === "APPROVED" && ["FACULTY_DIRECTORY", "LAB_PAGE", "DEPARTMENT_PAGE"].includes(source.source_type)) {
          const leads = extractResearchersFromHtml(body, {
            url: source.url,
            organization: source.organization
          });
          if (leads.length > 0) {
            const rRes = upsertDiscoveredResearchers(this.db, leads);
            researchersFound = rRes.created + rRes.updated;
            syncResearcherOpportunityLinks(this.db);
          }
        }

        // Extract and deduplicate internship links if approved
        if (source.status === "APPROVED") {
          const cleanText = stripHtml(body);
          const relCheck = isGenuineInternshipNotice(cleanText, source.name, source.url);

          if (relCheck.valid) {
            const extracted = await extractOpportunityFromContent({
              text: cleanText,
              url: source.url,
              organizationHint: source.organization,
              titleHint: source.name
            });

            if (extracted && extracted.title) {
              upsertOpportunity(this.db, extracted);
              oppsFound++;
            }
          }

          // Enqueue any high-signal internship sub-links found on this approved homepage/portal
          const internLinks = links.filter(l => /(intern|fellowship|summer|winter|surge|spark|srip|srfp)/i.test(l)).slice(0, 5);
          for (const l of internLinks) {
            this.db.prepare(`
              INSERT INTO discovered_urls (url, title, snippet, source_type, organization, institution_type, status)
              VALUES (?, ?, ?, 'PAGE_LINK', ?, ?, 'NEW')
              ON CONFLICT(url) DO NOTHING
            `).run(l, `${source.organization} — Discovered Portal Link`, `Discovered on ${source.url}`, source.organization, source.organization_type || "OTHER");
          }
        }
      }

      checkStatus = "SUCCESS";
      const now = new Date().toISOString();
      const nextCheck = computeNextCheckAt(source.frequency);
      this.db.prepare(`
        UPDATE sources
        SET last_checked_at = ?, last_success_at = ?, next_check_at = ?, consecutive_failures = 0
        WHERE id = ?
      `).run(now, now, nextCheck, source.id);

    } catch (err) {
      checkStatus = "FAILED";
      errorMessage = err.message;
      const now = new Date().toISOString();
      const nextCheck = computeNextCheckAt(source.frequency);
      this.db.prepare(`
        UPDATE sources
        SET last_checked_at = ?, next_check_at = ?, consecutive_failures = consecutive_failures + 1
        WHERE id = ?
      `).run(now, nextCheck, source.id);
    }

    this.db.prepare(`
      INSERT INTO source_checks (
        source_id, status, http_status, response_time_ms, content_length,
        new_links_found, opportunities_found, error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      source.id, checkStatus, httpStatus, Date.now() - startTime,
      contentLength, newLinksFound, oppsFound, errorMessage
    );

    return {
      sourceId: source.id,
      status: checkStatus,
      httpStatus,
      newLinksFound,
      opportunitiesFound: oppsFound,
      researchersFound,
      diff: diffInfo,
      error: errorMessage || null
    };
  }

  async checkAllApprovedSources({ dueOnly = false, concurrency = 5, limit = 30 } = {}) {
    const nowIso = new Date().toISOString();
    const rows = dueOnly
      ? this.db.prepare(`
          SELECT id FROM sources
          WHERE status = 'APPROVED' AND frequency != 'MANUAL'
            AND (next_check_at IS NULL OR next_check_at <= ?)
          ORDER BY last_checked_at ASC NULLS FIRST, id ASC
          LIMIT ?
        `).all(nowIso, limit)
      : this.db.prepare("SELECT id FROM sources WHERE status = 'APPROVED' ORDER BY last_checked_at ASC NULLS FIRST, id ASC LIMIT ?").all(limit);

    const results = [];
    for (let i = 0; i < rows.length; i += concurrency) {
      const batch = rows.slice(i, i + concurrency);
      const batchRes = await Promise.all(
        batch.map(row =>
          this.checkSource(row.id).catch(e => ({ sourceId: row.id, status: "ERROR", error: e.message }))
        )
      );
      results.push(...batchRes);
    }
    return results;
  }
}

module.exports = { SourceFetcher, stripHtml, extractLinks, parseRss, classifySnapshotChange, computeNextCheckAt };
