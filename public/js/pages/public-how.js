import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";

const PIPELINE_STEPS = [
  { step: "Step 1", title: "Discover opportunities worldwide", detail: "Queries target official IIT, NIT, IIIT, government laboratory, corporate research, and international fellowship pages across DuckDuckGo, Bing RSS, and curated seed registries." },
  { step: "Step 2", title: "Collect public information safely", detail: "Fetches only publicly accessible pages through SSRF-protected requests with DNS/redirect validation, byte/time caps, and SHA-256 content snapshots." },
  { step: "Step 3", title: "Extract deadlines, requirements & funding", detail: "Parses application dates, eligibility cutoffs, stipend amounts, housing/travel/visa coverage, and verbatim source quotes—leaving missing fields explicitly unstated." },
  { step: "Step 4", title: "Verify information & detect duplicates", detail: "Canonicalizes URLs to block duplicates, validates institutional domains, detects past-year cycles, and separates layout noise from material deadline or funding changes." },
  { step: "Step 5", title: "Compare opportunities with student profiles", detail: "Evaluates normalized skills, research directives, degree, year, and CGPA to compute decoupled Relevance, Eligibility, Funding, Feasibility, and Verification dimensions." },
  { step: "Step 6", title: "Generate personalized preparation materials", detail: "On explicit request, drafts editable SOPs, research pitches, tailored resume suggestions, faculty outreach templates, document checklists, and interview prep." },
  { step: "Step 7", title: "Track applications & receive reminders", detail: "Monitors stage transitions from Interested to Accepted, requires user confirmation before recording Applied status, and schedules idempotent deadline reminders." }
];

export function renderPublicHow(root) {
  const html = `
    <section class="band-paper">
      <div class="container-xl stack-lg">
        <div class="stack-sm" style="max-width:700px;">
          <span class="kicker">Automation Pipeline</span>
          <h1 class="heading-lg">How Opportunity Radar Works</h1>
          <p class="body-lg">Seven deterministic and AI-assisted stages turn fragmented university notices into a calm, transparent application workspace.</p>
        </div>

        <div class="stack-md">
          ${PIPELINE_STEPS.map(s => `
            <article class="card row-between" style="align-items:flex-start;">
              <div class="row-wrap" style="align-items:flex-start; gap:16px; flex:1;">
                <span class="badge badge-primary badge-mono">${esc(s.step)}</span>
                <div class="stack-sm" style="flex:1;">
                  <h2 class="heading-sm">${esc(s.title)}</h2>
                  <p class="body-md">${esc(s.detail)}</p>
                </div>
              </div>
            </article>
          `).join("")}
        </div>

        <div class="row-wrap">
          <button type="button" class="btn btn-primary" id="how-start-btn">Start Guided Setup ${ICON.arrowRight("sm")}</button>
          <button type="button" class="btn btn-secondary" id="how-explore-btn">Browse Public Opportunities</button>
        </div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/how-it-works", html);
  bindPublicShellEvents(root);
  root.querySelector("#how-start-btn").onclick = () => navigate("/get-started");
  root.querySelector("#how-explore-btn").onclick = () => navigate("/explore");
}
