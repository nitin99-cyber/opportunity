import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state, setSignedIn, setOnboardingDone, computeProfileCompletion } from "../core/state.js";
import { showToast } from "../components/toast.js";

export async function renderOnboarding(root) {
  setSignedIn(true);
  let step = 1;
  let profile = {};
  try {
    profile = await api("/api/profile");
    state.profile = profile;
  } catch {}

  const draft = {
    name: profile.name || "Student Researcher",
    degree: profile.degree || "B.Tech",
    branch: profile.branch || "Computer Science and Engineering",
    institution: profile.institution || "",
    current_year: profile.current_year || 2,
    graduation_year: profile.graduation_year || 2029,
    skills: profile.skills || "",
    research_interests: profile.research_interests || "",
    preferred_locations: profile.preferred_locations || "Worldwide, India, Remote",
    target_season: profile.target_season || "Summer 2027",
    funding_preference: profile.funding_preference || "PRIORITIZE_PAID",
    willing_to_relocate: profile.willing_to_relocate ?? 1,
    open_to_international: profile.open_to_international ?? 1
  };

  let pendingResume = null;

  function draw() {
    const pct = Math.round((step / 7) * 100);
    let stepBody = "";

    if (step === 1) {
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 1 of 7 · Welcome</span>
          <h1 class="heading-lg">Welcome to My Opportunity Radar</h1>
          <p class="body-lg">Let’s calibrate your personal discovery workspace so every opportunity is ranked transparently against your background, interests, and funding goals.</p>
          <div class="grid-3" style="gap:12px;">
            <div class="card-recessed"><strong>Decoupled Scoring</strong><p class="body-sm" style="margin-top:4px;">Relevance and eligibility never mask each other.</p></div>
            <div class="card-recessed"><strong>Optional Resume</strong><p class="body-sm" style="margin-top:4px;">Skip or upload later anytime.</p></div>
            <div class="card-recessed"><strong>Full Control</strong><p class="body-sm" style="margin-top:4px;">All fields stay editable in My Profile.</p></div>
          </div>
        </div>
      `;
    } else if (step === 2) {
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 2 of 7 · Academic Profile</span>
          <h1 class="heading-md">Tell us about your degree &amp; university</h1>
          <div class="grid-2" style="gap:14px;">
            <div class="field"><label>Full Name</label><input class="input" id="ob-name" value="${esc(draft.name)}"></div>
            <div class="field"><label>University / Institution</label><input class="input" id="ob-inst" value="${esc(draft.institution)}" placeholder="e.g. MMMUT / IIT / NIT"></div>
            <div class="field"><label>Degree</label><input class="input" id="ob-degree" value="${esc(draft.degree)}"></div>
            <div class="field"><label>Branch / Discipline</label><input class="input" id="ob-branch" value="${esc(draft.branch)}"></div>
            <div class="field"><label>Current Academic Year</label><input class="input" type="number" min="1" max="5" id="ob-year" value="${esc(draft.current_year)}"></div>
            <div class="field"><label>Graduation Year</label><input class="input" type="number" id="ob-grad" value="${esc(draft.graduation_year)}"></div>
          </div>
        </div>
      `;
    } else if (step === 3) {
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 3 of 7 · Skills &amp; Research Interests</span>
          <h1 class="heading-md">What do you work on &amp; want to research?</h1>
          <div class="field">
            <label>Skills &amp; Tools (comma-separated)</label>
            <input class="input" id="ob-skills" value="${esc(draft.skills)}" placeholder="Python, C++, Machine Learning, Linux, Systems">
          </div>
          <div class="field">
            <label>Academic &amp; Research Interests</label>
            <textarea class="textarea" id="ob-interests" placeholder="Network Security, Applied Cryptography, Distributed Systems…">${esc(draft.research_interests)}</textarea>
          </div>
        </div>
      `;
    } else if (step === 4) {
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 4 of 7 · Opportunity Preferences</span>
          <h1 class="heading-md">Configure your target regions, seasons &amp; funding</h1>
          <div class="grid-2" style="gap:14px;">
            <div class="field"><label>Preferred Regions / Cities</label><input class="input" id="ob-locs" value="${esc(draft.preferred_locations)}"></div>
            <div class="field"><label>Target Season</label><input class="input" id="ob-season" value="${esc(draft.target_season)}"></div>
            <div class="field">
              <label>Funding Priority</label>
              <select class="select" id="ob-funding">
                <option value="PRIORITIZE_PAID" ${draft.funding_preference === "PRIORITIZE_PAID" ? "selected" : ""}>Prioritize Paid / Funded</option>
                <option value="PAID_ONLY" ${draft.funding_preference === "PAID_ONLY" ? "selected" : ""}>Paid Only</option>
                <option value="ALL" ${draft.funding_preference === "ALL" ? "selected" : ""}>All Opportunities</option>
              </select>
            </div>
            <div class="field">
              <label>Work Mode &amp; Relocation</label>
              <select class="select" id="ob-reloc">
                <option value="1" ${draft.willing_to_relocate ? "selected" : ""}>Open to On-site / Relocation</option>
                <option value="0" ${!draft.willing_to_relocate ? "selected" : ""}>Prefer Remote / Minimal Relocation</option>
              </select>
            </div>
          </div>
        </div>
      `;
    } else if (step === 5) {
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 5 of 7 · Optional Resume Import</span>
          <h1 class="heading-md">Upload a resume to extract structured skills &amp; projects</h1>
          <p class="body-sm">Completely optional. Raw PDF/text is discarded immediately after structured extraction.</p>
          <div class="dropzone" id="ob-dropzone">
            <div>${ICON.upload("lg")}</div>
            <p style="font-weight:600; margin-top:8px;">Click or drop PDF resume here</p>
            <p class="body-sm">Or skip directly to matching setup</p>
            <input type="file" id="ob-file" accept=".pdf,application/pdf,.txt,text/plain" class="hidden">
          </div>
          <div id="ob-resume-status"></div>
        </div>
      `;
    } else if (step === 6) {
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 6 of 7 · Matching Setup</span>
          <h1 class="heading-md">How your personalized ranking works</h1>
          <div class="stack-sm">
            <div class="card-recessed"><strong>1. Relevance Score (0–100%)</strong><p class="body-sm">Matches normalized skills &amp; research areas (${esc(draft.skills.slice(0, 60))}…).</p></div>
            <div class="card-recessed"><strong>2. Authoritative Eligibility</strong><p class="body-sm">Checks ${esc(draft.degree)} · ${esc(draft.branch)} · Year ${esc(draft.current_year)} independently from relevance.</p></div>
            <div class="card-recessed"><strong>3. Explorer Defaults</strong><p class="body-sm">Starts on Worldwide · All types · Fully funded preferred · All modes · ${esc(draft.target_season)}.</p></div>
          </div>
        </div>
      `;
    } else {
      const comp = computeProfileCompletion(draft);
      stepBody = `
        <div class="stack-md">
          <span class="kicker">Step 7 of 7 · Ready</span>
          <h1 class="heading-lg">Your personalized workspace is ready</h1>
          <p class="body-md">Profile completion: <strong class="badge-mono">${comp}%</strong>. Next, explore your top matched openings, review deadlines, or generate your first Application Kit.</p>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="onboarding-shell">
        <div class="onboarding-card">
          <div class="row-between">
            <div class="brand-link">
              <span class="brand-mark">${ICON.radar()}</span>
              <span class="brand-name">My Opportunity Radar</span>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" id="ob-skip-btn">Skip onboarding</button>
          </div>

          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>

          ${stepBody}

          <div class="row-between" style="padding-top:12px; border-top:1px solid var(--border-subtle);">
            <button type="button" class="btn btn-secondary btn-sm" id="ob-back-btn" ${step === 1 ? "disabled" : ""}>Back</button>
            <button type="button" class="btn btn-primary btn-sm" id="ob-next-btn">
              ${step === 7 ? "Go to My Dashboard" : "Save & Continue"} ${ICON.arrowRight("sm")}
            </button>
          </div>
        </div>
      </div>
    `;

    root.querySelector("#ob-skip-btn").onclick = () => {
      setOnboardingDone(true);
      navigate("/dashboard");
    };

    const backBtn = root.querySelector("#ob-back-btn");
    if (backBtn) backBtn.onclick = () => { if (step > 1) { step--; draw(); } };

    if (step === 5) {
      const dz = root.querySelector("#ob-dropzone");
      const fi = root.querySelector("#ob-file");
      dz.onclick = () => fi.click();
      fi.onchange = async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        const st = root.querySelector("#ob-resume-status");
        st.innerHTML = `<p class="body-sm">${ICON.spinner("sm")} Parsing ${esc(file.name)}…</p>`;
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const res = await api("/api/profile/upload-resume", {
              method: "POST",
              body: JSON.stringify({ filename: file.name, base64: reader.result, previewOnly: true })
            });
            pendingResume = res.extracted;
            if (pendingResume) {
              if (pendingResume.name) draft.name = pendingResume.name;
              if (pendingResume.institution) draft.institution = pendingResume.institution;
              if (pendingResume.degree) draft.degree = pendingResume.degree;
              if (pendingResume.branch) draft.branch = pendingResume.branch;
              if (pendingResume.current_year) draft.current_year = pendingResume.current_year;
              if (pendingResume.graduation_year) draft.graduation_year = pendingResume.graduation_year;
              if (pendingResume.skills) draft.skills = pendingResume.skills;
              if (pendingResume.research_interests) draft.research_interests = pendingResume.research_interests;
              if (pendingResume.preferred_locations) draft.preferred_locations = pendingResume.preferred_locations;
              if (pendingResume.target_season) draft.target_season = pendingResume.target_season;
            }
            st.innerHTML = `<div class="badge badge-verified">Extracted ${esc(pendingResume.name || "profile")} · ${esc(pendingResume.institution || "")} · ${(pendingResume.projects || []).length} projects · ${(pendingResume.experiences || []).length} experiences — will save on finish</div>`;
          } catch (err) {
            st.innerHTML = `<p class="body-sm" style="color:var(--error);">${esc(err.message)}</p>`;
          }
        };
        reader.readAsDataURL(file);
      };
    }

    root.querySelector("#ob-next-btn").onclick = async () => {
      if (step === 2) {
        draft.name = root.querySelector("#ob-name").value.trim() || draft.name;
        draft.institution = root.querySelector("#ob-inst").value.trim();
        draft.degree = root.querySelector("#ob-degree").value.trim() || draft.degree;
        draft.branch = root.querySelector("#ob-branch").value.trim() || draft.branch;
        draft.current_year = Number(root.querySelector("#ob-year").value) || 2;
        draft.graduation_year = Number(root.querySelector("#ob-grad").value) || 2029;
      } else if (step === 3) {
        draft.skills = root.querySelector("#ob-skills").value.trim();
        draft.research_interests = root.querySelector("#ob-interests").value.trim();
      } else if (step === 4) {
        draft.preferred_locations = root.querySelector("#ob-locs").value.trim();
        draft.target_season = root.querySelector("#ob-season").value.trim();
        draft.funding_preference = root.querySelector("#ob-funding").value;
        draft.willing_to_relocate = Number(root.querySelector("#ob-reloc").value);
      }

      if (step < 7) {
        step++;
        draw();
      } else {
        try {
          if (pendingResume) {
            await api("/api/profile/confirm-import", {
              method: "POST",
              body: JSON.stringify({
                ...pendingResume,
                ...draft,
                consent: true
              })
            });
          } else {
            await api("/api/profile", { method: "PUT", body: JSON.stringify(draft) });
          }
          setOnboardingDone(true);
          showToast("Profile calibrated! Welcome to My Opportunity Radar.");
          navigate("/dashboard");
        } catch (err) {
          showToast(err.message, "error");
        }
      }
    };
  }

  draw();
}
