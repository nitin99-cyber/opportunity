import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { state, refreshDashboardState } from "../core/state.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";
import { renderLoadingSkeleton, renderErrorState } from "../components/empty-state.js";
import { showToast } from "../components/toast.js";

const PROFILE_TABS = [
  { id: "academic", label: "Academic Info" },
  { id: "skills", label: "Skills" },
  { id: "research", label: "Research Interests" },
  { id: "projects", label: "Projects & Experience" },
  { id: "resume", label: "Resume" },
  { id: "portfolio", label: "Portfolio" },
  { id: "preferences", label: "Preferences" },
  { id: "privacy", label: "Privacy" },
  { id: "security", label: "Security & Password" }
];

let activeTab = "academic";
let pendingReview = null;

export async function renderDashProfile(root) {
  root.innerHTML = renderDashboardShell("/dashboard/profile", renderLoadingSkeleton(3));
  bindDashboardShellEvents(root);

  try {
    await refreshDashboardState().catch(() => {});
    const p = await api("/api/profile");
    state.profile = p;
    const links = p.portfolio_links || {};

    let tabHtml = "";
    if (activeTab === "academic") {
      tabHtml = `
        <form id="prof-save-form" class="grid-2" style="gap:14px;">
          <div class="field"><label>Full Name</label><input class="input" name="name" value="${esc(p.name)}"></div>
          <div class="field"><label>University / Institution</label><input class="input" name="institution" value="${esc(p.institution)}"></div>
          <div class="field"><label>Degree</label><input class="input" name="degree" value="${esc(p.degree)}"></div>
          <div class="field"><label>Academic Branch</label><input class="input" name="branch" value="${esc(p.branch)}"></div>
          <div class="field"><label>Current Academic Year</label><input class="input" type="number" min="1" max="5" name="current_year" value="${esc(p.current_year)}"></div>
          <div class="field"><label>Graduation Year</label><input class="input" type="number" name="graduation_year" value="${esc(p.graduation_year)}"></div>
          <div class="field"><label>Country (Eligibility)</label><input class="input" name="country" value="${esc(p.country || "India")}" placeholder="India"></div>
          <div class="field"><label>CGPA / CPI (Optional)</label><input class="input" type="number" step="0.01" min="0" max="10" name="cgpa" value="${esc(p.cgpa)}"></div>
          <div class="field"><label>Relevant Coursework</label><input class="input" name="coursework" value="${esc(p.coursework || "")}" placeholder="OS, Networks, Cryptography, Algorithms"></div>
          <div style="grid-column:span 2; display:flex; justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">Save Academic Info</button>
          </div>
        </form>
      `;
    } else if (activeTab === "skills") {
      tabHtml = `
        <form id="prof-save-form" class="stack-md">
          <div class="field"><label>Technical Skills &amp; Tools (comma-separated)</label><textarea class="textarea" name="skills">${esc(p.skills)}</textarea></div>
          <div class="field"><label>Programming Languages</label><input class="input" name="languages" value="${esc(p.languages)}"></div>
          <div class="field"><label>Technical Competencies &amp; Course Topics</label><textarea class="textarea" name="technical_interests">${esc(p.technical_interests)}</textarea></div>
          <div style="display:flex; justify-content:flex-end;"><button type="submit" class="btn btn-primary btn-sm">Save Skills</button></div>
        </form>
      `;
    } else if (activeTab === "research") {
      tabHtml = `
        <form id="prof-save-form" class="stack-md">
          <div class="field"><label>Research Areas &amp; Domains</label><textarea class="textarea" name="research_interests">${esc(p.research_interests)}</textarea></div>
          <div class="field"><label>Career &amp; Research Directives</label><textarea class="textarea" name="preferences">${esc(p.preferences)}</textarea></div>
          <div class="field"><label>Short Bio</label><textarea class="textarea" name="bio">${esc(p.bio || "")}</textarea></div>
          <div style="display:flex; justify-content:flex-end;"><button type="submit" class="btn btn-primary btn-sm">Save Research Profile</button></div>
        </form>
      `;
    } else if (activeTab === "projects") {
      tabHtml = `
        <div class="grid-2">
          <div class="stack-md">
            <h3 class="heading-sm">Projects (${(p.projects || []).length})</h3>
            <div class="card-recessed stack-sm">
              <input class="input" id="np-title" placeholder="Project Title">
              <input class="input" id="np-tech" placeholder="Tech Stack (Python, SQL, Docker)">
              <textarea class="textarea" id="np-desc" placeholder="Concise factual summary…"></textarea>
              <button type="button" class="btn btn-primary btn-xs" id="np-add-btn">Add Project</button>
            </div>
            ${(p.projects || []).map(pr => `
              <div class="card-recessed row-between">
                <div><strong>${esc(pr.title)}</strong><div class="body-sm">${esc(pr.tech_stack || "")}</div></div>
                <button type="button" class="btn btn-ghost btn-xs" data-del-sec="projects" data-id="${pr.id}">Remove</button>
              </div>
            `).join("")}
          </div>

          <div class="stack-md">
            <h3 class="heading-sm">Experience &amp; Publications (${(p.experiences || []).length + (p.publications || []).length})</h3>
            <div class="card-recessed stack-sm">
              <input class="input" id="ne-org" placeholder="Organization / Lab">
              <input class="input" id="ne-role" placeholder="Role (e.g. Research Intern)">
              <textarea class="textarea" id="ne-desc" placeholder="Work summary…"></textarea>
              <button type="button" class="btn btn-primary btn-xs" id="ne-add-btn">Add Experience</button>
            </div>
            ${(p.experiences || []).map(ex => `
              <div class="card-recessed row-between">
                <div><strong>${esc(ex.role || "Contributor")} · ${esc(ex.organization)}</strong><div class="body-sm">${esc(ex.duration || "")}</div></div>
                <button type="button" class="btn btn-ghost btn-xs" data-del-sec="experiences" data-id="${ex.id}">Remove</button>
              </div>
            `).join("")}
            ${(p.publications || []).map(pub => `
              <div class="card-recessed row-between">
                <div><strong>${esc(pub.title)}</strong><div class="body-sm">${esc(pub.venue || "")} ${esc(pub.year || "")}</div></div>
                <button type="button" class="btn btn-ghost btn-xs" data-del-sec="publications" data-id="${pub.id}">Remove</button>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "resume") {
      tabHtml = `
        <div class="stack-md">
          <div class="dropzone" id="prof-dz">
            <div>${ICON.upload("lg")}</div>
            <p style="font-weight:600; margin-top:8px;">Upload PDF or text resume for review</p>
            <p class="body-sm">Raw resume text is discarded automatically; you confirm extracted fields before saving.</p>
            <input type="file" id="prof-res-file" accept=".pdf,application/pdf,.txt,text/plain" class="hidden">
          </div>
          <div class="field">
            <label>Or Paste Resume Text</label>
            <textarea class="textarea" id="prof-paste-ta" placeholder="Paste resume text…"></textarea>
            <div><button type="button" class="btn btn-secondary btn-sm" id="prof-paste-btn">Parse Text for Review</button></div>
          </div>
          <div id="prof-res-review"></div>
        </div>
      `;
    } else if (activeTab === "portfolio") {
      tabHtml = `
        <form id="prof-portfolio-form" class="grid-2" style="gap:14px;">
          <div class="field"><label>GitHub Profile URL</label><input class="input" id="pf-github" value="${esc(links.github || "")}" placeholder="https://github.com/username"></div>
          <div class="field"><label>LinkedIn Profile URL</label><input class="input" id="pf-linkedin" value="${esc(links.linkedin || "")}" placeholder="https://linkedin.com/in/username"></div>
          <div class="field" style="grid-column:span 2;"><label>Personal Website / Google Scholar</label><input class="input" id="pf-web" value="${esc(links.website || "")}" placeholder="https://..."></div>
          <div style="grid-column:span 2; display:flex; justify-content:flex-end;"><button type="submit" class="btn btn-primary btn-sm">Save Portfolio Links</button></div>
        </form>
      `;
    } else if (activeTab === "preferences") {
      tabHtml = `
        <form id="prof-save-form" class="grid-2" style="gap:14px;">
          <div class="field"><label>Preferred Countries &amp; Cities</label><input class="input" name="preferred_locations" value="${esc(p.preferred_locations || "")}"></div>
          <div class="field"><label>Target Roles (used for LinkedIn, MNC &amp; Startup search)</label><input class="input" name="target_roles" value="${esc(p.target_roles || "Software Engineering Intern, Backend Intern, AI/ML Intern")}"></div>
          <div class="field"><label>Target Company Focus</label>
            <select class="select" name="target_company_types">
              <option value="ALL" ${(p.target_company_types || "ALL") === "ALL" ? "selected" : ""}>All (Tech MNCs + Startups + Research)</option>
              <option value="TECH_MNC" ${p.target_company_types === "TECH_MNC" ? "selected" : ""}>Tech MNCs &amp; Big Tech</option>
              <option value="STARTUP" ${p.target_company_types === "STARTUP" ? "selected" : ""}>Startups &amp; Product Companies</option>
              <option value="ACADEMIC" ${p.target_company_types === "ACADEMIC" ? "selected" : ""}>IIT / NIT / Gov / Global Research</option>
            </select>
          </div>
          <div class="field"><label>Weekly Startup Outreach Goal</label><input class="input" type="number" min="1" max="50" name="weekly_outreach_goal" value="${esc(p.weekly_outreach_goal || 10)}"></div>
          <div class="field"><label>Target Season</label><input class="input" name="target_season" value="${esc(p.target_season || "Summer 2027")}"></div>
          <div class="field"><label>Preferred Duration</label><input class="input" name="preferred_duration" value="${esc(p.preferred_duration || "")}"></div>
          <div class="field"><label>Availability Dates</label><input class="input" name="availability" value="${esc(p.availability || "")}"></div>
          <div class="field"><label>Funding Priority</label>
            <select class="select" name="funding_preference">
              <option value="PRIORITIZE_PAID" ${p.funding_preference === "PRIORITIZE_PAID" ? "selected" : ""}>Prioritize Paid / Funded</option>
              <option value="PAID_ONLY" ${p.funding_preference === "PAID_ONLY" ? "selected" : ""}>Paid Only</option>
              <option value="ALL" ${p.funding_preference === "ALL" ? "selected" : ""}>All Opportunities</option>
            </select>
          </div>
          <div class="field"><label>Relocation Preference</label>
            <select class="select" name="willing_to_relocate">
              <option value="1" ${p.willing_to_relocate ? "selected" : ""}>Willing to Relocate</option>
              <option value="0" ${!p.willing_to_relocate ? "selected" : ""}>Prefer Remote</option>
            </select>
          </div>
          <div style="grid-column:span 2; display:flex; justify-content:flex-end;"><button type="submit" class="btn btn-primary btn-sm">Save Preferences</button></div>
        </form>
      `;
    } else {
      tabHtml = `
        <div class="stack-md">
          <div class="card-recessed stack-sm">
            <h3 class="heading-sm">Resume Retention Policy</h3>
            <p class="body-sm">Current retention: <span class="badge badge-verified badge-mono">${esc(p.raw_resume_retention || "NONE")}</span>. Raw PDF/text is discarded after structured extraction; only user-confirmed skills, projects, and academic metadata are retained for matching and application preparation.</p>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-secondary btn-sm" id="prof-export-btn">Export My Profile &amp; Kits (JSON)</button>
            <button type="button" class="btn btn-danger btn-sm" id="prof-del-res-btn">Delete Resume-Imported Records</button>
          </div>
        </div>
      `;
    } else if (activeTab === "security") {
      tabHtml = `
        <div class="stack-md" style="max-width:520px;">
          <div class="stack-xs">
            <h2 class="heading-md">Account Security &amp; Password</h2>
            <p class="body-sm">Signed in as <strong>${esc(state.user?.email || p.email || "")}</strong>. If you were approved with a temporary password, replace it below with your own private password.</p>
          </div>
          <form id="prof-password-form" class="stack-sm">
            <div class="field">
              <label for="pwd-current">Current / Temporary Password</label>
              <input type="password" id="pwd-current" class="input" required autocomplete="current-password" placeholder="Enter your current password">
            </div>
            <div class="field">
              <label for="pwd-new">New Password (min 8 characters)</label>
              <input type="password" id="pwd-new" class="input" minlength="8" required autocomplete="new-password" placeholder="Choose a strong new password">
            </div>
            <div class="field">
              <label for="pwd-confirm">Confirm New Password</label>
              <input type="password" id="pwd-confirm" class="input" minlength="8" required autocomplete="new-password" placeholder="Re-enter your new password">
            </div>
            <div id="pwd-feedback" class="body-sm" style="display:none;"></div>
            <div>
              <button type="submit" class="btn btn-primary" id="pwd-submit-btn">Update Password</button>
            </div>
          </form>
        </div>
      `;
    }

    const html = `
      <section class="page-intro animate-reveal">
        <div class="stack-sm">
          <span class="kicker">Personalization</span>
          <h1 class="heading-lg">My Profile</h1>
          <p class="body-md">Profile data powers transparent opportunity matching and grounded drafts in Application Studio.</p>
        </div>
      </section>

      <div class="tabs-bar">
        ${PROFILE_TABS.map(t => `<button type="button" class="tab-chip ${activeTab === t.id ? "active" : ""}" data-ptab="${t.id}">${esc(t.label)}</button>`).join("")}
      </div>

      <section class="card">${tabHtml}</section>
    `;

    root.innerHTML = renderDashboardShell("/dashboard/profile", html);
    bindDashboardShellEvents(root);

    root.querySelectorAll("[data-ptab]").forEach(btn => {
      btn.onclick = () => { activeTab = btn.dataset.ptab; renderDashProfile(root); };
    });

    const saveForm = root.querySelector("#prof-save-form");
    if (saveForm) {
      saveForm.onsubmit = async e => {
        e.preventDefault();
        await api("/api/profile", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(saveForm))) });
        showToast("Profile updated — match scores recalculated");
        renderDashProfile(root);
      };
    }

    const pfForm = root.querySelector("#prof-portfolio-form");
    if (pfForm) {
      pfForm.onsubmit = async e => {
        e.preventDefault();
        await api("/api/profile", {
          method: "PUT",
          body: JSON.stringify({
            portfolio_links: {
              github: root.querySelector("#pf-github").value.trim(),
              linkedin: root.querySelector("#pf-linkedin").value.trim(),
              website: root.querySelector("#pf-web").value.trim()
            }
          })
        });
        showToast("Portfolio links saved");
        renderDashProfile(root);
      };
    }

    const npBtn = root.querySelector("#np-add-btn");
    if (npBtn) npBtn.onclick = async () => {
      await api("/api/profile/sections/projects", {
        method: "POST",
        body: JSON.stringify({
          title: root.querySelector("#np-title").value.trim(),
          tech_stack: root.querySelector("#np-tech").value.trim(),
          description: root.querySelector("#np-desc").value.trim()
        })
      });
      showToast("Project added");
      renderDashProfile(root);
    };

    const neBtn = root.querySelector("#ne-add-btn");
    if (neBtn) neBtn.onclick = async () => {
      await api("/api/profile/sections/experiences", {
        method: "POST",
        body: JSON.stringify({
          organization: root.querySelector("#ne-org").value.trim(),
          role: root.querySelector("#ne-role").value.trim(),
          description: root.querySelector("#ne-desc").value.trim()
        })
      });
      showToast("Experience added");
      renderDashProfile(root);
    };

    root.querySelectorAll("[data-del-sec]").forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/profile/sections/${btn.dataset.delSec}/${btn.dataset.id}`, { method: "DELETE" });
        showToast("Removed");
        renderDashProfile(root);
      };
    });

    const dz = root.querySelector("#prof-dz");
    const fi = root.querySelector("#prof-res-file");
    const revHost = root.querySelector("#prof-res-review");
    const runPreview = async payload => {
      revHost.innerHTML = `<p class="body-sm">${ICON.spinner("sm")} Parsing resume…</p>`;
      try {
        const res = await api("/api/profile/upload-resume", { method: "POST", body: JSON.stringify({ ...payload, previewOnly: true }) });
        pendingReview = res.extracted;
        const prList = pendingReview.projects || [];
        const exList = pendingReview.experiences || [];
        const edList = pendingReview.education || [];
        const pubList = pendingReview.publications || [];
        const pl = pendingReview.portfolio_links || {};
        revHost.innerHTML = `
          <div class="card-recessed stack-sm" style="margin-top:12px;">
            <div class="row-between">
              <span class="label-sm-caps">Review Extracted Data (Raw Text Discarded)</span>
              <span class="badge badge-neutral badge-mono">${esc(pendingReview.provenance?.parser || "parsed")}</span>
            </div>
            <div class="grid-2" style="gap:8px; font-size:13px;">
              <div><strong>Name:</strong> ${esc(pendingReview.name || "—")}</div>
              <div><strong>Email:</strong> ${esc(pendingReview.email || "—")}</div>
              <div><strong>Institution:</strong> ${esc(pendingReview.institution || "—")}</div>
              <div><strong>Degree &amp; Branch:</strong> ${esc(pendingReview.degree || "—")} ${esc(pendingReview.branch || "")}</div>
              <div><strong>Year / Grad:</strong> ${pendingReview.current_year ? `Year ${pendingReview.current_year}` : "—"} · ${esc(pendingReview.graduation_year || "—")}</div>
              <div><strong>Country / Location:</strong> ${esc(pendingReview.country || "—")} (${esc(pendingReview.preferred_locations || "—")})</div>
              <div><strong>CGPA:</strong> ${pendingReview.cgpa !== null && pendingReview.cgpa !== undefined ? esc(pendingReview.cgpa) : "Not listed"}</div>
              <div><strong>Languages:</strong> ${esc(pendingReview.languages || "—")}</div>
            </div>
            ${pendingReview.bio ? `<p class="body-sm"><strong>Summary:</strong> ${esc(pendingReview.bio)}</p>` : ""}
            <p class="body-sm"><strong>Skills:</strong> ${esc(pendingReview.skills || "None detected")}</p>
            ${pendingReview.coursework ? `<p class="body-sm"><strong>Coursework:</strong> ${esc(pendingReview.coursework)}</p>` : ""}
            ${pendingReview.technical_interests ? `<p class="body-sm"><strong>Technical Areas:</strong> ${esc(pendingReview.technical_interests)}</p>` : ""}
            ${pendingReview.research_interests ? `<p class="body-sm"><strong>Research Interests:</strong> ${esc(pendingReview.research_interests)}</p>` : ""}
            ${(pl.github || pl.linkedin || pl.website) ? `<p class="body-sm"><strong>Links:</strong> ${esc([pl.github, pl.linkedin, pl.website].filter(Boolean).join(" · "))}</p>` : ""}
            <p class="body-sm"><strong>Structured Records Found:</strong> ${prList.length} projects · ${exList.length} experiences · ${edList.length} education · ${pubList.length} publications</p>
            ${prList.length ? `
              <div class="stack-xs">
                <span class="label-sm-caps">Projects to Save</span>
                ${prList.map(pr => `<div class="body-sm" style="padding:6px 8px; background:var(--surface); border-radius:var(--radius-sm);"><strong>${esc(pr.title)}</strong>${pr.tech_stack ? ` <span class="badge-mono">(${esc(pr.tech_stack)})</span>` : ""}</div>`).join("")}
              </div>
            ` : ""}
            ${exList.length ? `
              <div class="stack-xs">
                <span class="label-sm-caps">Experiences to Save</span>
                ${exList.map(ex => `<div class="body-sm" style="padding:6px 8px; background:var(--surface); border-radius:var(--radius-sm);"><strong>${esc(ex.role)}</strong> — ${esc(ex.organization)}${ex.duration ? ` (${esc(ex.duration)})` : ""}</div>`).join("")}
              </div>
            ` : ""}
            <label style="display:flex; gap:8px; align-items:center; font-size:12px;">
              <input type="checkbox" id="prof-res-consent" checked> I confirm all extracted details are accurate and consent to auto-filling my profile.
            </label>
            <div class="row-wrap"><button type="button" class="btn btn-primary btn-xs" id="prof-res-confirm">Confirm &amp; Auto-Fill Entire Profile</button></div>
          </div>
        `;
        revHost.querySelector("#prof-res-confirm").onclick = async () => {
          if (!revHost.querySelector("#prof-res-consent").checked) return showToast("Consent checkbox required.", "error");
          await api("/api/profile/confirm-import", { method: "POST", body: JSON.stringify({ ...pendingReview, consent: true }) });
          pendingReview = null;
          showToast("All extracted resume fields, projects, experiences & interests saved!");
          renderDashProfile(root);
        };
      } catch (err) {
        revHost.innerHTML = `<p class="body-sm" style="color:var(--error);">${esc(err.message)}</p>`;
      }
    };

    if (dz && fi) {
      dz.onclick = () => fi.click();
      fi.onchange = e => {
        const file = e.target.files?.[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => runPreview({ filename: file.name, base64: r.result });
        r.readAsDataURL(file);
      };
    }
    const pasteBtn = root.querySelector("#prof-paste-btn");
    if (pasteBtn) {
      pasteBtn.onclick = () => {
        const text = root.querySelector("#prof-paste-ta").value.trim();
        if (text.length < 20) return showToast("Paste at least 20 characters.", "error");
        runPreview({ text });
      };
    }

    const expBtn = root.querySelector("#prof-export-btn");
    if (expBtn) expBtn.onclick = async () => {
      const data = await api("/api/profile/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `opportunity-radar-profile-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      showToast("Profile JSON exported");
    };

    const delResBtn = root.querySelector("#prof-del-res-btn");
    if (delResBtn) delResBtn.onclick = async () => {
      await api("/api/profile/resume-data", { method: "DELETE" });
      showToast("Resume-imported records deleted");
      renderDashProfile(root);
    };

    const pwdForm = root.querySelector("#prof-password-form");
    if (pwdForm) {
      pwdForm.onsubmit = async e => {
        e.preventDefault();
        const currentPassword = root.querySelector("#pwd-current").value;
        const newPassword = root.querySelector("#pwd-new").value;
        const confirmPassword = root.querySelector("#pwd-confirm").value;
        const fb = root.querySelector("#pwd-feedback");
        const btn = root.querySelector("#pwd-submit-btn");
        fb.style.display = "none";

        if (newPassword.length < 8) {
          fb.style.color = "var(--danger, #b91c1c)";
          fb.textContent = "New password must be at least 8 characters long.";
          fb.style.display = "block";
          return;
        }
        if (newPassword !== confirmPassword) {
          fb.style.color = "var(--danger, #b91c1c)";
          fb.textContent = "New passwords do not match.";
          fb.style.display = "block";
          return;
        }

        btn.disabled = true;
        try {
          const res = await api("/api/auth/change-password", {
            method: "POST",
            body: JSON.stringify({ currentPassword, newPassword })
          });
          fb.style.color = "var(--primary, #005C55)";
          fb.textContent = res.message || "Password updated successfully.";
          fb.style.display = "block";
          pwdForm.reset();
          showToast("Password updated");
        } catch (err) {
          fb.style.color = "var(--danger, #b91c1c)";
          fb.textContent = err.message || "Could not update password.";
          fb.style.display = "block";
        } finally {
          btn.disabled = false;
        }
      };
    }
  } catch (err) {
    root.innerHTML = renderDashboardShell("/dashboard/profile", renderErrorState(err.message, "prof-retry"));
    bindDashboardShellEvents(root);
  }
}
