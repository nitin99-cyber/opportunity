import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { state } from "../core/state.js";

export function renderPublicShell(activePath, contentHtml) {
  const navItems = [
    { path: "/", label: "Home" },
    { path: "/explore", label: "Explore Opportunities" },
    { path: "/features", label: "Features" },
    { path: "/how-it-works", label: "How It Works" },
    { path: "/about", label: "About" }
  ];

  return `
    <div class="public-shell">
      <header class="public-header">
        <div class="public-header-inner">
          <a href="#/" class="brand-link" data-nav="/">
            <span class="brand-mark">${ICON.radar()}</span>
            <span class="brand-name">OpportunityRadar</span>
          </a>

          <nav class="public-nav" aria-label="Public navigation">
            ${navItems.map(n => `
              <a href="#${n.path}" class="public-nav-link ${activePath === n.path ? "active" : ""}" data-nav="${n.path}">${n.label}</a>
            `).join("")}
          </nav>

          <div class="public-auth-actions">
            ${state.signedIn ? `
              <button type="button" class="btn btn-primary btn-sm" id="pub-open-dash">My Opportunity Radar ${ICON.arrowRight("sm")}</button>
            ` : `
              <button type="button" class="btn btn-secondary btn-sm" id="pub-signin-btn">Sign In</button>
              <button type="button" class="btn btn-primary btn-sm" id="pub-start-btn">Get Started</button>
            `}
            <button type="button" class="icon-btn mobile-toggle-btn" id="pub-mobile-toggle" aria-label="Toggle navigation">${ICON.menu()}</button>
          </div>
        </div>
        <div class="public-mobile-drawer hidden" id="pub-mobile-drawer">
          ${navItems.map(n => `<a href="#${n.path}" class="public-nav-link ${activePath === n.path ? "active" : ""}" data-nav="${n.path}">${n.label}</a>`).join("")}
          <div class="row-wrap" style="padding-top:8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="pub-mob-signin">Sign In</button>
            <button type="button" class="btn btn-primary btn-sm" id="pub-mob-start">Get Started</button>
          </div>
        </div>
      </header>

      <main style="flex:1;">${contentHtml}</main>

      <footer class="public-footer">
        <div class="container-xl">
          <div class="footer-grid">
            <div class="stack-sm">
              <div class="brand-link">
                <span class="brand-mark">${ICON.radar()}</span>
                <span class="brand-name">OpportunityRadar</span>
              </div>
              <p class="body-sm" style="max-width:320px;">
                Intelligent web automation for global internship and research discovery, verification, funding analysis, and human-controlled preparation.
              </p>
            </div>
            <div class="footer-col">
              <h4>Platform</h4>
              <ul>
                <li><a href="#/">Home</a></li>
                <li><a href="#/explore">Explore Opportunities</a></li>
                <li><a href="#/features">Features</a></li>
                <li><a href="#/how-it-works">How It Works</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Workspace</h4>
              <ul>
                <li><a href="#/signin">Sign In</a></li>
                <li><a href="#/get-started">Get Started</a></li>
                <li><a href="#/dashboard">My Opportunity Radar</a></li>
                <li><a href="#/dashboard/application-studio">Application Studio</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Principles</h4>
              <ul>
                <li><a href="#/about">About &amp; Architecture</a></li>
                <li><a href="#/how-it-works">Evidence Verification</a></li>
                <li><a href="#/features">Human-Controlled Submissions</a></li>
              </ul>
            </div>
          </div>
          <div class="row-between" style="padding-top:24px;">
            <span class="body-sm">© 2026 OpportunityRadar · Evidence-backed academic &amp; research automation</span>
            <span class="badge-mono body-sm">Zero automatic submissions · Official source citations</span>
          </div>
        </div>
      </footer>
    </div>
  `;
}

export function bindPublicShellEvents(root) {
  root.querySelectorAll("[data-nav]").forEach(el => {
    el.onclick = e => {
      e.preventDefault();
      navigate(el.getAttribute("data-nav"));
    };
  });
  const openDash = root.querySelector("#pub-open-dash");
  if (openDash) openDash.onclick = () => navigate("/dashboard");

  const signIn = root.querySelector("#pub-signin-btn");
  if (signIn) signIn.onclick = () => navigate("/signin");

  const start = root.querySelector("#pub-start-btn");
  if (start) start.onclick = () => navigate("/get-started");

  const mobSignIn = root.querySelector("#pub-mob-signin");
  if (mobSignIn) mobSignIn.onclick = () => navigate("/signin");

  const mobStart = root.querySelector("#pub-mob-start");
  if (mobStart) mobStart.onclick = () => navigate("/get-started");

  const mobToggle = root.querySelector("#pub-mobile-toggle");
  const mobDrawer = root.querySelector("#pub-mobile-drawer");
  if (mobToggle && mobDrawer) {
    mobToggle.onclick = () => mobDrawer.classList.toggle("hidden");
  }
}
