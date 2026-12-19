import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderEmptyState, renderErrorState } from "../components/empty-state.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

let activeFilter = "THIS_WEEK"; // THIS_WEEK | QUEUED | SENT | ALL
const cardTabMap = new Map(); // id -> "email" | "linkedin"

function statusBadge(status) {
  if (["REPLIED", "MEETING"].includes(status)) return `<span class="badge badge-verified">${esc(formatEnum(status))}</span>`;
  if (status === "SENT") return `<span class="badge badge-secondary">Sent</span>`;
  if (status === "DRAFTED") return `<span class="badge badge-warning">Draft Ready</span>`;
  return `<span class="badge badge-neutral">${esc(formatEnum(status || "QUEUED"))}</span>`;
}

function buildMailtoHref(t) {
  const to = encodeURIComponent(t.contact_email || "");
  const subject = encodeURIComponent(t.email_subject || `Internship inquiry — ${t.company_name}`);
  const body = encodeURIComponent(t.email_draft || "");
  return `mailto:${to}?subject=${subject}&body=${body}`;
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text || "");
    showToast(`${label} copied to clipboard`);
  } catch {
    showToast("Copy failed — select and copy manually", "error");
  }
}

export async function renderDashOutreach(root) {
  root.innerHTML = renderDashboardShell("/dashboard/outreach", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const data = await api("/api/outreach");
    const targets = data.targets || [];

    const filtered = targets.filter(t => {
      if (activeFilter === "THIS_WEEK") return t.week_key === data.weekKey;
      if (activeFilter === "QUEUED") return ["QUEUED", "DRAFTED"].includes(t.status);
      if (activeFilter === "SENT") return ["SENT", "REPLIED", "MEETING"].includes(t.status);
      return true;
    });

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Weekly Startup Engine</span>
          <h1 class="heading-lg">Startup Outreach (${data.sentCount} / ${data.goal} This Week)</h1>
          <p class="body-md">Reach ${data.goal} startups every week with grounded cold emails &amp; LinkedIn messages tailored to your resume. Drafts never send automatically.</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-primary btn-sm" id="out-prepare-btn">${ICON.sparkles("sm")} Prepare Weekly ${data.goal} Startups</button>
          <button type="button" class="btn btn-secondary btn-sm" id="out-discover-live-btn">${ICON.refresh("sm")} Live Web Startup Scan</button>
          <button type="button" class="btn btn-secondary btn-sm" id="out-add-btn">${ICON.plus("sm")} Add Startup / Founder</button>
        </div>
      </section>

      <!-- Weekly Quota Tracker -->
      <section class="card stack-md animate-reveal animate-delay-1">
        <div class="row-between">
          <div>
            <span class="label-sm-caps">Week ${esc(data.weekKey)} Progress</span>
            <div style="margin-top:4px; font-size:15px;">
              <strong>${data.sentCount}</strong> sent · <strong>${data.repliedCount}</strong> replied ·
              <span style="color:var(--primary); font-weight:600;">${data.remaining > 0 ? `${data.remaining} remaining to hit ${data.goal}` : "Weekly goal achieved!"}</span>
            </div>
          </div>
          <span class="badge ${data.sentCount >= data.goal ? "badge-verified" : "badge-warning"} badge-mono">${data.percent}%</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${data.percent}%;"></div></div>
      </section>

      <!-- Filter Chips -->
      <div class="tabs-bar">
        <button type="button" class="tab-chip ${activeFilter === "THIS_WEEK" ? "active" : ""}" data-ofilt="THIS_WEEK">This Week (${targets.filter(t => t.week_key === data.weekKey).length})</button>
        <button type="button" class="tab-chip ${activeFilter === "QUEUED" ? "active" : ""}" data-ofilt="QUEUED">Ready / Queued (${targets.filter(t => ["QUEUED", "DRAFTED"].includes(t.status)).length})</button>
        <button type="button" class="tab-chip ${activeFilter === "SENT" ? "active" : ""}" data-ofilt="SENT">Sent &amp; Replied (${targets.filter(t => ["SENT", "REPLIED", "MEETING"].includes(t.status)).length})</button>
        <button type="button" class="tab-chip ${activeFilter === "ALL" ? "active" : ""}" data-ofilt="ALL">All Startups (${targets.length})</button>
      </div>

      <!-- Startup Outreach Cards -->
      <div class="stack-md">
        ${filtered.length ? filtered.map(t => {
          const tab = cardTabMap.get(t.id) || "email";
          const noteLen = (t.linkedin_note || "").length;
          return `
            <article class="card stack-md" data-out-card="${t.id}">
              <div class="row-between" style="align-items:flex-start;">
                <div class="stack-sm" style="flex:1; min-width:220px;">
                  <div class="row-wrap">
                    <span class="badge badge-verified badge-mono">${t.match_score || 0}% Fit</span>
                    ${statusBadge(t.status)}
                    <span class="badge badge-neutral">${esc(t.stage || "Startup")}</span>
                    ${t.week_key === data.weekKey ? `<span class="badge badge-secondary badge-mono">${esc(t.week_key)}</span>` : ""}
                    ${t.follow_up_at && t.status === "SENT" ? `<span class="badge badge-warning badge-mono">Follow-up ${esc(formatShortDate(t.follow_up_at))}</span>` : ""}
                  </div>
                  <div>
                    <h3 class="heading-sm">${esc(t.company_name)}</h3>
                    <p class="body-sm">${esc(t.sector || "Tech Startup")} · ${esc(t.location || "Remote")}</p>
                  </div>
                  ${t.why_fit ? `<p class="body-sm" style="color:var(--primary);">${esc(t.why_fit)}</p>` : ""}
                  ${t.tech_stack ? `<p class="body-sm"><strong>Stack:</strong> ${esc(t.tech_stack)}</p>` : ""}
                  <div class="row-wrap body-sm" style="gap:10px;">
                    <span><strong>Contact:</strong> ${esc(t.contact_name || t.contact_role || "Founder / Engineering Lead")}</span>
                    ${t.contact_email ? `<span class="badge-mono">${esc(t.contact_email)}</span>` : `<span style="color:var(--text-subtle);">No email saved yet — click Edit Contact</span>`}
                  </div>
                </div>

                <div class="row-wrap">
                  ${t.website ? `<a class="btn btn-secondary btn-xs" href="${esc(t.website)}" target="_blank" rel="noopener">Website ${ICON.external("sm")}</a>` : ""}
                  ${t.linkedin_url ? `<a class="btn btn-secondary btn-xs" href="${esc(t.linkedin_url)}" target="_blank" rel="noopener">LinkedIn People ${ICON.external("sm")}</a>` : ""}
                  <button type="button" class="btn btn-secondary btn-xs" data-edit-contact="${t.id}">Edit Contact</button>
                  <button type="button" class="btn btn-secondary btn-xs" data-regen-draft="${t.id}">${ICON.refresh("sm")} Refresh Draft</button>
                </div>
              </div>

              <!-- Channel Tabs: Email vs LinkedIn -->
              <div style="border-top:1px solid var(--border-subtle); padding-top:12px;" class="stack-sm">
                <div class="row-between">
                  <div class="tabs-bar">
                    <button type="button" class="tab-chip ${tab === "email" ? "active" : ""}" data-card-tab="${t.id}" data-tab="email">${ICON.mail("sm")} Email Outreach</button>
                    <button type="button" class="tab-chip ${tab === "linkedin" ? "active" : ""}" data-card-tab="${t.id}" data-tab="linkedin">${ICON.send("sm")} LinkedIn Connect &amp; DM</button>
                  </div>
                  <div class="row-wrap">
                    ${!["SENT", "REPLIED", "MEETING"].includes(t.status) ? `
                      <button type="button" class="btn btn-primary btn-xs" data-mark-status="${t.id}" data-next="SENT" data-ch="${tab === "linkedin" ? "LINKEDIN" : "EMAIL"}">${ICON.check("sm")} Mark Sent (${tab === "linkedin" ? "LinkedIn" : "Email"})</button>
                    ` : `
                      <button type="button" class="btn btn-secondary btn-xs" data-mark-status="${t.id}" data-next="REPLIED">Mark Replied</button>
                      <button type="button" class="btn btn-primary btn-xs" data-mark-status="${t.id}" data-next="MEETING">Interview / Call</button>
                    `}
                  </div>
                </div>

                ${tab === "email" ? `
                  <div class="card-recessed stack-sm">
                    <div class="field">
                      <label>Email Subject</label>
                      <input type="text" class="input" data-subj-id="${t.id}" value="${esc(t.email_subject || "")}" placeholder="Click Prepare or Refresh Draft to generate…">
                    </div>
                    <div class="field">
                      <label>Personalized Cold Email</label>
                      <textarea class="textarea" data-ebody-id="${t.id}" style="min-height:140px;">${esc(t.email_draft || "")}</textarea>
                    </div>
                    <div class="row-wrap">
                      <a class="btn btn-primary btn-xs" href="${esc(buildMailtoHref(t))}" data-mailto-id="${t.id}">${ICON.mail("sm")} Open in Mail App</a>
                      <button type="button" class="btn btn-secondary btn-xs" data-copy-email="${t.id}">${ICON.copy("sm")} Copy Email</button>
                      <button type="button" class="btn btn-ghost btn-xs" data-save-draft="${t.id}">Save Edits</button>
                    </div>
                  </div>
                ` : `
                  <div class="card-recessed stack-sm">
                    <div class="field">
                      <div class="row-between">
                        <label>LinkedIn Connection Note (max 300 chars)</label>
                        <span class="badge-mono body-sm" style="font-size:11px; color:${noteLen > 300 ? "var(--error)" : "var(--text-subtle)"};">${noteLen}/300</span>
                      </div>
                      <textarea class="textarea" data-linote-id="${t.id}" maxlength="300" style="min-height:76px;">${esc(t.linkedin_note || "")}</textarea>
                    </div>
                    <div class="field">
                      <label>Follow-up LinkedIn DM (after they accept)</label>
                      <textarea class="textarea" data-lidm-id="${t.id}" style="min-height:100px;">${esc(t.linkedin_dm || "")}</textarea>
                    </div>
                    <div class="row-wrap">
                      ${t.linkedin_url ? `<a class="btn btn-primary btn-xs" href="${esc(t.linkedin_url)}" target="_blank" rel="noopener">${ICON.external("sm")} Open LinkedIn</a>` : ""}
                      <button type="button" class="btn btn-secondary btn-xs" data-copy-linote="${t.id}">${ICON.copy("sm")} Copy Connect Note</button>
                      <button type="button" class="btn btn-secondary btn-xs" data-copy-lidm="${t.id}">${ICON.copy("sm")} Copy DM</button>
                      <button type="button" class="btn btn-ghost btn-xs" data-save-draft="${t.id}">Save Edits</button>
                    </div>
                  </div>
                `}
              </div>
            </article>
          `;
        }).join("") : renderEmptyState({
          title: activeFilter === "THIS_WEEK" ? "No startups queued for this week yet" : "No startups in this filter",
          description: `Click "Prepare Weekly ${data.goal} Startups" to auto-select the top ${data.goal} startups matching your resume and generate Email + LinkedIn drafts.`,
          actionLabel: `Prepare Weekly ${data.goal} Startups`,
          actionId: "out-empty-prep"
        })}
      </div>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/outreach", html);
    bindDashboardShellEvents(root);

    const prepFn = async (liveSearch = false) => {
      showToast(liveSearch ? "Scanning live web & preparing resume-matched startups…" : "Preparing this week's 10 resume-matched startups…");
      try {
        const res = await api("/api/outreach/prepare-weekly", {
          method: "POST",
          body: JSON.stringify({ liveSearch })
        });
        showToast(`Ready for ${res.weekKey}: ${res.targets?.filter(t => t.week_key === res.weekKey).length || 0} startups prepared`);
        renderDashOutreach(root);
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    root.querySelector("#out-prepare-btn").onclick = () => prepFn(false);
    root.querySelector("#out-discover-live-btn").onclick = () => prepFn(true);
    const emptyPrep = root.querySelector("#out-empty-prep");
    if (emptyPrep) emptyPrep.onclick = () => prepFn(false);

    root.querySelectorAll("[data-ofilt]").forEach(btn => {
      btn.onclick = () => { activeFilter = btn.dataset.ofilt; renderDashOutreach(root); };
    });

    root.querySelectorAll("[data-card-tab]").forEach(btn => {
      btn.onclick = () => {
        cardTabMap.set(Number(btn.dataset.cardTab), btn.dataset.tab);
        renderDashOutreach(root);
      };
    });

    root.querySelectorAll("[data-regen-draft]").forEach(btn => {
      btn.onclick = async () => {
        showToast("Generating grounded Email & LinkedIn drafts…");
        await api(`/api/outreach/${btn.dataset.regenDraft}/draft`, { method: "POST", body: JSON.stringify({}) });
        showToast("Drafts updated from your latest profile & projects");
        renderDashOutreach(root);
      };
    });

    root.querySelectorAll("[data-save-draft]").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.saveDraft;
        const payload = {};
        const subj = root.querySelector(`[data-subj-id="${id}"]`);
        const ebody = root.querySelector(`[data-ebody-id="${id}"]`);
        const linote = root.querySelector(`[data-linote-id="${id}"]`);
        const lidm = root.querySelector(`[data-lidm-id="${id}"]`);
        if (subj) payload.email_subject = subj.value;
        if (ebody) payload.email_draft = ebody.value;
        if (linote) payload.linkedin_note = linote.value;
        if (lidm) payload.linkedin_dm = lidm.value;
        await api(`/api/outreach/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
        showToast("Draft saved");
        renderDashOutreach(root);
      };
    });

    root.querySelectorAll("[data-mark-status]").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.markStatus;
        await api(`/api/outreach/${id}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: btn.dataset.next,
            channel: btn.dataset.ch || undefined
          })
        });
        showToast(btn.dataset.next === "SENT" ? "Marked Sent — 7-day follow-up reminder scheduled!" : `Updated to ${formatEnum(btn.dataset.next)}`);
        renderDashOutreach(root);
      };
    });

    root.querySelectorAll("[data-copy-email]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.copyEmail;
        const s = root.querySelector(`[data-subj-id="${id}"]`)?.value || "";
        const b = root.querySelector(`[data-ebody-id="${id}"]`)?.value || "";
        copyText(`Subject: ${s}\n\n${b}`, "Email");
      };
    });
    root.querySelectorAll("[data-copy-linote]").forEach(btn => {
      btn.onclick = () => copyText(root.querySelector(`[data-linote-id="${btn.dataset.copyLinote}"]`)?.value || "", "LinkedIn connection note");
    });
    root.querySelectorAll("[data-copy-lidm]").forEach(btn => {
      btn.onclick = () => copyText(root.querySelector(`[data-lidm-id="${btn.dataset.copyLidm}"]`)?.value || "", "LinkedIn DM");
    });

    root.querySelectorAll("[data-edit-contact]").forEach(btn => {
      btn.onclick = () => {
        const t = targets.find(x => String(x.id) === btn.dataset.editContact);
        if (!t) return;
        openModal({
          title: `Edit Contact — ${t.company_name}`,
          bodyHtml: `
            <form id="out-contact-form" class="stack-md">
              <div class="field"><label>Contact Person Name</label><input name="contact_name" class="input" value="${esc(t.contact_name || "")}" placeholder="e.g. Rohan Verma"></div>
              <div class="field"><label>Role</label><input name="contact_role" class="input" value="${esc(t.contact_role || "")}" placeholder="Founder / CTO / Engineering Manager"></div>
              <div class="field"><label>Email Address</label><input name="contact_email" type="email" class="input" value="${esc(t.contact_email || "")}" placeholder="founder@startup.com"></div>
              <div class="field"><label>LinkedIn Profile or People URL</label><input name="linkedin_url" type="url" class="input" value="${esc(t.linkedin_url || "")}" placeholder="https://www.linkedin.com/in/..."></div>
              <div class="field"><label>Notes</label><textarea name="notes" class="textarea">${esc(t.notes || "")}</textarea></div>
            </form>
          `,
          footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="oc-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="oc-save">Save Contact</button>`,
          onMount: m => {
            m.querySelector("#oc-cancel").onclick = closeModal;
            m.querySelector("#oc-save").onclick = async () => {
              const payload = Object.fromEntries(new FormData(m.querySelector("#out-contact-form")));
              await api(`/api/outreach/${t.id}`, { method: "PATCH", body: JSON.stringify(payload) });
              showToast("Contact details saved");
              closeModal();
              renderDashOutreach(root);
            };
          }
        });
      };
    });

    root.querySelector("#out-add-btn").onclick = () => {
      openModal({
        title: "Add Startup / Founder Target",
        bodyHtml: `
          <form id="out-add-form" class="grid-2" style="gap:12px;">
            <div class="field"><label>Startup / Company Name *</label><input name="company_name" class="input" required placeholder="e.g. Acme AI"></div>
            <div class="field"><label>Sector</label><input name="sector" class="input" placeholder="AI / Cybersecurity / SaaS"></div>
            <div class="field"><label>Website</label><input name="website" type="url" class="input" placeholder="https://..."></div>
            <div class="field"><label>Tech Stack</label><input name="tech_stack" class="input" placeholder="Python, Docker, FastAPI"></div>
            <div class="field"><label>Founder / Contact Name</label><input name="contact_name" class="input" placeholder="Optional"></div>
            <div class="field"><label>Contact Email</label><input name="contact_email" type="email" class="input" placeholder="Optional"></div>
            <div class="field" style="grid-column:span 2;"><label>LinkedIn URL</label><input name="linkedin_url" type="url" class="input" placeholder="https://linkedin.com/in/..."></div>
            <label style="grid-column:span 2; display:flex; align-items:center; gap:8px; font-size:13px;">
              <input type="checkbox" name="assign_this_week" value="1" checked> Add to this week's ${data.goal}-startup goal &amp; auto-generate drafts
            </label>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary btn-sm" id="oa-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="oa-save">Add &amp; Draft</button>`,
        onMount: m => {
          m.querySelector("#oa-cancel").onclick = closeModal;
          m.querySelector("#oa-save").onclick = async () => {
            const form = m.querySelector("#out-add-form");
            if (!form.reportValidity()) return;
            const fd = new FormData(form);
            const payload = Object.fromEntries(fd);
            payload.assign_this_week = fd.get("assign_this_week") === "1";
            await api("/api/outreach", { method: "POST", body: JSON.stringify(payload) });
            showToast("Startup added & personalized drafts generated");
            closeModal();
            renderDashOutreach(root);
          };
        }
      });
    };
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/outreach", renderErrorState(err.message, "out-retry"));
    bindDashboardShellEvents(root);
    const r = root.querySelector("#out-retry");
    if (r) r.onclick = () => renderDashOutreach(root);
  }
}
