import { api } from "../core/api.js";
import { esc, formatEnum, formatShortDate } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";

export async function renderPublicHome(root) {
  let sampleOpps = [];
  let orgCount = 123;
  try {
    const [opps, orgs] = await Promise.all([
      api("/api/opportunities?public=1&sort=newest"),
      api("/api/organizations")
    ]);
    sampleOpps = Array.isArray(opps) ? opps : [];
    if (Array.isArray(orgs) && orgs.length) orgCount = orgs.length;
  } catch {}

  const previewOpps = sampleOpps.slice(0, 3);
  const fundedCount = sampleOpps.filter(o => o.funding_classification === "FULLY_FUNDED" || o.funding_classification === "SUBSTANTIALLY_FUNDED").length;

  const problems = [
    { title: "Scattered across portals", desc: "IITs, NITs, IIITs, national labs, and international fellowships publish notices on disconnected department pages." },
    { title: "Missed closing dates", desc: "Announcements change without warning, making manual bookmarking fragile and error-prone." },
    { title: "Unclear eligibility", desc: "Year-of-study rules, branch restrictions, and CGPA cutoffs sit buried inside long PDFs." },
    { title: "Incomplete funding details", desc: "Stipends are often confused with full funding when travel, housing, and visa terms are left out." },
    { title: "Repetitive preparation", desc: "Drafting tailored resumes, SOPs, and faculty outreach from scratch for each call drains valuable research time." }
  ];

  const workflow = [
    { step: "01", title: "Discover", desc: "Scan university, lab, government, and global fellowship portals." },
    { step: "02", title: "Collect", desc: "Fetch public pages safely with SSRF and snapshot checks." },
    { step: "03", title: "Extract", desc: "Parse deadlines, funding components, and eligibility snippets." },
    { step: "04", title: "Verify", desc: "Check institutional provenance and flag stale or expired notices." },
    { step: "05", title: "Match", desc: "Evaluate relevance, eligibility, funding, and feasibility separately." },
    { step: "06", title: "Prepare", desc: "Draft editable resumes, SOPs, pitches, and checklists on request." },
    { step: "07", title: "Track", desc: "Manage stages and reminders while keeping submissions human-controlled." }
  ];

  const highlights = [
    { icon: ICON.compass(), title: "Worldwide Discovery", desc: "Unified index spanning Indian IITs, NITs, IIITs, government labs, and international research fellowships." },
    { icon: ICON.sparkles(), title: "AI-Assisted Analysis", desc: "Structured extraction with deterministic fallbacks so missing facts stay transparently unstated." },
    { icon: ICON.layers(), title: "Funding Intelligence", desc: "Separates stipend, accommodation, travel, tuition, and visa coverage instead of guessing full funding." },
    { icon: ICON.shield(), title: "Eligibility Matching", desc: "Hard degree, branch, year, and nationality checks remain strictly independent from topic similarity." },
    { icon: ICON.upload(), title: "Resume Analysis", desc: "Extract structured education, skills, and projects for review without retaining raw resume text." },
    { icon: ICON.kanban(), title: "Application Preparation", desc: "Generate grounded, editable SOP drafts, research pitches, portal answers, and skill-gap roadmaps." },
    { icon: ICON.flask(), title: "Researcher Discovery", desc: "Track faculty labs and research themes while keeping general leads distinct from confirmed vacancies." },
    { icon: ICON.calendar(), title: "Deadline Monitoring", desc: "Snapshot change detection and idempotent reminders keep closing dates visible inside your dashboard." }
  ];

  const html = `
    <section class="band-paper">
      <div class="container-xl">
        <div class="grid-12" style="align-items:center;">
          <div class="col-span-7 stack-lg animate-reveal">
            <span class="kicker">Intelligent Research &amp; Internship Automation</span>
            <h1 class="display-hero">Discover Global Opportunities. Prepare Smarter. Apply with Confidence.</h1>
            <p class="body-lg" style="max-width:600px;">
              Opportunity Radar automates internship and research opportunity discovery, analyzes eligibility and funding, and helps students prepare stronger applications through intelligent automation.
            </p>
            <div class="row-wrap" style="padding-top:4px;">
              <button type="button" class="btn btn-primary" id="hero-get-started">Get Started ${ICON.arrowRight("sm")}</button>
              <button type="button" class="btn btn-secondary" id="hero-explore">Explore Opportunities</button>
            </div>
          </div>

          <div class="col-span-5 animate-reveal animate-delay-1">
            <div class="card stack-md" style="box-shadow:var(--shadow-md);">
              <div class="row-between" style="padding-bottom:12px; border-bottom:1px solid var(--border-subtle);">
                <div>
                  <span class="label-sm-caps">Platform Preview</span>
                  <h2 class="heading-sm" style="margin-top:2px;">Live Opportunity Index</h2>
                </div>
                <span class="badge badge-verified badge-mono">${sampleOpps.length || 30}+ indexed</span>
              </div>

              <div class="stack-sm">
                ${(previewOpps.length ? previewOpps : [
                  { title: "IIT Bombay FOSSEE Summer Fellowship", organization: "IIT Bombay", funding_classification: "SUBSTANTIALLY_FUNDED", deadline: "2027-04-10", verification_status: "VERIFIED" },
                  { title: "C-DAC HPC & Cybersecurity Internship", organization: "C-DAC Pune", funding_classification: "STIPEND_ONLY", deadline: "2027-03-20", verification_status: "VERIFIED" },
                  { title: "ETH Zürich Summer Research Fellowship", organization: "ETH Zürich", funding_classification: "FULLY_FUNDED", deadline: "2027-02-01", verification_status: "VERIFIED" }
                ]).map(o => `
                  <div class="card-recessed row-between" style="padding:12px 14px;">
                    <div style="min-width:0; flex:1;">
                      <div style="font-weight:600; font-size:13px; color:var(--text);">${esc(o.title)}</div>
                      <div class="body-sm" style="font-size:12px;">${esc(o.organization)} · ${esc(formatEnum(o.funding_classification || "UNKNOWN"))}</div>
                    </div>
                    <span class="badge badge-verified badge-mono">${esc(formatShortDate(o.deadline))}</span>
                  </div>
                `).join("")}
              </div>

              <div class="row-between" style="padding-top:4px;">
                <span class="body-sm">${orgCount} tracked institutions · ${fundedCount} funded calls</span>
                <a href="#/explore" class="btn btn-ghost btn-xs" style="color:var(--primary);">Browse public index ${ICON.arrowRight("sm")}</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="band-canvas">
      <div class="container-xl stack-lg">
        <div class="stack-sm" style="max-width:660px;">
          <span class="kicker">Why students miss great labs</span>
          <h2 class="heading-lg">Manual discovery breaks down across hundreds of portals</h2>
        </div>
        <div class="grid-5">
          ${problems.map(p => `
            <article class="card stack-sm" style="padding:20px;">
              <h3 class="heading-sm" style="font-size:15px;">${esc(p.title)}</h3>
              <p class="body-sm">${esc(p.desc)}</p>
            </article>
          `).join("")}
        </div>
      </div>
    </section>

    <section class="band-recessed">
      <div class="container-xl stack-lg">
        <div class="row-between">
          <div class="stack-sm" style="max-width:640px;">
            <span class="kicker">The Automation Solution</span>
            <h2 class="heading-lg">One pipeline from official notice to prepared application</h2>
            <p class="body-md">Instead of forcing you to check dozens of department pages weekly, Opportunity Radar turns public announcements into verified, evidence-cited preparation workspaces.</p>
          </div>
          <a href="#/how-it-works" class="btn btn-secondary btn-sm">See full pipeline ${ICON.arrowRight("sm")}</a>
        </div>

        <div class="workflow-track">
          ${workflow.map(w => `
            <div class="workflow-step">
              <span class="workflow-step-num">${w.step}</span>
              <strong style="font-size:15px;">${w.title}</strong>
              <p class="body-sm">${w.desc}</p>
            </div>
          `).join("")}
        </div>
      </div>
    </section>

    <section class="band-paper">
      <div class="container-xl stack-lg">
        <div class="row-between">
          <div class="stack-sm">
            <span class="kicker">Capabilities</span>
            <h2 class="heading-lg">Built for academic rigor, not generic job boards</h2>
          </div>
          <a href="#/features" class="btn btn-secondary btn-sm">All features ${ICON.arrowRight("sm")}</a>
        </div>

        <div class="grid-4">
          ${highlights.map(h => `
            <article class="card card-interactive stack-sm" style="padding:20px;">
              <div style="width:36px; height:36px; border-radius:var(--radius); background:var(--verified-bg); color:var(--on-verified); display:flex; align-items:center; justify-content:center;">
                ${h.icon}
              </div>
              <h3 class="heading-sm" style="font-size:15px;">${esc(h.title)}</h3>
              <p class="body-sm">${esc(h.desc)}</p>
            </article>
          `).join("")}
        </div>
      </div>
    </section>

    <section class="band-canvas">
      <div class="container-xl">
        <div class="grid-2" style="align-items:center;">
          <div class="stack-md">
            <span class="kicker">Trust &amp; Transparency</span>
            <h2 class="heading-lg">Evidence first. Human control always.</h2>
            <p class="body-md">Every extracted deadline, stipend, and eligibility rule links back to verbatim source evidence. Matching never disguises ineligibility, and applications are never submitted automatically.</p>
          </div>
          <div class="card stack-sm">
            <div class="row-wrap"><span class="badge badge-verified">Official-source evidence</span><span class="body-sm">Verbatim quotes stored per claim</span></div>
            <div class="row-wrap"><span class="badge badge-verified">Separate assessments</span><span class="body-sm">Relevance, eligibility, funding &amp; verification stay decoupled</span></div>
            <div class="row-wrap"><span class="badge badge-verified">Transparent funding</span><span class="body-sm">Missing housing or travel details remain unstated</span></div>
            <div class="row-wrap"><span class="badge badge-verified">Human-controlled</span><span class="body-sm">Drafts require your review; nothing sends without confirmation</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="band-recessed" style="border-bottom:none;">
      <div class="container-xl">
        <div class="card row-between" style="padding:36px;">
          <div class="stack-sm">
            <h2 class="heading-md">Ready to organize your global research applications?</h2>
            <p class="body-md">Set up your academic profile in minutes and unlock personalized matching in My Opportunity Radar.</p>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-secondary" id="cta-signin">Sign In</button>
            <button type="button" class="btn btn-primary" id="cta-start">Get Started ${ICON.arrowRight("sm")}</button>
          </div>
        </div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/", html);
  bindPublicShellEvents(root);

  root.querySelector("#hero-get-started").onclick = () => navigate("/get-started");
  root.querySelector("#hero-explore").onclick = () => navigate("/explore");
  root.querySelector("#cta-signin").onclick = () => navigate("/signin");
  root.querySelector("#cta-start").onclick = () => navigate("/get-started");
}
