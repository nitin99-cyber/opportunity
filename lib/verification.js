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
    "cmi.ac.in", "stpi.in", "aicte.gov.in", "serb.gov.in", "anrfonline.in",
    "careers.google.com", "google.com", "amazon.jobs", "metacareers.com", "jobs.apple.com",
    "nvidia.com", "adobe.com", "atlassian.com", "uber.com", "stripe.com", "qualcomm.com",
    "salesforce.com", "flipkartcareers.com", "razorpay.com", "zerodha.com", "postman.com",
    "browserstack.com", "cred.club", "groww.in", "phonepe.com", "swiggy.com", "meesho.io",
    "sarvam.ai", "cloudsek.com", "hasura.io", "signoz.io", "workatastartup.com",
    "boards.greenhouse.io", "job-boards.greenhouse.io", "jobs.lever.co", "jobs.ashbyhq.com"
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
  let appStatus = opp.application_status || "UNKNOWN";
  let verStatus = opp.verification_status || "UNVERIFIED";
  const notes = [];
  const combinedText = `${opp.title || ""} ${opp.description || ""} ${opp.application_procedure || ""}`.toLowerCase();

  // 1. Detect explicit CANCELLED / PAUSED / UPCOMING / CLOSED signals
  const hasCancelledSignal = /\b(cancelled|canceled|programme withdrawn|call withdrawn|discontinued for)\b/i.test(combinedText);
  const hasPausedSignal = /\b(temporarily paused|applications? paused|on hold|postponed until further notice)\b/i.test(combinedText);
  const hasClosedSignal = /\b(applications?\s+(?:are\s+)?closed|portal\s+closed|last\s+date\s+has\s+passed|submissions?\s+closed)\b/i.test(combinedText);
  const hasUpcomingSignal = (opp.application_opens && opp.application_opens > today) ||
    /\b(applications?\s+(?:will\s+)?open\s+(?:in|on|from|soon)|portal\s+opening\s+soon|coming\s+soon|yet\s+to\s+open)\b/i.test(combinedText);

  if (hasCancelledSignal) {
    appStatus = "CANCELLED";
    notes.push("Announcement indicates programme is cancelled or withdrawn.");
  } else if (hasPausedSignal) {
    appStatus = "PAUSED";
    notes.push("Announcement indicates intake is paused or on hold.");
  } else if (opp.deadline) {
    if (opp.deadline < today) {
      appStatus = "CLOSED";
      verStatus = "STALE";
      notes.push(`Deadline passed on ${opp.deadline}; marked as CLOSED and STALE.`);
    } else if (hasClosedSignal) {
      appStatus = "CLOSED";
      verStatus = "CONFLICTED";
      notes.push(`Notice mentions applications closed while deadline (${opp.deadline}) is in the future; flagged CONFLICTED.`);
    } else if (opp.application_opens && opp.application_opens > today) {
      appStatus = "UPCOMING";
      notes.push(`Applications scheduled to open on ${opp.application_opens}.`);
    } else {
      appStatus = "OPEN";
      notes.push(`Active deadline valid until ${opp.deadline}.`);
    }
  } else if (hasClosedSignal) {
    appStatus = "CLOSED";
    verStatus = "STALE";
    notes.push("Announcement explicitly states applications are closed.");
  } else if (hasUpcomingSignal) {
    appStatus = "UPCOMING";
    notes.push("Upcoming cycle indicated; official opening pending.");
  } else if (opp.season) {
    const seasonYearM = String(opp.season).match(/\b(20[0-9]{2})\b/);
    const currentYear = new Date().getFullYear();
    if (seasonYearM) {
      const sy = parseInt(seasonYearM[1], 10);
      if (sy < currentYear || (sy === currentYear && /summer/i.test(opp.season) && today >= `${currentYear}-09-01`)) {
        appStatus = "CLOSED";
        verStatus = "STALE";
        notes.push(`Historical season (${opp.season}) has ended; marked as CLOSED and STALE.`);
      } else {
        appStatus = "OPEN";
      }
    } else if (/year-round|rolling/i.test(opp.season)) {
      appStatus = "OPEN";
    } else {
      appStatus = opp.application_status || "UNKNOWN";
    }
  } else {
    appStatus = opp.application_status && opp.application_status !== "OPEN" ? opp.application_status : "UNKNOWN";
    notes.push("Neither deadline nor season specified; application status set to UNKNOWN.");
  }

  // Detect conflicting signals passed explicitly or across date pairs
  if (opp.has_conflict || (opp.programme_start && opp.deadline && opp.programme_start < opp.deadline)) {
    verStatus = "CONFLICTED";
    notes.push("Conflicting date or status metadata detected; manual check advised.");
  }

  // Predicted vs Confirmed dates
  if (opp.is_predicted_date) {
    notes.push("Deadline is projected based on annual cycle; confirmed announcement pending.");
  }

  // Check official domain authority
  const isOfficial = isAuthoritativeDomain(opp.official_url) || isAuthoritativeDomain(opp.source_url);
  const isGenericOrg = !opp.organization || opp.organization === "Academic Research Institution";
  const hasCoreDetails = Boolean(opp.deadline || (opp.eligibility && opp.application_procedure));

  if (isOfficial) {
    if (verStatus !== "STALE" && verStatus !== "CONFLICTED") {
      if (!isGenericOrg && appStatus !== "CLOSED" && (evidenceCount >= 2 || hasCoreDetails)) {
        verStatus = "VERIFIED";
        notes.push("Authoritative institutional domain with verified core details and supporting evidence.");
      } else {
        verStatus = "PARTIALLY_VERIFIED";
        notes.push("Authoritative domain, but detailed deadline/eligibility/organization evidence is incomplete.");
      }
    }
  } else if (verStatus !== "STALE" && verStatus !== "CONFLICTED") {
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
