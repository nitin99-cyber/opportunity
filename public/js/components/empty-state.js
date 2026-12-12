import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";

export function renderEmptyState({ title, description, actionLabel = "", actionId = "", icon = ICON.compass("lg") }) {
  return `
    <div class="empty-state animate-reveal">
      <div style="width:44px; height:44px; border-radius:var(--radius-full); background:var(--surface-low); display:flex; align-items:center; justify-content:center; color:var(--primary);">
        ${icon}
      </div>
      <h3 class="heading-sm">${esc(title)}</h3>
      <p class="body-md" style="max-width:440px;">${esc(description)}</p>
      ${actionLabel ? `<button type="button" class="btn btn-primary btn-sm" id="${esc(actionId)}">${esc(actionLabel)}</button>` : ""}
    </div>
  `;
}

export function renderLoadingSkeleton(cards = 3) {
  return `
    <div class="stack-md">
      ${Array.from({ length: cards }).map(() => `
        <div class="card stack-sm">
          <div class="row-between">
            <div class="skeleton-line" style="width:110px;"></div>
            <div class="skeleton-line" style="width:78px;"></div>
          </div>
          <div class="skeleton-line" style="width:65%; height:20px;"></div>
          <div class="skeleton-line" style="width:40%;"></div>
          <div class="skeleton-line" style="width:92%;"></div>
        </div>
      `).join("")}
    </div>
  `;
}

export function renderErrorState(message, retryId = "") {
  return `
    <div class="card" style="border-color:var(--error); background:var(--error-bg);">
      <div class="row-between">
        <div>
          <strong style="color:var(--on-error-text);">Unable to load data</strong>
          <p class="body-sm" style="color:var(--on-error-text); margin-top:4px;">${esc(message)}</p>
        </div>
        ${retryId ? `<button type="button" class="btn btn-secondary btn-sm" id="${esc(retryId)}">Retry</button>` : ""}
      </div>
    </div>
  `;
}
