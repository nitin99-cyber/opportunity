import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate, normalizePercent } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state } from "../core/state.js";
import { verificationBadge, eligibilityBadge, fundingBadge, matchBadge, appStatusBadge } from "./badges.js";
import { showToast } from "./toast.js";
import { openModal, closeModal } from "./modal.js";

let activeDrawer = null;

export function closeOpportunityDrawer() {
  if (activeDrawer) {
    activeDrawer.remove();
    activeDrawer = null;
  }
}

export async function openOpportunityDrawer(oppId, { isPublic = false, onChange = null } = {}) {
  closeOpportunityDrawer();

  const backdrop = document.createElement("div");
  backdrop.className = "drawer-backdrop";
  backdrop.innerHTML = `
    <div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Opportunity details">
      <div class="drawer-head">
        <div>
          <span class="label-sm-caps">Opportunity Intelligence</span>
          <h2 class="heading-sm" id="drawer-opp-title">Loading…</h2>
        </div>
        <button type="button" class="icon-btn" id="drawer-close-btn" aria-label="Close details">${ICON.x("sm")}</button>
      </div>
      <div class="drawer-body" id="drawer-opp-body">
        <p class="body-md">${ICON.spinner("sm")} Loading official details…</p>
      </div>
      <div class="drawer-foot" id="drawer-opp-foot"></div>
    </div>
  `;

  backdrop.addEventListener("click", e => { if (e.target === backdrop) closeOpportunityDrawer(); });
  backdrop.querySelector("#drawer-close-btn").onclick = closeOpportunityDrawer;
  document.body.appendChild(backdrop);
  activeDrawer = backdrop;

  try {
    const o = await api(`/api/opportunities/${oppId}`);
    if (!isPublic) {
      api(`/api/opportunities/${oppId}`, {
        method: "PATCH",
        body: JSON.stringify({ last_viewed_at: new Date().toISOString() })
      }).catch(() => {});
    }

    const titleEl = backdrop.querySelector("#drawer-opp-title");
    const bodyEl = backdrop.querySelector("#drawer-opp-body");
    const footEl = backdrop.querySelector("#drawer-opp-foot");
    if (titleEl) titleEl.textContent = o.title;

    const comps = o.funding_components || [];
    const evidence = o.evidence || [];
    const fundScore = normalizePercent(o.funding_score);

    bodyEl.innerHTML = `
      <div class="stack-sm">
        <div class="row-wrap">
          ${!isPublic ? matchBadge(o.match_score) : ""}
          ${!isPublic ? eligibilityBadge(o.eligibility_status) : ""}
          ${fundingBadge(o.funding_classification)}
          ${verificationBadge(o.verification_status)}
          ${appStatusBadge(o.application_status)}
        </div>
        <p class="body-md">
          <strong>${esc(o.organization)}</strong> · ${esc(o.department || "Research Division")} · ${esc(o.location || o.country || "Worldwide")} (${esc(formatEnum(o.work_mode || "ON_SITE"))})
        </p>
      </div>

      ${o.description ? `<div class="card-recessed"><p class="body-md" style="color:var(--text);">${esc(o.description)}</p></div>` : ""}

      <div class="grid-3" style="gap:12px;">
        <div class="card-recessed">
          <span class="label-sm-caps">Season</span>
          <p class="badge-mono" style="margin-top:4px;">${esc(o.season || "Summer 2027")}</p>
        </div>
        <div class="card-recessed">
          <span class="label-sm-caps">Deadline</span>
          <p class="badge-mono" style="margin-top:4px;">${esc(formatShortDate(o.deadline))}${o.is_predicted_date ? " (Proj.)" : ""}</p>
        </div>
        <div class="card-recessed">
          <span class="label-sm-caps">Duration</span>
          <p class="badge-mono" style="margin-top:4px;">${esc(o.duration || "Unstated")}</p>
        </div>
      </div>

      <div class="stack-sm">
        <h3 class="heading-sm">Eligibility &amp; Logistics</h3>
        <div class="table-wrap">
          <table class="data-table">
            <tbody>
              <tr><th>Degree</th><td>${esc(o.degree_requirements || "Unstated on portal")}</td></tr>
              <tr><th>Branch / Field</th><td>${esc(o.branch_requirements || "Unstated on portal")}</td></tr>
              <tr><th>Academic Year</th><td>${esc(o.year_requirements || "Unstated on portal")}</td></tr>
              <tr><th>Minimum CGPA</th><td>${esc(o.cgpa_requirements || "Not specified")}</td></tr>
              <tr><th>Nationality</th><td>${esc(o.nationality_restrictions || "Open / Check official notice")}</td></tr>
              <tr><th>Visa &amp; Relocation</th><td>${esc(o.visa_support || (o.is_international ? "Check official invitation policy" : "Domestic"))}</td></tr>
              <tr><th>Instructions</th><td>${esc(o.application_procedure || "Submit directly via official institutional portal.")}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="stack-sm">
        <div class="row-between">
          <h3 class="heading-sm">Funding Breakdown</h3>
          <span class="badge badge-neutral badge-mono">Funding Score: ${fundScore}/100</span>
        </div>
        ${comps.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Component</th><th>Coverage</th><th>Terms</th><th>Evidence</th></tr></thead>
              <tbody>
                ${comps.map(c => `
                  <tr>
                    <td><strong>${esc(formatEnum(c.component))}</strong></td>
                    <td>${c.is_covered ? "Covered" : c.is_unknown ? "Unstated" : "Not covered"}</td>
                    <td class="badge-mono">${esc(c.amount ? `${c.amount} ${c.currency || ""} ${c.frequency ? `(${c.frequency})` : ""}` : c.is_covered ? "Provided" : "—")}</td>
                    <td>${esc(c.evidence_snippet || "Official portal")}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="card-recessed"><p class="body-sm">Stipend / Terms: ${esc(o.stipend_amount || "Not stated in current extraction")}</p></div>`}
      </div>

      ${!isPublic ? `
        <div class="stack-sm">
          <h3 class="heading-sm">Match Explanation (Separate Dimensions)</h3>
          <div class="card-recessed stack-sm">
            <div class="row-wrap">
              <span class="badge badge-neutral badge-mono">Relevance: ${o.relevance_score ?? o.match_score}%</span>
              <span class="badge badge-neutral badge-mono">Feasibility: ${o.feasibility_score ?? 0}%</span>
            </div>
            <p class="body-sm"><strong>Matched skills:</strong> ${(o.matched_skills || []).length ? esc(o.matched_skills.join(", ")) : "None directly matched"}</p>
            ${(o.missing_skills || []).length ? `<p class="body-sm" style="color:var(--tertiary);"><strong>Missing skills:</strong> ${esc(o.missing_skills.join(", "))}</p>` : ""}
            ${(o.unknown_requirements || []).length ? `<p class="body-sm"><strong>Unstated:</strong> ${esc(o.unknown_requirements.join(" · "))}</p>` : ""}
            <p class="body-sm">${esc(o.match_disclaimer || "Suitability indicator based on published criteria — not an admission probability.")}</p>
          </div>
        </div>
      ` : ""}

      ${(!isPublic && Array.isArray(o.linked_researchers) && o.linked_researchers.length) ? `
        <div class="stack-sm">
          <h3 class="heading-sm">Linked Faculty &amp; Lab Leads (${o.linked_researchers.length})</h3>
          <div class="stack-sm">
            ${o.linked_researchers.map(r => `
              <div class="card-recessed row-between">
                <div>
                  <strong>${esc(r.name)}</strong>
                  <div class="body-sm">${esc([r.designation, r.organization, r.department].filter(Boolean).join(" · "))}</div>
                </div>
                <div class="row-wrap">
                  <span class="badge badge-neutral">${esc(formatEnum(r.signal_status || "RESEARCH_LEAD"))}</span>
                  ${r.profile_url ? `<a class="btn btn-secondary btn-xs" href="${esc(r.profile_url)}" target="_blank" rel="noopener">Profile ${ICON.external("sm")}</a>` : ""}
                  ${r.email ? `<a class="btn btn-primary btn-xs" href="mailto:${esc(r.email)}">Email</a>` : ""}
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div class="stack-sm">
        <h3 class="heading-sm">Official Source Evidence (${evidence.length})</h3>
        ${evidence.length ? evidence.map(ev => `
          <div class="evidence-quote">
            <div class="label-sm-caps">${esc(ev.field_name)}</div>
            <p style="margin-top:4px;">"${esc(ev.snippet)}"</p>
          </div>
        `).join("") : `<p class="body-sm">No verbatim quotes extracted yet. Always verify directly on the official portal.</p>`}
      </div>
    `;

    if (isPublic) {
      footEl.innerHTML = `
        ${o.official_url ? `<a class="btn btn-secondary btn-sm" href="${esc(o.official_url)}" target="_blank" rel="noopener">Official Portal ${ICON.external("sm")}</a>` : "<span></span>"}
        <button type="button" class="btn btn-primary btn-sm" id="drawer-signin-match">Match with My Profile</button>
      `;
      footEl.querySelector("#drawer-signin-match").onclick = () => {
        closeOpportunityDrawer();
        navigate(state.signedIn ? "/dashboard/explore" : "/signin");
      };
    } else {
      footEl.innerHTML = `
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="drawer-save-btn">${o.saved ? "Saved" : "Save"}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="drawer-track-btn">${o.application ? `Stage: ${esc(formatEnum(o.application.status))}` : "Track Application"}</button>
          <button type="button" class="btn btn-primary btn-sm" id="drawer-studio-btn">Open in Studio</button>
        </div>
        ${o.official_url ? `<a class="btn btn-ghost btn-sm" href="${esc(o.official_url)}" target="_blank" rel="noopener">Portal ${ICON.external("sm")}</a>` : ""}
      `;

      footEl.querySelector("#drawer-save-btn").onclick = async () => {
        await api(`/api/opportunities/${o.id}`, { method: "PATCH", body: JSON.stringify({ saved: o.saved ? 0 : 1 }) });
        showToast(o.saved ? "Removed from saved" : "Saved to My Opportunities");
        closeOpportunityDrawer();
        if (onChange) onChange();
      };

      footEl.querySelector("#drawer-studio-btn").onclick = () => {
        state.selectedStudioOppId = o.id;
        closeOpportunityDrawer();
        navigate("/dashboard/application-studio");
      };

      footEl.querySelector("#drawer-track-btn").onclick = () => {
        openStageModal(o, () => {
          closeOpportunityDrawer();
          if (onChange) onChange();
        });
      };
    }
  } catch (err) {
    backdrop.querySelector("#drawer-opp-body").innerHTML = `<p class="body-md" style="color:var(--error);">${esc(err.message)}</p>`;
  }
}

export function openStageModal(opp, onSaved) {
  const app = opp.application;
  openModal({
    title: `Track Application — ${opp.organization}`,
    bodyHtml: `
      <form id="stage-modal-form" class="stack-md">
        <div class="field">
          <label>Stage</label>
          <select name="status" class="select" id="stage-select">
            ${["INTERESTED", "PREPARING", "APPLIED", "INTERVIEW", "ACCEPTED", "REJECTED"].map(st =>
              `<option value="${st}" ${app?.status === st ? "selected" : ""}>${esc(formatEnum(st))}</option>`
            ).join("")}
          </select>
        </div>
        <div class="field">
          <label>Follow-up Reminder Date</label>
          <input type="date" name="follow_up_date" class="input" value="${esc(app?.follow_up_date || "")}">
        </div>
        <div class="field">
          <label>Notes</label>
          <textarea name="notes" class="textarea" placeholder="Application notes, portal references…">${esc(app?.notes || "")}</textarea>
        </div>
        <label id="confirm-applied-box" class="hidden" style="display:flex; align-items:flex-start; gap:8px; font-size:13px; background:var(--warning-bg); color:var(--on-warning); padding:10px; border-radius:var(--radius);">
          <input type="checkbox" id="confirm-applied-cb">
          <span>I confirm that I personally submitted this application on the official portal. (Opportunity Radar never submits automatically.)</span>
        </label>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary btn-sm" id="stage-cancel">Cancel</button>
      <button type="button" class="btn btn-primary btn-sm" id="stage-submit">Save Stage</button>
    `,
    onMount: modal => {
      const sel = modal.querySelector("#stage-select");
      const box = modal.querySelector("#confirm-applied-box");
      const toggleBox = () => box.classList.toggle("hidden", sel.value !== "APPLIED");
      sel.onchange = toggleBox;
      toggleBox();

      modal.querySelector("#stage-cancel").onclick = closeModal;
      modal.querySelector("#stage-submit").onclick = async () => {
        const fd = new FormData(modal.querySelector("#stage-modal-form"));
        const payload = Object.fromEntries(fd);
        payload.opportunity_id = opp.id;
        if (payload.status === "APPLIED") {
          if (!modal.querySelector("#confirm-applied-cb").checked) {
            return showToast("Please confirm manual submission before marking APPLIED.", "error");
          }
          payload.user_confirmed_submission = true;
        }
        try {
          if (app) {
            await api(`/api/applications/${app.id}`, { method: "PATCH", body: JSON.stringify(payload) });
          } else {
            await api("/api/applications", { method: "POST", body: JSON.stringify(payload) });
          }
          showToast("Application stage updated");
          closeModal();
          if (onSaved) onSaved();
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    }
  });
}
