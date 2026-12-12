import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { matchBadge, verificationBadge, eligibilityBadge, fundingBadge, appStatusBadge } from "./badges.js";

export function renderPublicOppCard(o) {
  const locationText = [o.location || o.country || o.region || "Worldwide", formatEnum(o.work_mode || "ON_SITE")].filter(Boolean).join(" · ");
  const deadlineText = o.is_predicted_date ? `Projected · ${formatShortDate(o.deadline)}` : formatShortDate(o.deadline);

  return `
    <article class="card card-interactive stack-md" style="height:100%; justify-content:space-between;">
      <div class="stack-sm">
        <div class="row-between">
          <span class="badge badge-neutral">${esc(formatEnum(o.category || "RESEARCH_INTERNSHIP"))}</span>
          ${verificationBadge(o.verification_status)}
        </div>

        <div>
          <h3 class="heading-sm">${esc(o.title)}</h3>
          <p class="body-sm" style="margin-top:4px;"><strong>${esc(o.organization)}</strong> · ${esc(locationText)}</p>
        </div>

        <div class="row-wrap">
          ${fundingBadge(o.funding_classification)}
          ${o.stipend_amount ? `<span class="badge badge-neutral badge-mono">${esc(o.stipend_amount)}</span>` : ""}
          ${appStatusBadge(o.application_status)}
        </div>

        ${o.description ? `<p class="body-sm">${esc(o.description.slice(0, 145))}${o.description.length > 145 ? "…" : ""}</p>` : ""}
      </div>

      <div class="row-between" style="padding-top:12px; border-top:1px solid var(--border-subtle);">
        <span class="badge-mono body-sm">${esc(deadlineText)}</span>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-xs" data-action="inspect-public" data-id="${o.id}">Details</button>
          <button type="button" class="btn btn-primary btn-xs" data-action="match-in-dash" data-id="${o.id}">Match in Dashboard</button>
        </div>
      </div>
    </article>
  `;
}

export function renderDashboardOppCard(o, { showIgnore = true } = {}) {
  const locationText = [o.location || o.country || o.region || "Worldwide", formatEnum(o.work_mode || "ON_SITE")].filter(Boolean).join(" · ");
  const deadlineText = o.is_predicted_date ? `Projected · ${formatShortDate(o.deadline)}` : formatShortDate(o.deadline);

  return `
    <article class="card card-interactive stack-md">
      <div class="row-between" style="align-items:flex-start;">
        <div class="stack-sm" style="flex:1; min-width:240px;">
          <div class="row-wrap">
            ${matchBadge(o.match_score)}
            ${eligibilityBadge(o.eligibility_status)}
            ${fundingBadge(o.funding_classification)}
            ${verificationBadge(o.verification_status)}
          </div>

          <div>
            <h3 class="heading-sm">${esc(o.title)}</h3>
            <p class="body-sm" style="margin-top:2px;">
              <strong>${esc(o.organization)}</strong> · ${esc(o.country || o.region || "Global")} · ${esc(formatEnum(o.category || "RESEARCH_INTERNSHIP"))} · ${esc(locationText)}
            </p>
          </div>
        </div>

        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-xs" data-action="toggle-save" data-id="${o.id}" data-next="${o.saved ? 0 : 1}">
            ${ICON.bookmark(!!o.saved, "sm")}
            <span>${o.saved ? "Saved" : "Save"}</span>
          </button>
          <button type="button" class="btn btn-primary btn-xs" data-action="inspect-dash" data-id="${o.id}">
            <span>View details</span>
          </button>
        </div>
      </div>

      <div class="row-between" style="padding-top:12px; border-top:1px solid var(--border-subtle);">
        <div class="row-wrap">
          <span class="badge-mono body-sm">Deadline: <strong>${esc(deadlineText)}</strong></span>
          ${o.stipend_amount ? `<span class="badge badge-neutral badge-mono">${esc(o.stipend_amount)}</span>` : ""}
          ${o.application ? `<span class="badge badge-secondary">Pipeline: ${esc(formatEnum(o.application.status))}</span>` : ""}
        </div>

        <div class="row-wrap">
          ${showIgnore ? `<button type="button" class="btn btn-ghost btn-xs" data-action="toggle-ignore" data-id="${o.id}" data-next="${o.ignored ? 0 : 1}">${o.ignored ? "Restore" : "Ignore"}</button>` : ""}
          ${o.official_url ? `<a class="btn btn-ghost btn-xs" href="${esc(o.official_url)}" target="_blank" rel="noopener">Official Portal ${ICON.external("sm")}</a>` : ""}
        </div>
      </div>
    </article>
  `;
}
