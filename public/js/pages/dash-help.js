import { navigate } from "../core/router.js";
import { renderDashboardShell, bindDashboardShellEvents } from "../components/dashboard-shell.js";

export function renderDashHelp(root) {
  const html = `
    <section class="page-intro animate-reveal">
      <div class="stack-sm">
        <span class="kicker">Documentation</span>
        <h1 class="heading-lg">Help &amp; Support</h1>
        <p class="body-md">Quick guide to how matching, verification, funding classification, and user control work in My Opportunity Radar.</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="help-how-btn">Public Architecture Overview</button>
    </section>

    <div class="grid-2">
      <article class="card stack-sm">
        <h2 class="heading-sm">Why are Eligibility and Relevance separate?</h2>
        <p class="body-md">A high skill or topic match never guarantees you meet degree, academic year, or nationality restrictions. Opportunity Radar keeps them strictly separate so ineligible calls are never disguised.</p>
      </article>
      <article class="card stack-sm">
        <h2 class="heading-sm">How is "Fully Funded" verified?</h2>
        <p class="body-md">A monthly stipend alone is labeled <em>Stipend Only</em>. <em>Fully Funded</em> requires verified coverage for stipend/living plus housing or travel/tuition.</p>
      </article>
      <article class="card stack-sm">
        <h2 class="heading-sm">Does Opportunity Radar store my resume PDF?</h2>
        <p class="body-md">No. Raw resume files and text are discarded after extraction. Only the structured fields you review and confirm are saved, and you can delete or export them anytime in My Profile → Privacy.</p>
      </article>
      <article class="card stack-sm">
        <h2 class="heading-sm">Does the system submit applications or email professors?</h2>
        <p class="body-md">Never. Application Studio creates editable drafts and checklists; marking an application as <em>Applied</em> requires your explicit confirmation.</p>
      </article>
    </div>
  `;

  root.innerHTML = renderDashboardShell("/dashboard/help", html);
  bindDashboardShellEvents(root);
  root.querySelector("#help-how-btn").onclick = () => navigate("/how-it-works");
}
