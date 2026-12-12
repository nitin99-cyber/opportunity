import { api } from "../core/api.js";
import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";
import { navigate } from "../core/router.js";
import { setSignedIn, setOnboardingDone } from "../core/state.js";
import { renderPublicShell, bindPublicShellEvents } from "../components/public-nav.js";

export async function renderSignIn(root) {
  let profile = null;
  try {
    profile = await api("/api/profile");
  } catch {}

  const html = `
    <section class="band-canvas" style="padding:72px 0;">
      <div class="container-xl" style="display:flex; justify-content:center;">
        <div class="card stack-lg" style="width:min(520px, 100%); box-shadow:var(--shadow-md);">
          <div class="stack-sm">
            <span class="kicker">My Opportunity Radar</span>
            <h1 class="heading-md">Enter Your Personal Workspace</h1>
            <p class="body-md">Access your personalized match calibration, saved opportunities, application pipeline, and AI Application Studio.</p>
          </div>

          ${profile ? `
            <div class="card-recessed stack-sm">
              <span class="label-sm-caps">Local Workspace Profile Detected</span>
              <p class="body-md" style="color:var(--text);"><strong>${esc(profile.name)}</strong> · ${esc(profile.degree)} ${esc(profile.branch)}</p>
              <p class="body-sm">${esc(profile.institution)} · Target: ${esc(profile.target_season || "Summer 2027")}</p>
            </div>
          ` : ""}

          <div class="stack-sm">
            <button type="button" class="btn btn-primary" id="signin-enter-btn">
              Continue to My Opportunity Radar ${ICON.arrowRight("sm")}
            </button>
            <button type="button" class="btn btn-secondary" id="signin-onboard-btn">
              Run 7-Step Profile Setup
            </button>
          </div>

          <p class="body-sm" style="border-top:1px solid var(--border-subtle); padding-top:14px;">
            Running in local privacy-first workspace mode. Your resume text is discarded after structured review, and no applications are submitted without your confirmation.
          </p>
        </div>
      </div>
    </section>
  `;

  root.innerHTML = renderPublicShell("/signin", html);
  bindPublicShellEvents(root);

  root.querySelector("#signin-enter-btn").onclick = () => {
    setSignedIn(true);
    setOnboardingDone(true);
    const next = sessionStorage.getItem("opp_radar_after_signin") || "/dashboard";
    sessionStorage.removeItem("opp_radar_after_signin");
    navigate(next);
  };
  root.querySelector("#signin-onboard-btn").onclick = () => {
    setSignedIn(true);
    navigate("/onboarding");
  };
}
