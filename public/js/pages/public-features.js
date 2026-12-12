import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";

const FEATURE_CATALOGUE = [
  {
    name: "Opportunity Discovery",
    icon: ICON.compass(),
    problem: "Vacancies sit scattered across IITs, NITs, IIITs, central government agencies, and foreign lab pages.",
    automation: "Runs search sweeps, RSS/Atom scans, and safe SSRF-protected portal checks into one deduplicated index.",
    summary: "Continuous global and domestic discovery across official institutional domains.",
    target: "/dashboard/explore"
  },
  {
    name: "Intelligent Matching",
    icon: ICON.shield(),
    problem: "Keyword job boards conflate topical similarity with actual eligibility.",
    automation: "Normalizes skill aliases while evaluating eligibility, relevance, feasibility, and verification independently.",
    summary: "Decoupled 5-dimension scoring with clear matched, missing, and unstated explanations.",
    target: "/dashboard/explore"
  },
  {
    name: "Funding Intelligence",
    icon: ICON.layers(),
    problem: "Small stipends are routinely mislabeled as fully funded fellowships.",
    automation: "Extracts stipend, housing, travel, tuition, and visa components separately with evidence citations.",
    summary: "Transparent component-by-component financial coverage classification.",
    target: "/dashboard/explore"
  },
  {
    name: "Researcher & Laboratory Discovery",
    icon: ICON.flask(),
    problem: "Finding aligned PIs and connecting them to active institutional programmes takes manual digging.",
    automation: "Tracks faculty profiles, research themes, and lab links without ever fabricating open vacancies.",
    summary: "Dedicated faculty and research-lead intelligence linked to institutional openings.",
    target: "/dashboard/researchers"
  },
  {
    name: "Resume Intelligence",
    icon: ICON.upload(),
    problem: "Re-typing academic details and skills manually across platforms is slow and error-prone.",
    automation: "Parses PDF or text resumes into reviewable structured profile sections while discarding raw text.",
    summary: "Consent-first structured CV parsing with projects, coursework, and publication provenance.",
    target: "/dashboard/profile"
  },
  {
    name: "AI Application Preparation",
    icon: ICON.sparkles(),
    problem: "Tailoring resumes, SOPs, project pitches, and cold emails for each deadline takes days.",
    automation: "Generates versioned, editable, fact-grounded preparation kits only when requested.",
    summary: "9-tool Application Studio + Interview Preparation built on your verified profile.",
    target: "/dashboard/application-studio"
  },
  {
    name: "Application Management",
    icon: ICON.kanban(),
    problem: "Tracking portals, NOCs, follow-up dates, and interview rounds in spreadsheets gets messy.",
    automation: "Connects shortlisted calls to a 6-stage Kanban & list tracker with audit history.",
    summary: "Human-confirmed stage tracking from Interested to Accepted.",
    target: "/dashboard/applications"
  },
  {
    name: "Deadline & Website Monitoring",
    icon: ICON.calendar(),
    problem: "Silent portal edits or moved deadlines go unnoticed until applications close.",
    automation: "Compares page snapshots semantically, flags stale dates, and triggers dashboard reminders.",
    summary: "Proactive portal change alerts and closing-date reminders.",
    target: "/dashboard/notifications"
  }
];

export function renderPublicFeatures(root) {
  const html = `
    <section class="band-paper">
      <div class="container-xl stack-lg">
        <div class="stack-sm" style="max-width:720px;">
          <span class="kicker">Feature Catalogue</span>
          <h1 class="heading-lg">Every stage of research discovery &amp; preparation, unified.</h1>
          <p class="body-lg">Explore how each module in Opportunity Radar solves real student bottlenecks without compromising factual accuracy or user control.</p>
        </div>

        <div class="grid-2">
          ${FEATURE_CATALOGUE.map((f, idx) => `
            <article class="card card-interactive stack-md">
              <div class="row-between">
                <div class="row-wrap">
                  <div style="width:38px; height:38px; border-radius:var(--radius); background:var(--verified-bg); color:var(--on-verified); display:flex; align-items:center; justify-content:center;">
                    ${f.icon}
                  </div>
                  <div>
                    <span class="label-sm-caps">0${idx + 1} · Capability</span>
                    <h2 class="heading-sm">${esc(f.name)}</h2>
                  </div>
                </div>
              </div>

              <p class="body-md" style="color:var(--text);">${esc(f.summary)}</p>

              <div class="card-recessed stack-sm">
                <p class="body-sm"><strong>Problem solved:</strong> ${esc(f.problem)}</p>
                <p class="body-sm"><strong>How automation helps:</strong> ${esc(f.automation)}</p>
              </div>

              <div>
                <button type="button" class="btn btn-secondary btn-xs" data-feature-go="${f.target}">
                  Open in Dashboard ${ICON.arrowRight("sm")}
                </button>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/features", html);
  bindPublicShellEvents(root);
  root.querySelectorAll("[data-feature-go]").forEach(btn => {
    btn.onclick = () => navigate(btn.dataset.featureGo);
  });
}
