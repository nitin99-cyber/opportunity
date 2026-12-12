import { api } from "../core/api.js";
import { esc, formatEnum } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { openOpportunityDrawer } from "../components/opp-drawer.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

const resFilters = { q: "", signal_status: "", savedOnly: false };

export async function renderDashResearchers(root) {
  root.innerHTML = renderDashboardShell("/dashboard/researchers", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);
  await refreshDashboardState().catch(() => {});

  try {
    const qp = new URLSearchParams();
    if (resFilters.q) qp.set("q", resFilters.q);
    if (resFilters.signal_status) qp.set("signal_status", resFilters.signal_status);
    let researchers = await api(`/api/researchers?${qp.toString()}`);
    if (resFilters.savedOnly) researchers = researchers.filter(r => r.saved === 1);

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Faculty &amp; Laboratories</span>
          <h1 class="heading-lg">Researchers &amp; Labs</h1>
          <p class="body-md">Research leads and faculty groups aligned with your interests. A researcher profile is a lead—never proof of an open vacancy.</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="res-discover-btn">${ICON.sparkles("sm")} Discover Faculty Leads</button>
          <button type="button" class="btn btn-secondary btn-sm" id="res-sync-btn">Sync Org Links</button>
          <button type="button" class="btn btn-primary btn-sm" id="res-add-btn">${ICON.plus("sm")} Add Researcher</button>
        </div>
      </section>

      <div class="card-recessed grid-4 animate-reveal animate-delay-1" style="gap:12px;">
        <div class="field" style="grid-column:span 2;">
          <label>Search Name, Lab, Institution, or Research Area</label>
          <input type="search" id="res-q" class="input" placeholder="e.g. Boneh, cryptography, IIT Kanpur…" value="${esc(resFilters.q)}">
        </div>
        <div class="field">
          <label>Signal Status</label>
          <select id="res-sig" class="select">
            <option value="">All Leads</option>
            <option value="CONFIRMED_OPEN" ${resFilters.signal_status === "CONFIRMED_OPEN" ? "selected" : ""}>Confirmed Open</option>
            <option value="POTENTIAL_OPENING" ${resFilters.signal_status === "POTENTIAL_OPENING" ? "selected" : ""}>Potential Opening</option>
            <option value="RESEARCH_LEAD" ${resFilters.signal_status === "RESEARCH_LEAD" ? "selected" : ""}>Research Lead</option>
          </select>
        </div>
        <div class="field" style="justify-content:flex-end;">
          <label>Saved Filter</label>
          <button type="button" class="btn ${resFilters.savedOnly ? "btn-primary" : "btn-secondary"} btn-sm" id="res-saved-toggle">
            ${ICON.bookmark(resFilters.savedOnly, "sm")} Saved Researchers
          </button>
        </div>
      </div>

      <div class="stack-md">
        ${researchers.length ? researchers.map(r => `
          <article class="card stack-md">
            <div class="row-between" style="align-items:flex-start;">
              <div class="stack-sm" style="flex:1;">
                <div class="row-wrap">
                  <span class="badge ${r.signal_status === "CONFIRMED_OPEN" ? "badge-verified" : "badge-neutral"}">${esc(formatEnum(r.signal_status))}</span>
                  <span class="badge badge-neutral">${esc(r.country || "Global")}</span>
                </div>
                <div>
                  <h3 class="heading-sm">${esc(r.name)}</h3>
                  <p class="body-sm"><strong>${esc(r.organization)}</strong> · ${esc(r.designation || "Faculty")} · ${esc(r.department || "Research")}</p>
                </div>
                ${r.research_areas ? `<p class="body-sm"><strong>Areas:</strong> ${esc(r.research_areas)}</p>` : ""}
                ${r.recruitment_evidence ? `<div class="evidence-quote">"${esc(r.recruitment_evidence)}"</div>` : ""}
              </div>

              <div class="row-wrap">
                <button type="button" class="btn btn-secondary btn-xs" data-save-res="${r.id}" data-next="${r.saved ? 0 : 1}">
                  ${ICON.bookmark(!!r.saved, "sm")} ${r.saved ? "Saved" : "Save"}
                </button>
                <button type="button" class="btn btn-secondary btn-xs" data-draft-res="${r.id}">Draft Outreach</button>
                <button type="button" class="btn btn-secondary btn-xs" data-link-res="${r.id}">Link Opp</button>
                ${r.profile_url ? `<a class="btn btn-secondary btn-xs" href="${esc(r.profile_url)}" target="_blank" rel="noopener">Profile ${ICON.external("sm")}</a>` : ""}
                ${r.lab_url ? `<a class="btn btn-secondary btn-xs" href="${esc(r.lab_url)}" target="_blank" rel="noopener">Lab ${ICON.external("sm")}</a>` : ""}
                ${r.email ? `<a class="btn btn-primary btn-xs" href="mailto:${esc(r.email)}">Email</a>` : ""}
              </div>
            </div>

            ${(r.linked_opportunities || []).length ? `
              <div style="border-top:1px solid var(--border-subtle); padding-top:10px;">
                <span class="label-sm-caps">Related Institutional Opportunities</span>
                <div class="row-wrap" style="margin-top:6px;">
                  ${r.linked_opportunities.map(lo => `
                    <button type="button" class="btn btn-ghost btn-xs" data-open-opp="${lo.id}">
                      ${esc(lo.title)} (${esc(formatEnum(lo.relationship_type))})
                    </button>
                  `).join("")}
                </div>
              </div>
            ` : ""}
          </article>
        `).join("") : renderEmptyState({
          title: "No researchers match your filters",
          description: "Clear your search query or add a professor/laboratory lead manually.",
          actionLabel: "Reset Filters",
          actionId: "res-empty-reset"
        })}
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/researchers", html);
    bindDashboardShellEvents(root);

    const emptyReset = root.querySelector("#res-empty-reset");
    if (emptyReset) emptyReset.onclick = () => {
      Object.assign(resFilters, { q: "", signal_status: "", savedOnly: false });
      renderDashResearchers(root);
    };

    root.querySelector("#res-q").onkeydown = e => {
      if (e.key === "Enter") {
        resFilters.q = e.target.value.trim();
        renderDashResearchers(root);
      }
    };
    root.querySelector("#res-sig").onchange = e => {
      resFilters.signal_status = e.target.value;
      renderDashResearchers(root);
    };
    root.querySelector("#res-saved-toggle").onclick = () => {
      resFilters.savedOnly = !resFilters.savedOnly;
      renderDashResearchers(root);
    };

    root.querySelectorAll("[data-save-res]").forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/researchers/${btn.dataset.saveRes}`, { method: "PATCH", body: JSON.stringify({ saved: Number(btn.dataset.next) }) });
        showToast(Number(btn.dataset.next) ? "Researcher saved" : "Removed from saved researchers");
        renderDashResearchers(root);
      };
    });

    root.querySelectorAll("[data-open-opp]").forEach(btn => {
      btn.onclick = () => openOpportunityDrawer(btn.dataset.openOpp, { onChange: () => renderDashResearchers(root) });
    });

    root.querySelector("#res-discover-btn").onclick = async () => {
      showToast("Discovering faculty & lab leads from approved directories…");
      try {
        const res = await api("/api/researchers/discover", { method: "POST", body: JSON.stringify({}) });
        showToast(`Scanned ${res.sourcesScanned || 0} directories · +${res.created || 0} leads · ${res.linksCreated || 0} links`);
        renderDashResearchers(root);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelector("#res-sync-btn").onclick = async () => {
      try {
        const res = await api("/api/researchers/sync-links", { method: "POST", body: JSON.stringify({}) });
        showToast(`Synced organization links (${res.linksCreated || 0} created)`);
        renderDashResearchers(root);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelectorAll("[data-draft-res]").forEach(btn => {
      btn.onclick = async () => {
        showToast("Generating grounded cold-outreach draft…");
        try {
          const res = await api(`/api/researchers/${btn.dataset.draftRes}/outreach-draft`, { method: "POST", body: JSON.stringify({}) });
          openModal({
            title: "Cold-Outreach Draft (Manual Send Only)",
            bodyHtml: `
              <div class="stack-sm">
                <p class="body-sm">Provider: <span class="badge-mono">${esc(res.provider_model || "deterministic")}</span> · Never sent automatically.</p>
                <textarea class="textarea" id="res-draft-ta" style="min-height:240px;">${esc(res.draft || "")}</textarea>
              </div>
            `,
            footerHtml: `
              <button type="button" class="btn btn-secondary btn-sm" id="rd-copy">Copy Draft</button>
              ${res.email ? `<a class="btn btn-primary btn-sm" href="mailto:${encodeURIComponent(res.email)}?body=${encodeURIComponent(res.draft || "")}">Open Email Client</a>` : `<button type="button" class="btn btn-primary btn-sm" id="rd-close">Close</button>`}
            `,
            onMount: m => {
              m.querySelector("#rd-copy").onclick = () => {
                navigator.clipboard?.writeText(m.querySelector("#res-draft-ta").value).then(() => showToast("Draft copied")).catch(() => showToast("Copy text manually"));
              };
              const cl = m.querySelector("#rd-close");
              if (cl) cl.onclick = closeModal;
            }
          });
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    });

    root.querySelectorAll("[data-link-res]").forEach(btn => {
      btn.onclick = async () => {
        try {
          const opps = await api("/api/opportunities?season=ALL");
          openModal({
            title: "Link Researcher to Opportunity",
            bodyHtml: `
              <form id="link-res-form" class="stack-md">
                <div class="field">
                  <label>Opportunity</label>
                  <select name="opportunity_id" class="select" required>
                    ${opps.slice(0, 60).map(o => `<option value="${o.id}">${esc(o.title)} — ${esc(o.organization)}</option>`).join("")}
                  </select>
                </div>
                <div class="field">
                  <label>Relationship Type</label>
                  <select name="relationship_type" class="select">
                    <option value="HOST_LAB">Host Lab</option>
                    <option value="FACULTY_MENTOR">Faculty Mentor</option>
                    <option value="PROGRAM_CHAIR">Program Chair</option>
                    <option value="SAME_ORG_RESEARCH">Same Organization Research</option>
                  </select>
                </div>
              </form>
            `,
            footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="lr-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="lr-save">Save Link</button>`,
            onMount: m => {
              m.querySelector("#lr-cancel").onclick = closeModal;
              m.querySelector("#lr-save").onclick = async () => {
                const payload = Object.fromEntries(new FormData(m.querySelector("#link-res-form")));
                await api(`/api/researchers/${btn.dataset.linkRes}/link-opportunity`, { method: "POST", body: JSON.stringify(payload) });
                showToast("Linked researcher to opportunity");
                closeModal();
                renderDashResearchers(root);
              };
            }
          });
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    });

    root.querySelector("#res-add-btn").onclick = () => {
      openModal({
        title: "Add Researcher / Lab Lead",
        bodyHtml: `
          <form id="add-res-modal-form" class="grid-2" style="gap:12px;">
            <div class="field"><label>Name *</label><input name="name" class="input" required placeholder="Prof. Jane Doe"></div>
            <div class="field"><label>Organization *</label><input name="organization" class="input" required placeholder="IIT Delhi"></div>
            <div class="field"><label>Department</label><input name="department" class="input"></div>
            <div class="field"><label>Signal Status</label>
              <select name="signal_status" class="select"><option value="RESEARCH_LEAD">Research Lead</option><option value="POTENTIAL_OPENING">Potential Opening</option><option value="CONFIRMED_OPEN">Confirmed Open</option></select>
            </div>
            <div class="field" style="grid-column:span 2;"><label>Research Areas</label><input name="research_areas" class="input" placeholder="Cryptography, Distributed Systems"></div>
            <div class="field"><label>Email</label><input name="email" type="email" class="input"></div>
            <div class="field"><label>Profile URL</label><input name="profile_url" type="url" class="input"></div>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="ar-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="ar-save">Save Lead</button>`,
        onMount: m => {
          m.querySelector("#ar-cancel").onclick = closeModal;
          m.querySelector("#ar-save").onclick = async () => {
            const form = m.querySelector("#add-res-modal-form");
            if (!form.reportValidity()) return;
            try {
              await api("/api/researchers", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              showToast("Researcher saved");
              closeModal();
              renderDashResearchers(root);
            } catch (err) {
              showToast(err.message, "error");
            }
          };
        }
      });
    };
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/researchers", renderErrorState(err.message, "res-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#res-retry");
    if (r) r.onclick = () => renderDashResearchers(root);
  }
}
