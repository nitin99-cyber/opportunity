import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { checkSession, setSignedIn, setOnboardingDone } from "../core/state.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";

export async function renderSignIn(root) {
  const session = await checkSession();

  if (session.authenticated && session.user) {
    const next = sessionStorage.getItem("opp_radar_after_signin") || "/dashboard";
    sessionStorage.removeItem("opp_radar_after_signin");
    return navigate(next);
  }

  const needsSetup = Boolean(session.needsOwnerSetup);

  const html = `
    <section class="band-canvas" style="padding:56px 0 80px;">
      <div class="container-xl" style="display:flex; justify-content:center;">
        <div class="card stack-lg" style="width:min(520px, 100%); box-shadow:var(--shadow-md);">
          ${needsSetup ? `
            <div class="stack-sm">
              <span class="kicker">First-Time Security Setup</span>
              <h1 class="heading-md">Create Owner Account</h1>
              <p class="body-md">Lock down your live workspace. Your account will be linked to all existing local/Supabase data, and no one else can access it without your approval.</p>
            </div>

            <form id="owner-setup-form" class="stack-sm">
              <div class="field">
                <label for="setup-name">Your Name</label>
                <input id="setup-name" type="text" class="input" placeholder="Nitin" required autocomplete="name">
              </div>
              <div class="field">
                <label for="setup-email">Owner Email</label>
                <input id="setup-email" type="email" class="input" placeholder="you@example.com" required autocomplete="email">
              </div>
              <div class="field">
                <label for="setup-password">Password (min 8 characters)</label>
                <input id="setup-password" type="password" class="input" minlength="8" required autocomplete="new-password" placeholder="Choose a strong password">
              </div>
              <div id="setup-error" class="body-sm" style="color:var(--danger, #b91c1c); display:none;"></div>
              <button type="submit" class="btn btn-primary" id="setup-submit-btn">
                Create Owner Account &amp; Sign In ${ICON.arrowRight("sm")}
              </button>
            </form>
          ` : `
            <div class="stack-sm">
              <span class="kicker">Private Workspace</span>
              <h1 class="heading-md">Sign In to Opportunity Radar</h1>
              <p class="body-md">Enter your assigned email and password to access your isolated workspace, saved opportunities, and application pipeline.</p>
            </div>

            <form id="signin-form" class="stack-sm">
              <div class="field">
                <label for="signin-email">Email</label>
                <input id="signin-email" type="email" class="input" placeholder="you@example.com" required autocomplete="email">
              </div>
              <div class="field">
                <label for="signin-password">Password</label>
                <input id="signin-password" type="password" class="input" required autocomplete="current-password" placeholder="Enter your password">
              </div>
              <div id="signin-error" class="body-sm" style="color:var(--danger, #b91c1c); display:none;"></div>
              <button type="submit" class="btn btn-primary" id="signin-submit-btn">
                Sign In ${ICON.arrowRight("sm")}
              </button>
            </form>

            <div style="border-top:1px solid var(--border-subtle); padding-top:18px;" class="stack-sm">
              <div class="stack-xs">
                <span class="label-sm-caps">New User? Request Access</span>
                <p class="body-sm">Submit your email to request separate sign-in credentials from the workspace owner. Each approved user gets their own completely isolated workspace.</p>
              </div>
              <form id="request-access-form" class="stack-sm">
                <div class="field">
                  <label for="req-email">Your Email</label>
                  <input id="req-email" type="email" class="input" placeholder="name@college.edu" required autocomplete="email">
                </div>
                <div class="field">
                  <label for="req-name">Name (optional)</label>
                  <input id="req-name" type="text" class="input" placeholder="Your full name">
                </div>
                <div class="field">
                  <label for="req-note">Note (optional)</label>
                  <input id="req-note" type="text" class="input" placeholder="e.g. Applying for Summer 2027 internships">
                </div>
                <div id="req-feedback" class="body-sm" style="display:none;"></div>
                <button type="submit" class="btn btn-secondary" id="req-submit-btn">
                  Request Credentials
                </button>
              </form>
            </div>
          `}

          <p class="body-sm" style="border-top:1px solid var(--border-subtle); padding-top:12px;">
            Protected by scrypt password hashing, HttpOnly session cookies, and strict per-user workspace isolation.
          </p>
        </div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/signin", html);
  bindPublicShellEvents(root);

  const setupForm = root.querySelector("#owner-setup-form");
  if (setupForm) {
    setupForm.onsubmit = async (e) => {
      e.preventDefault();
      const errEl = root.querySelector("#setup-error");
      const btn = root.querySelector("#setup-submit-btn");
      errEl.style.display = "none";
      btn.disabled = true;
      try {
        const res = await api("/api/auth/setup-owner", {
          method: "POST",
          body: JSON.stringify({
            name: root.querySelector("#setup-name").value.trim(),
            email: root.querySelector("#setup-email").value.trim(),
            password: root.querySelector("#setup-password").value
          })
        });
        setSignedIn(true, res.user);
        setOnboardingDone(true);
        navigate("/dashboard");
      } catch (err) {
        errEl.textContent = err.message || "Could not create owner account.";
        errEl.style.display = "block";
        btn.disabled = false;
      }
    };
  }

  const signinForm = root.querySelector("#signin-form");
  if (signinForm) {
    signinForm.onsubmit = async (e) => {
      e.preventDefault();
      const errEl = root.querySelector("#signin-error");
      const btn = root.querySelector("#signin-submit-btn");
      errEl.style.display = "none";
      btn.disabled = true;
      try {
        const res = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: root.querySelector("#signin-email").value.trim(),
            password: root.querySelector("#signin-password").value
          })
        });
        setSignedIn(true, res.user);
        const next = sessionStorage.getItem("opp_radar_after_signin") || "/dashboard";
        sessionStorage.removeItem("opp_radar_after_signin");
        navigate(next);
      } catch (err) {
        errEl.textContent = err.message || "Sign in failed.";
        errEl.style.display = "block";
        btn.disabled = false;
      }
    };
  }

  const reqForm = root.querySelector("#request-access-form");
  if (reqForm) {
    reqForm.onsubmit = async (e) => {
      e.preventDefault();
      const fb = root.querySelector("#req-feedback");
      const btn = root.querySelector("#req-submit-btn");
      fb.style.display = "none";
      btn.disabled = true;
      try {
        const res = await api("/api/auth/request-access", {
          method: "POST",
          body: JSON.stringify({
            email: root.querySelector("#req-email").value.trim(),
            name: root.querySelector("#req-name").value.trim(),
            note: root.querySelector("#req-note").value.trim()
          })
        });
        fb.style.color = "var(--primary, #005C55)";
        fb.textContent = esc(res.message || "Request sent to owner.");
        fb.style.display = "block";
        reqForm.reset();
      } catch (err) {
        fb.style.color = "var(--danger, #b91c1c)";
        fb.textContent = err.message || "Could not submit request.";
        fb.style.display = "block";
      } finally {
        btn.disabled = false;
      }
    };
  }
}
