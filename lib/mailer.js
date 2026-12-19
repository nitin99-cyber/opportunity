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
      html: html || `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;">${text}</pre>`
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
    `You can disable email digests anytime under My Profile -> Email Notifications (Dashboard-Only).`,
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

module.exports = {
  isSmtpConfigured,
  isValidEmail,
  sendOptInNotification,
  dispatchDeadlineAlerts
};
