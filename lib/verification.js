/**
 * Verification Engine for Opportunity Radar
 * Evaluates source domain authority, deadline freshness, and evidence integrity.
 */

const { INSTITUTIONS_CATALOG } = require("./institutions-catalog");

const OFFICIAL_DOMAINS = [
  ...new Set([
    ...INSTITUTIONS_CATALOG.map(i => i.domain).filter(Boolean),
    "home.cern", "careers.cern", "cern.ch", "fossee.in", "c3ihub.org",
    "inria.fr", "tum.de", "weizmann.ac.il", "riken.jp", "caltech.edu",
    "nsf.gov", "nist.gov", "nih.gov", "isid.ac.in", "isibang.ac.in",
    "hri.res.in", "saha.ac.in", "rri.res.in", "iucaa.in", "ncbs.res.in",
    "cmi.ac.in", "stpi.in", "aicte.gov.in", "serb.gov.in", "anrfonline.in"
  ])
];

function isAuthoritativeDomain(urlStr) {
  if (!urlStr) return false;
  try {
    const hostname = new URL(urlStr).hostname.toLowerCase();
    // 1. Direct match with official domains list (all 23 IITs, 31 NITs, 26 IIITs, Govt & Global)
    if (OFFICIAL_DOMAINS.some(domain => hostname === domain || hostname.endsWith("." + domain))) {
      return true;
    }
    // 2. Recognized accredited academic or government TLDs worldwide
    if (hostname.endsWith(".edu") || hostname.endsWith(".ac.uk") || hostname.endsWith(".res.in") ||
        hostname.endsWith(".gov.in") || hostname.endsWith(".gov") || hostname.endsWith(".edu.sg") ||
        hostname.endsWith(".ac.in") || hostname.endsWith(".edu.in") || hostname.endsWith(".ernet.in") ||
        hostname.endsWith(".cern")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function verifyOpportunity(opp, evidenceCount = 0) {
  const today = new Date().toISOString().split("T")[0];
  let appStatus = opp.application_status || "OPEN";
  let verStatus = opp.verification_status || "UNVERIFIED";
  const notes = [];

  // Check deadline date or explicit past season (e.g. Summer 2025 / Summer 2024)
  if (opp.deadline) {
    if (opp.deadline < today) {
      appStatus = "CLOSED";
      verStatus = "STALE";
      notes.push(`Deadline passed on ${opp.deadline}; marked as CLOSED and STALE.`);
    } else {
      appStatus = "OPEN";
      notes.push(`Active deadline valid until ${opp.deadline}.`);
    }
  } else if (opp.season) {
    const seasonYearM = String(opp.season).match(/\b(20[0-9]{2})\b/);
    const currentYear = new Date().getFullYear();
    if (seasonYearM) {
      const sy = parseInt(seasonYearM[1], 10);
      if (sy < currentYear || (sy === currentYear && /summer/i.test(opp.season) && today >= `${currentYear}-09-01`)) {
        appStatus = "CLOSED";
        verStatus = "STALE";
        notes.push(`Historical season (${opp.season}) has ended; marked as CLOSED and STALE.`);
      }
    }
  }

  // Predicted vs Confirmed dates
  if (opp.is_predicted_date) {
    notes.push("Deadline is projected based on annual cycle; confirmed announcement pending.");
  }

  // Check official domain authority
  const isOfficial = isAuthoritativeDomain(opp.official_url) || isAuthoritativeDomain(opp.source_url);
  if (isOfficial) {
    if (appStatus !== "CLOSED") {
      if (evidenceCount >= 2 || (opp.description && opp.eligibility)) {
        verStatus = "VERIFIED";
        notes.push("Authoritative institutional domain with multiple supporting evidence fields.");
      } else {
        verStatus = "PARTIALLY_VERIFIED";
        notes.push("Authoritative institutional domain; detailed evidence extraction pending.");
      }
    }
  } else if (verStatus !== "STALE") {
    verStatus = "UNVERIFIED";
    notes.push("Source URL not yet confirmed against known institutional whitelist.");
  }

  return {
    application_status: appStatus,
    verification_status: verStatus,
    is_authoritative: isOfficial,
    notes
  };
}

module.exports = { isAuthoritativeDomain, verifyOpportunity, OFFICIAL_DOMAINS };
