import { api } from "../core/api.js";
import { esc, formatEnum, formatFundingLabel, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { showToast } from "../components/toast.js";

let evalImagePayload = null;
let lastEvalReport = null;

function renderReportHtml(r) {
  const o = r.extracted || {};
  const ver = r.verification || {};
  const rec = r.recommendation || {};
  const comp = r.comparison || {};
  const elig = r.eligibility || {};
  const prof = r.profile_snapshot || {};

  const toneBadge = rec.tone === "green" ? "badge-verified" : rec.tone === "red" ? "badge-error" : "badge-warning";
  const statusChip = s => {
    if (s === "MATCH") return `<span class="badge badge-verified">MATCH</span>`;
    if (s === "MISMATCH") return `<span class="badge badge-error">MISMATCH</span>`;
    return `<span class="badge badge-warning">${esc(s || "REVIEW")}</span>`;
  };

  return `
    <div class="stack-lg animate-reveal" style="margin-top:8px;">
      <!-- 1. Suitability Verdict Banner -->
      <article class="card row-between" style="border-width:1.5px; border-color:${rec.tone === "green" ? "var(--primary)" : rec.tone === "red" ? "var(--error)" : "var(--tertiary)"};">
        <div class="stack-sm" style="flex:1; min-width:240px;">
          <div class="row-wrap">
            <span class="label-sm-caps">Validity &amp; Suitability Verdict</span>
            <span class="badge ${toneBadge}">${esc(rec.label || formatEnum(rec.verdict || "EVALUATED"))}</span>
          </div>
          <p class="body-md" style="color:var(--text);">${esc(rec.summary || "")}</p>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-primary btn-sm" id="ver-save-opp">${ICON.plus("sm")} Save to Explorer</button>
          ${ver.official_counterpart?.url ? `<a class="btn btn-secondary btn-sm" href="${esc(ver.official_counterpart.url)}" target="_blank" rel="noopener">Official Portal ${ICON.external("sm")}</a>` : ""}
        </div>
      </article>

      <!-- 2. 5 Metrics Summary -->
      <div class="grid-5">
        <div class="card stack-sm" style="padding:14px;">
          <span class="label-sm-caps">Overall Fit</span>
          <strong class="heading-md badge-mono">${comp.scores?.overall_match ?? 0}%</strong>
        </div>
        <div class="card stack-sm" style="padding:14px;">
          <span class="label-sm-caps">Relevance</span>
          <strong class="heading-md badge-mono">${comp.scores?.relevance ?? 0}%</strong>
        </div>
        <div class="card stack-sm" style="padding:14px;">
          <span class="label-sm-caps">Eligibility</span>
          <strong class="heading-sm">${esc(formatEnum(elig.status || "UNKNOWN"))}</strong>
        </div>
        <div class="card stack-sm" style="padding:14px;">
          <span class="label-sm-caps">Funding Score</span>
          <strong class="heading-md badge-mono">${comp.scores?.funding ?? 0}/100</strong>
        </div>
        <div class="card stack-sm" style="padding:14px;">
          <span class="label-sm-caps">Source Trust</span>
          <strong class="heading-sm badge-mono">${ver.authenticity_score ?? 0}% (${ver.is_official ? "Official" : "3rd Party"})</strong>
        </div>
      </div>

      <!-- 3. Source Verification, OCR & Red Flags -->
      <article class="card stack-md">
        <h2 class="heading-sm">Source Verification, OCR &amp; Scam Checks</h2>
        <p class="body-md"><strong>Domain Check:</strong> ${esc(ver.reasoning || "")}</p>

        ${ver.ocr_source ? `
          <div class="card-recessed stack-sm">
            <div class="row-wrap">
              <strong>Image OCR Engine:</strong>
              <span class="badge badge-neutral">${esc(ver.ocr_source)}</span>
            </div>
            ${ver.ocr_text_preview ? `<p class="body-sm">OCR Extracted Text: "${esc(ver.ocr_text_preview)}${ver.ocr_text_preview.length >= 320 ? "…" : ""}"</p>` : ""}
          </div>
        ` : ""}

        ${ver.image_ocr_warning ? `<div class="badge badge-warning" style="white-space:normal;">${esc(ver.image_ocr_warning)}</div>` : ""}

        ${ver.official_counterpart ? `
          <p class="body-sm">
            <strong>Official Portal Found (${esc(ver.official_counterpart.source)}):</strong>
            <a href="${esc(ver.official_counterpart.url)}" target="_blank" rel="noopener" style="color:var(--primary); text-decoration:underline;">
              ${esc(ver.official_counterpart.url)} ${ICON.external("sm")}
            </a>
          </p>
        ` : ""}

        ${(ver.red_flags || []).length ? `
          <div class="stack-sm">
            ${ver.red_flags.map(f => `
              <div class="badge badge-error" style="white-space:normal; padding:8px 12px; border-radius:var(--radius);">
                <strong>[${esc(f.severity)} RISK]</strong>&nbsp;${esc(f.message)}
              </div>
            `).join("")}
          </div>
        ` : `<div class="badge badge-verified" style="align-self:flex-start;">${ICON.check("sm")} No fee-for-internship or scam red flags detected</div>`}

        ${(ver.missing_details || []).length ? `<p class="body-sm" style="color:var(--tertiary);"><strong>Missing Necessary Details:</strong> ${esc(ver.missing_details.join(" · "))}</p>` : ""}
      </article>

      <!-- 4. Complete Extracted Details -->
      <article class="card stack-md">
        <div>
          <span class="label-sm-caps">Extracted Internship Details</span>
          <h2 class="heading-md" style="margin-top:4px;">${esc(o.title || "Untitled Opportunity")}</h2>
          <p class="body-sm" style="margin-top:4px;">
            <strong>${esc(o.organization || "Unknown Organization")}</strong>
            ${o.institution_type && o.institution_type !== "OTHER" ? `<span class="badge badge-neutral badge-mono">${esc(o.institution_type)}</span>` : ""}
            · ${esc(o.location || o.country || "India")} · ${esc(formatEnum(o.work_mode || "ON_SITE"))} · ${esc(o.season || "Season unstated")}
          </p>
        </div>

        <div class="grid-2" style="gap:12px;">
          <div class="card-recessed"><strong>Funding:</strong> ${esc(formatFundingLabel(o.funding_classification))} ${o.stipend_amount ? `(${esc(o.stipend_amount)})` : ""}</div>
          <div class="card-recessed"><strong>Deadline:</strong> ${esc(formatShortDate(o.deadline))} ${o.is_predicted_date ? "(Projected)" : ""}</div>
          <div class="card-recessed"><strong>Duration:</strong> ${esc(o.duration || "Not stated")}</div>
          <div class="card-recessed"><strong>Required Skills:</strong> ${esc(o.skills_required || "General computing")}</div>
        </div>

        ${o.eligibility ? `<p class="body-sm"><strong>Eligibility Statement:</strong> ${esc(o.eligibility)}</p>` : ""}
      </article>

      <!-- 5. Comparison Against Your Profile -->
      <article class="card stack-md">
        <h2 class="heading-sm">Comparison With Your Saved Profile (${esc(prof.degree || "B.Tech")} ${esc(prof.branch || "")}, Year ${prof.current_year || 2}, CGPA ${prof.cgpa || "—"})</h2>
        <div class="grid-3" style="gap:12px;">
          ${[
            ["Degree", comp.degree_check],
            ["Branch", comp.branch_check],
            ["Year of Study", comp.year_check],
            ["CGPA Cutoff", comp.cgpa_check],
            ["Funding Fit", comp.funding_check],
            ["Location & Mode", comp.location_mode_check]
          ].map(([label, item]) => `
            <div class="card-recessed stack-sm">
              <div class="row-between"><strong>${label}</strong> ${statusChip(item?.status)}</div>
              <p class="body-sm">
                ${item?.user_value ? `Yours: ${esc(item.user_value)}<br>` : ""}
                ${item?.required ? `Req: ${esc(item.required)}` : ""}
                ${item?.opportunity_funding ? `Opp: ${esc(item.opportunity_funding)}` : ""}
                ${item?.opportunity_location ? esc(item.opportunity_location) : ""}
              </p>
            </div>
          `).join("")}
        </div>

        <div class="stack-sm">
          <div><strong>Matched Skills:</strong> ${(comp.matched_skills || []).length ? comp.matched_skills.map(s => `<span class="badge badge-verified">${esc(s)}</span>`).join(" ") : `<span class="body-sm">No exact keyword overlap found</span>`}</div>
          ${(comp.missing_skills || []).length ? `<div><strong>Skills to Prepare:</strong> ${comp.missing_skills.map(s => `<span class="badge badge-neutral badge-mono">${esc(s)}</span>`).join(" ")}</div>` : ""}
        </div>

        ${(rec.action_items || []).length ? `
          <div style="border-top:1px solid var(--border-subtle); padding-top:12px;">
            <span class="label-sm-caps">Recommended Next Steps</span>
            <ul style="margin:8px 0 0 18px; display:flex; flex-direction:column; gap:4px;" class="body-sm">
              ${rec.action_items.map(a => `<li>${esc(a)}</li>`).join("")}
            </ul>
          </div>
        ` : ""}
      </article>
    </div>
  `;
}

export async function renderDashVerify(root) {
  await refreshDashboardState().catch(() => {});

  const html = `
    <section class="page-intro animate-reveal">
      <div class="stack-sm">
        <span class="kicker">Authenticity &amp; Fit Analyzer</span>
        <h1 class="heading-lg">Verify Any Internship Link or Photo</h1>
        <p class="body-md">Paste any external URL, WhatsApp/LinkedIn post, or upload a screenshot/flyer image. AI &amp; OCR extract all details, check scam red flags, look up official portals, and score fit against your profile.</p>
      </div>
      ${lastEvalReport ? `<button type="button" class="btn btn-secondary btn-sm" id="ver-reset-btn">Start New Check</button>` : ""}
    </section>

    <form id="ver-form" class="card stack-md animate-reveal animate-delay-1">
      <div class="field">
        <label>Internship or Third-Party URL (Optional)</label>
        <input type="url" id="ver-url" class="input" placeholder="https://... (LinkedIn, Unstop, blog post, or official .ac.in / .gov.in portal)">
      </div>

      <div class="field">
        <label>Notice Description / Forwarded Caption / Post Text (Optional)</label>
        <textarea id="ver-desc" class="textarea" style="min-height:105px;" placeholder="Paste the internship notice text, eligibility criteria, stipend, or deadline…"></textarea>
      </div>

      <div class="field">
        <label>Upload Screenshot / Poster Image (Optional — PNG, JPG, WEBP)</label>
        <div class="dropzone" id="ver-dropzone" style="padding:24px;">
          <div>${ICON.upload("lg")}</div>
          <p style="font-weight:600; margin-top:6px;">Drop screenshot / flyer image here or click to upload</p>
          <p class="body-sm">Extracted via Gemini Vision or local offline OCR</p>
          <input type="file" id="ver-image-input" accept="image/png,image/jpeg,image/webp,image/*" class="hidden">
        </div>
        <div id="ver-preview-wrap" class="row-wrap" style="margin-top:10px; display:${evalImagePayload ? "flex" : "none"};">
          ${evalImagePayload ? `<img src="${evalImagePayload.dataUrl}" alt="Uploaded internship poster" style="max-height:120px; border-radius:var(--radius); border:1px solid var(--border);">` : ""}
          ${evalImagePayload ? `<button type="button" class="btn btn-secondary btn-xs" id="ver-clear-img">Remove (${esc(evalImagePayload.name)})</button>` : ""}
        </div>
      </div>

      <div class="row-between">
        <span class="body-sm" id="ver-loading" style="display:none; align-items:center; gap:8px;">${ICON.spinner("sm")} Analyzing link/photo, checking official portals &amp; comparing profile…</span>
        <button type="submit" class="btn btn-primary" id="ver-submit-btn" style="margin-left:auto;">
          ${ICON.shield("sm")} Analyze &amp; Verify Validity
        </button>
      </div>
    </form>

    <div id="ver-report-host">${lastEvalReport ? renderReportHtml(lastEvalReport) : ""}</div>
  `;

  root.innerHTML = renderDashboardShell("/dashboard/verify", html);
  bindDashboardShellEvents(root);

  const resetBtn = root.querySelector("#ver-reset-btn");
  if (resetBtn) {
    resetBtn.onclick = () => {
      evalImagePayload = null;
      lastEvalReport = null;
      renderDashVerify(root);
    };
  }

  const dz = root.querySelector("#ver-dropzone");
  const fileIn = root.querySelector("#ver-image-input");
  const previewWrap = root.querySelector("#ver-preview-wrap");

  const handleFile = file => {
    if (!file.type.startsWith("image/")) return showToast("Please upload a PNG, JPG, or WEBP image.", "error");
    const reader = new FileReader();
    reader.onload = () => {
      evalImagePayload = { name: file.name, mimeType: file.type || "image/png", dataUrl: reader.result };
      previewWrap.style.display = "flex";
      previewWrap.innerHTML = `
        <img src="${evalImagePayload.dataUrl}" alt="Uploaded internship poster" style="max-height:120px; border-radius:var(--radius); border:1px solid var(--border);">
        <button type="button" class="btn btn-secondary btn-xs" id="ver-clear-img">Remove (${esc(file.name)})</button>
      `;
      previewWrap.querySelector("#ver-clear-img").onclick = () => {
        evalImagePayload = null;
        previewWrap.style.display = "none";
        previewWrap.innerHTML = "";
        fileIn.value = "";
      };
    };
    reader.readAsDataURL(file);
  };

  dz.onclick = () => fileIn.click();
  dz.ondragover = e => { e.preventDefault(); dz.classList.add("dragover"); };
  dz.ondragleave = () => dz.classList.remove("dragover");
  dz.ondrop = e => {
    e.preventDefault();
    dz.classList.remove("dragover");
    if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
  };
  fileIn.onchange = e => { if (e.target.files?.[0]) handleFile(e.target.files[0]); };

  const existingClear = root.querySelector("#ver-clear-img");
  if (existingClear) {
    existingClear.onclick = () => {
      evalImagePayload = null;
      previewWrap.style.display = "none";
      previewWrap.innerHTML = "";
      fileIn.value = "";
    };
  }

  const bindSaveOpp = () => {
    const saveBtn = root.querySelector("#ver-save-opp");
    if (!saveBtn || !lastEvalReport?.extracted) return;
    saveBtn.onclick = async () => {
      try {
        await api("/api/opportunities", { method: "POST", body: JSON.stringify(lastEvalReport.extracted) });
        showToast("Saved opportunity to Explorer catalog!");
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  };
  bindSaveOpp();

  root.querySelector("#ver-form").onsubmit = async e => {
    e.preventDefault();
    const url = root.querySelector("#ver-url").value.trim();
    const description = root.querySelector("#ver-desc").value.trim();
    const imageBase64 = evalImagePayload ? evalImagePayload.dataUrl : "";
    const imageMimeType = evalImagePayload ? evalImagePayload.mimeType : "image/png";

    if (!url && !description && !imageBase64) {
      return showToast("Provide an image, URL, or description text to analyze.", "error");
    }

    const loading = root.querySelector("#ver-loading");
    const submitBtn = root.querySelector("#ver-submit-btn");
    const host = root.querySelector("#ver-report-host");
    loading.style.display = "inline-flex";
    submitBtn.disabled = true;

    try {
      const report = await api("/api/evaluate-internship", {
        method: "POST",
        body: JSON.stringify({ url, description, imageBase64, imageMimeType })
      });
      lastEvalReport = report;
      host.innerHTML = renderReportHtml(report);
      bindSaveOpp();
      showToast(`Analysis complete: ${report.recommendation?.label || "Evaluated"}`);
    } catch (err) {
      if (err.payload?.needs_manual_text) {
        host.innerHTML = `<div class="card" style="border-color:var(--tertiary); background:var(--warning-bg);"><strong style="color:var(--on-warning);">Vision OCR needs text fallback</strong><p class="body-sm" style="margin-top:4px; color:var(--on-warning);">${esc(err.message)}</p></div>`;
      } else {
        showToast(err.message, "error");
      }
    } finally {
      loading.style.display = "none";
      submitBtn.disabled = false;
    }
  };
}
