/**
 * Opt-In Personalized Email Notification & Digest Service (Nodemailer)
 * Strict Privacy & Autonomy Rules:
 * - Dashboard-only notifications remain the default (email_notifications_enabled = 0).
 * - Never sends unsolicited emails to professors, recruiters, startups, or portals.
 * - Sends ONLY personalized digests & deadline alerts to the user's own opt-in verified email.
 * - Deduplicates via notification_logs so periodic jobs never cause alert storms.
 */

const nodemailer = require("nodemailer");
const { calculateMatchScore } = require("./matcher");
const { getCurrentWeekKey, getWeeklyOutreachSummary } = require("./outreach");

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createTransport() {
  if (!isSmtpConfigured()) return null;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

function isValidEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function escHtml(str = "") {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Sends a single opt-in notification email cleanly, logging delivery status and enforcing deduplication.
 */
async function sendOptInNotification(db, {
  recipientEmail,
  notificationType = "DEADLINE_ALERT",
  referenceKey,
  subject,
  text,
  html,
  transportOverride = null
}) {
  const email = String(recipientEmail || "").trim();
  if (!isValidEmail(email)) {
    return { sent: false, reason: "INVALID_RECIPIENT_EMAIL" };
  }

  // Deduplication check
  if (db && referenceKey) {
    const existing = db.prepare(`
      SELECT id FROM notification_logs
      WHERE recipient_email = ? AND notification_type = ? AND reference_key = ? AND status = 'SENT'
    `).get(email, notificationType, String(referenceKey));
    if (existing) {
      return { sent: false, reason: "ALREADY_SENT_DEDUP" };
    }
  }

  const transport = transportOverride || createTransport();
  if (!transport) {
    return { sent: false, reason: "SMTP_NOT_CONFIGURED" };
  }

  const from = process.env.MAIL_FROM || process.env.SMTP_USER || "Opportunity Radar <no-reply@opportunity-radar.local>";
  try {
    const info = await transport.sendMail({
      from,
      to: email,
      subject,
      text,
      html: html || `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;">${escHtml(text)}</pre>`
    });

    if (db && referenceKey) {
      db.prepare(`
        INSERT INTO notification_logs (recipient_email, notification_type, reference_key, status)
        VALUES (?, ?, ?, 'SENT')
        ON CONFLICT(recipient_email, notification_type, reference_key) DO UPDATE SET status='SENT', sent_at=CURRENT_TIMESTAMP
      `).run(email, notificationType, String(referenceKey));
    }
    return { sent: true, messageId: info?.messageId || "sent" };
  } catch (err) {
    if (db && referenceKey) {
      db.prepare(`
        INSERT INTO notification_logs (recipient_email, notification_type, reference_key, status, error_message)
        VALUES (?, ?, ?, 'FAILED', ?)
        ON CONFLICT(recipient_email, notification_type, reference_key) DO UPDATE SET status='FAILED', error_message=excluded.error_message
      `).run(email, notificationType, String(referenceKey), err.message);
    }
    return { sent: false, reason: err.message };
  }
}

/**
 * Checks candidate opt-in preference and delivers pending deadline reminder emails without duplicates.
 */
async function dispatchDeadlineAlerts(db, { transportOverride = null } = {}) {
  const profile = db.prepare("SELECT email, email_notifications_enabled, name FROM profile WHERE id=1").get();
  if (!profile || !profile.email_notifications_enabled || !profile.email) {
    return { dispatched: 0, skipped: true, reason: "DASHBOARD_ONLY_DEFAULT_OR_NO_EMAIL" };
  }

  const reminders = db.prepare(`
    SELECT * FROM reminders
    WHERE is_dismissed = 0 AND reminder_type IN ('DEADLINE', 'FOLLOW_UP')
    ORDER BY due_date ASC
    LIMIT 10
  `).all();

  if (reminders.length === 0) {
    return { dispatched: 0, skipped: true, reason: "NO_ACTIVE_REMINDERS" };
  }

  const today = new Date().toISOString().split("T")[0];
  const refKey = `digest-${today}-${reminders.map(r => r.id).join(",")}`;
  const lines = reminders.map(r => `- [${r.due_date}] ${r.title} (${r.reminder_type})`);
  const text = [
    `Hello ${profile.name || "Researcher"},`,
    ``,
    `Here are your upcoming Opportunity Radar deadline & follow-up reminders:`,
    ...lines,
    ``,
    `You can disable email digests anytime under Notifications or Settings.`,
    `Opportunity Radar never submits applications or contacts portals on your behalf.`
  ].join("\n");

  const res = await sendOptInNotification(db, {
    recipientEmail: profile.email,
    notificationType: "DEADLINE_DIGEST",
    referenceKey: refKey,
    subject: `Opportunity Radar: ${reminders.length} Upcoming Deadline Reminder(s)`,
    text,
    transportOverride
  });

  return { dispatched: res.sent ? 1 : 0, count: reminders.length, ...res };
}

/**
 * Builds a personalized digest tailored to the candidate's resume, preferences,
 * top high-fit internships (MNCs, Startups, Research), deadlines, and weekly 10-startup outreach progress.
 */
function buildPersonalizedDigest(db) {
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const minScore = Number(profile.email_min_match_score ?? 60);
  const includeOutreach = profile.email_include_outreach !== 0;
  const includeDeadlines = profile.email_include_deadlines !== 0;
  const typePref = String(profile.target_company_types || "ALL").toUpperCase();

  let opps = db.prepare(`
    SELECT * FROM opportunities
    WHERE (ignored IS NULL OR ignored = 0)
      AND application_status NOT IN ('CLOSED', 'CANCELLED')
    ORDER BY id DESC
  `).all();

  if (typePref === "TECH_MNC") {
    opps = opps.filter(o => o.institution_type === "COMPANY");
  } else if (typePref === "STARTUP") {
    opps = opps.filter(o => o.institution_type === "STARTUP");
  } else if (typePref === "ACADEMIC") {
    opps = opps.filter(o => ["IIT", "NIT", "IIIT", "GOV_RESEARCH", "INTL_UNIV", "INTL_RESEARCH"].includes(o.institution_type));
  }

  const scored = opps.map(opp => {
    const m = calculateMatchScore(profile, opp);
    return {
      id: opp.id,
      title: opp.title,
      organization: opp.organization,
      institution_type: opp.institution_type,
      location: opp.location || opp.country || "India",
      work_mode: opp.work_mode || "ON_SITE",
      stipend_amount: opp.stipend_amount || "",
      deadline: opp.deadline || "",
      official_url: opp.official_url || opp.application_url || "",
      match_score: m.score,
      eligibility_status: m.eligibility.status,
      matched_skills: (m.matched_skills || []).slice(0, 4)
    };
  })
    .filter(o => o.match_score >= minScore && o.eligibility_status !== "INELIGIBLE")
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, 7);

  const reminders = includeDeadlines
    ? db.prepare(`
        SELECT * FROM reminders
        WHERE is_dismissed = 0 AND reminder_type IN ('DEADLINE', 'FOLLOW_UP')
        ORDER BY due_date ASC
        LIMIT 6
      `).all()
    : [];

  const outreachSummary = includeOutreach ? getWeeklyOutreachSummary(db) : null;
  const queuedStartups = outreachSummary
    ? outreachSummary.targets.filter(t => ["QUEUED", "DRAFTED"].includes(t.status)).slice(0, 5)
    : [];

  const weekKey = getCurrentWeekKey(profile.timezone || "Asia/Kolkata");
  const subject = `Opportunity Radar (${weekKey}): ${scored.length} Personalized Matches` +
    (outreachSummary ? ` · ${outreachSummary.sentCount}/${outreachSummary.goal} Startups Reached` : "");

  const textParts = [
    `Hello ${profile.name || "Builder"},`,
    ``,
    `Here is your personalized Opportunity Radar update (${weekKey}) tailored to your resume (${profile.degree || "B.Tech"} ${profile.branch || ""}) and preferences:`
  ];

  if (scored.length > 0) {
    textParts.push(``, `TOP PERSONALIZED OPPORTUNITIES (Match >= ${minScore}%):`);
    for (const o of scored) {
      textParts.push(`- [${o.match_score}% Fit] ${o.title} — ${o.organization} (${o.location}${o.stipend_amount ? `, ${o.stipend_amount}` : ""})${o.deadline ? ` | Deadline: ${o.deadline}` : ""}${o.official_url ? ` | ${o.official_url}` : ""}`);
    }
  } else {
    textParts.push(``, `No opportunities scored above ${minScore}% yet — run a Discovery Sweep in Explorer to fetch fresh MNC, Startup & Research roles.`);
  }

  if (outreachSummary) {
    textParts.push(``, `WEEKLY STARTUP OUTREACH (${outreachSummary.weekKey}): ${outreachSummary.sentCount} / ${outreachSummary.goal} sent (${outreachSummary.remaining} remaining)`);
    for (const t of queuedStartups) {
      textParts.push(`- [${t.match_score}% Fit] ${t.company_name} (${t.sector}) — ${t.contact_role}${t.website ? ` | ${t.website}` : ""}`);
    }
  }

  if (reminders.length > 0) {
    textParts.push(``, `UPCOMING DEADLINES & FOLLOW-UPS:`);
    for (const r of reminders) {
      textParts.push(`- [${r.due_date}] ${r.title}`);
    }
  }

  textParts.push(``, `Manage your digest frequency, min match threshold, or pause emails anytime in Settings -> Notification Preferences.`);

  const html = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:640px;margin:0 auto;padding:20px;background:#F7FAF8;color:#181C1C;">
      <div style="background:#FFFFFF;border:1px solid #BDC9C6;border-radius:12px;padding:24px;">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#005C55;font-weight:700;">Opportunity Radar · Personalized Digest (${escHtml(weekKey)})</div>
        <h2 style="margin:6px 0 12px;font-size:20px;">Hi ${escHtml(profile.name || "Builder")}, here's your tailored update</h2>
        <p style="font-size:14px;color:#3E4947;margin:0 0 18px;">
          Matched against your profile (<strong>${escHtml(profile.degree || "B.Tech")} ${escHtml(profile.branch || "")}</strong> · Target: ${escHtml(profile.target_season || "Summer 2027")}).
        </p>

        ${scored.length ? `
          <h3 style="font-size:15px;margin:18px 0 10px;border-bottom:1px solid #E5E9E7;padding-bottom:6px;">Top Personalized Opportunities (${scored.length})</h3>
          ${scored.map(o => `
            <div style="padding:10px 12px;margin-bottom:8px;background:#F1F4F3;border-radius:8px;">
              <div style="font-size:14px;font-weight:600;">
                <span style="display:inline-block;background:#D6F8F2;color:#003733;padding:2px 7px;border-radius:999px;font-size:12px;margin-right:6px;">${o.match_score}% Fit</span>
                ${escHtml(o.title)}
              </div>
              <div style="font-size:13px;color:#3E4947;margin-top:4px;">
                <strong>${escHtml(o.organization)}</strong> · ${escHtml(o.location)} · ${escHtml(o.work_mode)}${o.stipend_amount ? ` · ${escHtml(o.stipend_amount)}` : ""}${o.deadline ? ` · Deadline: <strong>${escHtml(o.deadline)}</strong>` : ""}
              </div>
              ${o.matched_skills.length ? `<div style="font-size:12px;color:#6E7977;margin-top:3px;">Matched skills: ${escHtml(o.matched_skills.join(", "))}</div>` : ""}
              ${o.official_url ? `<div style="margin-top:6px;"><a href="${escHtml(o.official_url)}" style="font-size:12px;color:#005C55;font-weight:600;text-decoration:none;">Open Official Portal →</a></div>` : ""}
            </div>
          `).join("")}
        ` : `<p style="font-size:13px;color:#6E7977;">No matches above ${minScore}% right now. Run a personalized discovery sweep from your mobile or laptop.</p>`}

        ${outreachSummary ? `
          <h3 style="font-size:15px;margin:20px 0 10px;border-bottom:1px solid #E5E9E7;padding-bottom:6px;">Weekly Startup Outreach (${outreachSummary.sentCount} / ${outreachSummary.goal} sent)</h3>
          <p style="font-size:13px;color:#3E4947;margin:0 0 10px;">
            ${outreachSummary.remaining > 0 ? `<strong>${outreachSummary.remaining}</strong> startup(s) remaining for your ${escHtml(outreachSummary.weekKey)} goal.` : `Goal achieved for ${escHtml(outreachSummary.weekKey)}!`}
          </p>
          ${queuedStartups.map(t => `
            <div style="padding:8px 12px;margin-bottom:6px;background:#F1F4F3;border-radius:8px;font-size:13px;">
              <strong>${escHtml(t.company_name)}</strong> (${t.match_score}% Fit) — ${escHtml(t.sector)}
            </div>
          `).join("")}
        ` : ""}

        ${reminders.length ? `
          <h3 style="font-size:15px;margin:20px 0 10px;border-bottom:1px solid #E5E9E7;padding-bottom:6px;">Deadlines &amp; Follow-Ups (${reminders.length})</h3>
          <ul style="padding-left:18px;margin:0;font-size:13px;color:#3E4947;">
            ${reminders.map(r => `<li style="margin-bottom:4px;"><strong>${escHtml(r.due_date)}</strong> — ${escHtml(r.title)}</li>`).join("")}
          </ul>
        ` : ""}

        <p style="font-size:11px;color:#6E7977;margin:20px 0 0;border-top:1px solid #E5E9E7;padding-top:12px;">
          Sent because you opted in to personalized Opportunity Radar email updates. Drafts are never sent to external recruiters or startups automatically.
        </p>
      </div>
    </div>
  `;

  return {
    subject,
    text: textParts.join("\n"),
    html,
    weekKey,
    topMatches: scored,
    reminders,
    outreach: outreachSummary ? {
      weekKey: outreachSummary.weekKey,
      goal: outreachSummary.goal,
      sentCount: outreachSummary.sentCount,
      remaining: outreachSummary.remaining,
      queuedStartups
    } : null
  };
}

/**
 * Dispatches the personalized email digest when opted in, respecting DAILY / WEEKLY deduplication.
 */
async function dispatchPersonalizedDigest(db, { force = false, transportOverride = null } = {}) {
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get();
  if (!profile || !profile.email_notifications_enabled || !profile.email) {
    return { dispatched: 0, skipped: true, reason: "DASHBOARD_ONLY_DEFAULT_OR_NO_EMAIL" };
  }

  const freq = String(profile.email_digest_frequency || "WEEKLY").toUpperCase();
  if (!force && freq === "OFF") {
    return { dispatched: 0, skipped: true, reason: "DIGEST_FREQUENCY_OFF" };
  }

  const digest = buildPersonalizedDigest(db);
  const today = new Date().toISOString().split("T")[0];
  const refKey = force
    ? `manual-personalized-${Date.now()}`
    : (freq === "DAILY" ? `daily-${today}` : `weekly-${digest.weekKey}`);

  const res = await sendOptInNotification(db, {
    recipientEmail: profile.email,
    notificationType: "PERSONALIZED_DIGEST",
    referenceKey: refKey,
    subject: digest.subject,
    text: digest.text,
    html: digest.html,
    transportOverride
  });

  return {
    dispatched: res.sent ? 1 : 0,
    matchesCount: digest.topMatches.length,
    remindersCount: digest.reminders.length,
    frequency: freq,
    ...res
  };
}

/**
 * Alerts the workspace owner by email whenever a new user requests sign-in access.
 * Uses notification_logs deduplication and never requires digest opt-in.
 */
async function sendAccessRequestAlert(db, {
  requesterEmail,
  requesterName = "",
  note = "",
  requestId = null,
  ownerEmail,
  ownerName = "Workspace Owner",
  appUrl = "",
  isReopened = false,
  referenceKey = "",
  transportOverride = null
}) {
  const cleanRequester = String(requesterEmail || "").trim();
  const cleanOwner = String(ownerEmail || "").trim();
  if (!isValidEmail(cleanOwner)) {
    return { sent: false, reason: "NO_OWNER_EMAIL" };
  }
  if (!isValidEmail(cleanRequester)) {
    return { sent: false, reason: "INVALID_REQUESTER_EMAIL" };
  }

  const displayName = String(requesterName || "").trim() || cleanRequester.split("@")[0];
  const cleanNote = String(note || "").trim();
  const cleanBase = String(appUrl || "").replace(/\/+$/, "");
  const settingsUrl = cleanBase ? `${cleanBase}/dashboard/settings` : "";
  const requestedAt = new Date().toISOString();
  const refKey = referenceKey || `access-req-${requestId || cleanRequester}-${Date.now()}`;

  const subject = `Opportunity Radar: ${isReopened ? "Renewed" : "New"} Sign-In Access Request from ${displayName}`;
  const text = [
    `Hello ${ownerName || "Owner"},`,
    ``,
    `A user has requested sign-in access to your Opportunity Radar workspace:`,
    ``,
    `Email: ${cleanRequester}`,
    `Name: ${requesterName ? displayName : "(not provided)"}`,
    `Note: ${cleanNote || "(none)"}`,
    `Requested At: ${requestedAt}`,
    ``,
    `Approve or reject this request in Settings -> Access Requests & User Accounts${settingsUrl ? `: ${settingsUrl}` : "."}`,
    `Approved users receive their own isolated workspace and cannot see your personal profile or tracked applications.`
  ].join("\n");

  const html = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#F7FAF8;color:#181C1C;">
      <div style="background:#FFFFFF;border:1px solid #BDC9C6;border-radius:12px;padding:24px;">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#005C55;font-weight:700;">Opportunity Radar · Access Request Alert</div>
        <h2 style="margin:8px 0 12px;font-size:20px;">${isReopened ? "Renewed" : "New"} Sign-In Access Request</h2>
        <p style="font-size:14px;color:#3E4947;margin:0 0 16px;">
          Hi ${escHtml(ownerName || "Owner")}, someone submitted a request for sign-in credentials on your Opportunity Radar instance.
        </p>
        <div style="padding:14px 16px;background:#F1F4F3;border-radius:8px;font-size:14px;line-height:1.6;">
          <div><strong>Email:</strong> ${escHtml(cleanRequester)}</div>
          <div><strong>Name:</strong> ${escHtml(requesterName ? displayName : "Not provided")}</div>
          <div><strong>Note:</strong> ${escHtml(cleanNote || "None")}</div>
          <div style="font-size:12px;color:#6E7977;margin-top:6px;">Requested at ${escHtml(requestedAt)}</div>
        </div>
        ${settingsUrl ? `
          <div style="margin-top:18px;">
            <a href="${escHtml(settingsUrl)}" style="display:inline-block;background:#005C55;color:#FFFFFF;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none;">Review &amp; Approve in Settings →</a>
          </div>
        ` : ""}
        <p style="font-size:12px;color:#6E7977;margin:18px 0 0;border-top:1px solid #E5E9E7;padding-top:12px;">
          Every approved user receives a separate isolated workspace and cannot access your applications, profile, or notes.
        </p>
      </div>
    </div>
  `;

  return sendOptInNotification(db, {
    recipientEmail: cleanOwner,
    notificationType: "ACCESS_REQUEST_ALERT",
    referenceKey: refKey,
    subject,
    text,
    html,
    transportOverride
  });
}

module.exports = {
  isSmtpConfigured,
  isValidEmail,
  sendOptInNotification,
  sendAccessRequestAlert,
  dispatchDeadlineAlerts,
  buildPersonalizedDigest,
  dispatchPersonalizedDigest
};
