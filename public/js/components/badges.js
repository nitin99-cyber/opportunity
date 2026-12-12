import { esc, formatEnum, formatFundingLabel } from "../core/formatters.js";
import { ICON } from "../core/icons.js";

export function matchBadge(score) {
  const s = Math.round(Number(score) || 0);
  const cls = s >= 75 ? "badge-primary" : s >= 55 ? "badge-verified" : "badge-secondary";
  return `<span class="badge ${cls} badge-mono">${s}% match</span>`;
}

export function verificationBadge(status) {
  if (status === "VERIFIED") return `<span class="badge badge-verified">${ICON.shield("sm")} Verified</span>`;
  if (status === "PARTIALLY_VERIFIED") return `<span class="badge badge-secondary">Partially Verified</span>`;
  if (status === "STALE") return `<span class="badge badge-error">Stale</span>`;
  if (status === "CONFLICTED") return `<span class="badge badge-warning">Conflicted</span>`;
  return `<span class="badge badge-neutral">Unverified</span>`;
}

export function eligibilityBadge(status) {
  if (status === "ELIGIBLE") return `<span class="badge badge-verified">Eligible</span>`;
  if (status === "POSSIBLY_ELIGIBLE") return `<span class="badge badge-warning">Possibly Eligible</span>`;
  if (status === "INELIGIBLE") return `<span class="badge badge-error">Ineligible</span>`;
  return `<span class="badge badge-neutral">Eligibility Unstated</span>`;
}

export function fundingBadge(classification) {
  const label = formatFundingLabel(classification);
  if (classification === "FULLY_FUNDED" || classification === "SUBSTANTIALLY_FUNDED") {
    return `<span class="badge badge-verified">${esc(label)}</span>`;
  }
  if (classification === "UNFUNDED") {
    return `<span class="badge badge-warning">${esc(label)}</span>`;
  }
  return `<span class="badge badge-neutral">${esc(label)}</span>`;
}

export function appStatusBadge(status) {
  if (status === "CLOSED" || status === "CANCELLED") return `<span class="badge badge-error">${esc(formatEnum(status))}</span>`;
  if (status === "UPCOMING" || status === "PAUSED") return `<span class="badge badge-warning">${esc(formatEnum(status))}</span>`;
  return `<span class="badge badge-neutral">${esc(formatEnum(status || "OPEN"))}</span>`;
}

export function stageBadge(stage) {
  const map = {
    INTERESTED: "badge-neutral",
    PREPARING: "badge-warning",
    APPLIED: "badge-secondary",
    INTERVIEW: "badge-verified",
    ACCEPTED: "badge-primary",
    REJECTED: "badge-error"
  };
  return `<span class="badge ${map[stage] || "badge-neutral"}">${esc(formatEnum(stage))}</span>`;
}
