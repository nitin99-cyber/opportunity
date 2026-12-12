import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";

export function renderPublicAbout(root) {
  const html = `
    <section class="band-paper">
      <div class="container-xl stack-lg">
        <div class="stack-sm" style="max-width:720px;">
          <span class="kicker">About Opportunity Radar</span>
          <h1 class="heading-lg">Built to make research opportunities accessible, verifiable, and calm to prepare for.</h1>
          <p class="body-lg">Opportunity Radar bridges the gap between scattered academic announcements and focused student preparation—without hiding evidence or automating away human judgment.</p>
        </div>

        <div class="grid-2">
          <article class="card stack-sm">
            <h2 class="heading-sm">Vision &amp; Mission</h2>
            <p class="body-md">Students across engineering and science programmes spend dozens of hours hunting through fragmented university pages only to discover expired dates, unclear CGPA rules, or missing funding terms.</p>
            <p class="body-md">Our mission is to automate the repetitive collection, verification, and structural analysis so students can focus on real projects, faculty alignment, and thoughtful applications.</p>
          </article>

          <article class="card stack-sm">
            <h2 class="heading-sm">High-Level Architecture</h2>
            <p class="body-md">Built on Node.js, Express, and SQLite with SSRF-protected web fetching, SHA-256 snapshot diffing, multi-provider AI extraction with deterministic offline fallbacks, and structured resume provenance.</p>
            <p class="body-md">All public index records remain cleanly separated from your personal academic calibration inside <strong>My Opportunity Radar</strong>.</p>
          </article>

          <article class="card stack-sm">
            <h2 class="heading-sm">Who Benefits</h2>
            <p class="body-md">Undergraduate and early-career researchers targeting summer/winter research internships, funded fellowships (CERN, ETH, MIT, DAAD), national laboratories (DRDO, ISRO, CSIR, C-DAC), and IIT/NIT/IIIT faculty labs.</p>
          </article>

          <article class="card stack-sm">
            <h2 class="heading-sm">Transparency &amp; User Control</h2>
            <p class="body-md">Opportunity Radar never fabricates deadlines, funding coverage, or candidate projects; never stores raw resume files by default; and never submits applications or sends professor emails automatically.</p>
          </article>
        </div>

        <div class="row-wrap">
          <button type="button" class="btn btn-primary" id="about-get-started">Get Started ${ICON.arrowRight("sm")}</button>
          <button type="button" class="btn btn-secondary" id="about-features">View All Features</button>
        </div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/about", html);
  bindPublicShellEvents(root);
  root.querySelector("#about-get-started").onclick = () => navigate("/get-started");
  root.querySelector("#about-features").onclick = () => navigate("/features");
}
