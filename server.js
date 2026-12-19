try { process.loadEnvFile(); } catch {}

const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { initDb } = require("./db");
const { setupSchema } = require("./lib/schema");
const { seedDatabase } = require("./lib/seed-data");
const { calculateMatchScore } = require("./lib/matcher");
const { verifyOpportunity } = require("./lib/verification");
const { DiscoveryEngine, buildPersonalizedSearchLaunchers } = require("./lib/discovery");
const { SourceFetcher } = require("./lib/fetcher");
const { ReminderManager } = require("./lib/reminders");
const { JobScheduler } = require("./lib/scheduler");
const { parsePdfBuffer, extractProfileFromResume } = require("./lib/resume");
const { auditAndApplySourceApproval, evaluateSourceAuthenticity } = require("./lib/source-verifier");
const { refineAndIngestCandidate, upsertOpportunity } = require("./lib/ingestor");
const { evaluateExternalInternship } = require("./lib/evaluator");
const { generateApplicationKit, regenerateKitSection, buildDeterministicKit, formatKitRow, syncLegacyColumnsFromPayloads } = require("./lib/kit-generator");
const { buildPersonalizationContext, detectUnsupportedClaims } = require("./lib/studio-context");
const { getAiProviderStatus, generateStructuredJson } = require("./lib/ai-provider");
const { sendOptInNotification, sendAccessRequestAlert, dispatchDeadlineAlerts, buildPersonalizedDigest, dispatchPersonalizedDigest, isSmtpConfigured } = require("./lib/mailer");
const { initSupabasePersistence, scheduleSupabaseSync, flushSupabaseSync, isSupabaseConfigured, getPool } = require("./lib/postgres");
const {
  SESSION_COOKIE_NAME,
  normalizeEmail,
  isValidEmail,
  hashPassword,
  verifyPassword,
  generateTempPassword,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  createAuthDb,
  sanitizeUser,
  countUsers,
  createUser,
  createSession,
  getUserBySessionToken,
  deleteSession,
  bootstrapOwnerFromEnv,
  getTenantDb,
  createScopedDbProxy,
  runWithTenantDb,
  hydrateAuthFromSupabase,
  syncAuthToSupabase,
  deleteSessionFromSupabase,
  revokeUserSessionsInSupabase,
  hydrateTenantFromSupabase,
  syncTenantWorkspaceNow,
  scheduleTenantWorkspaceSync
} = require("./lib/auth");
const { extractResearchersFromHtml, upsertDiscoveredResearchers, syncResearcherOpportunityLinks } = require("./lib/researcher-discovery");
const {
  getCurrentWeekKey,
  addDaysIso,
  scoreStartupForProfile,
  buildLinkedinPeopleSearchUrl,
  generateStartupOutreachDrafts,
  discoverStartupsForProfile,
  prepareWeeklyStartupBatch,
  getWeeklyOutreachSummary
} = require("./lib/outreach");
const { safeFetch } = require("./lib/ssrf");
const { canonicalizeUrl } = require("./lib/url-utils");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

let dbBackendStatus = { enabled: false, backend: "sqlite-local" };

// Security Headers & Configurable CORS (for Web + Future Mobile Clients)
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  const allowedOrigin = process.env.CORS_ORIGIN || "";
  if (allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-User-AI-Key,X-Admin-Secret");
    if (req.method === "OPTIONS") return res.status(204).end();
  }
  next();
});

// Simple In-Memory Rate Limiter for Expensive Endpoints
const rateBuckets = new Map();
function rateLimit(maxHits = 30, windowMs = 15 * 60 * 1000) {
  return (req, res, next) => {
    const key = `${req.ip || "local"}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = now + windowMs;
    }
    bucket.count++;
    rateBuckets.set(key, bucket);
    if (bucket.count > maxHits) {
      return res.status(429).json({
        error: "Too many requests. Please wait a few minutes or supply your own key via X-User-AI-Key."
      });
    }
    next();
  };
}

// Mobile-App-Ready API Versioning (/api/v1/* -> wraps JSON envelope cleanly)
app.use((req, res, next) => {
  if (req.url === "/api/v1" || req.url.startsWith("/api/v1/") || req.url.startsWith("/api/v1?")) {
    req.isV1 = true;
    req.url = req.url.replace(/^\/api\/v1(\/|\?|$)/, "/api$1");
    const origJson = res.json.bind(res);
    res.json = (body) => {
      if (body && body.openapi) return origJson(body);
      if (res.statusCode >= 400) {
        return origJson({ ok: false, apiVersion: "1.0", error: body?.error || body, data: null });
      }
      return origJson({ ok: true, apiVersion: "1.0", data: body });
    };
  }
  next();
});

const ownerDb = initDb();
const authDb = createAuthDb();
const db = createScopedDbProxy(ownerDb);
const hydratedTenants = new Set();

async function ensureTenantReady(user) {
  const tenantDb = getTenantDb(user, ownerDb);
  if (user.role !== "owner" && Number(user.id) > 1 && isSupabaseConfigured() && !hydratedTenants.has(Number(user.id))) {
    hydratedTenants.add(Number(user.id));
    const hadRemote = await hydrateTenantFromSupabase(user.id, tenantDb, getPool()).catch(() => false);
    if (!hadRemote) {
      await syncTenantWorkspaceNow(user.id, tenantDb, getPool()).catch(() => false);
    }
  }
  return tenantDb;
}

function getSessionTokenFromReq(req) {
  const cookies = parseCookies(req.headers.cookie || "");
  return cookies[SESSION_COOKIE_NAME] || "";
}

function persistAuthAsync() {
  if (isSupabaseConfigured()) {
    syncAuthToSupabase(authDb, getPool()).catch(() => {});
  }
}

async function requireAuth(req, res, next) {
  try {
    const rawToken = getSessionTokenFromReq(req);
    const user = getUserBySessionToken(authDb, rawToken);
    if (!user) {
      return res.status(401).json({ error: "Authentication required. Please sign in to access this workspace." });
    }
    const tenantDb = await ensureTenantReady(user);
    req.user = user;
    req.tenantDb = tenantDb;
    runWithTenantDb(tenantDb, () => next());
  } catch (err) {
    return res.status(500).json({ error: "Authentication check failed." });
  }
}

function requireOwner(req, res, next) {
  if (!req.user || req.user.role !== "owner") {
    return res.status(403).json({ error: "Owner privileges required." });
  }
  next();
}

// Prevent browsers/proxies from caching authenticated responses across users & mirror writes to Supabase
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && isSupabaseConfigured()) {
    res.on("finish", () => {
      if (res.statusCode < 400 && req.user) {
        if (req.user.role === "owner" && Number(req.user.id) === 1) {
          scheduleSupabaseSync(ownerDb, 1000);
        } else if (Number(req.user.id) > 1 && req.tenantDb) {
          scheduleTenantWorkspaceSync(req.user.id, req.tenantDb, getPool(), 1200);
        }
      }
    });
  }
  next();
});

// 1. Initialize Schema & Seeds on Owner DB
setupSchema(ownerDb);
seedDatabase(ownerDb);
try { syncResearcherOpportunityLinks(ownerDb); } catch {}
if (!isSupabaseConfigured()) {
  bootstrapOwnerFromEnv(authDb);
}

const discovery = new DiscoveryEngine(db);
const fetcher = new SourceFetcher(db);
const reminders = new ReminderManager(db);
const scheduler = new JobScheduler(db);
const backgroundScheduler = new JobScheduler(ownerDb, {
  onCycleComplete: () => {
    if (isSupabaseConfigured()) scheduleSupabaseSync(ownerDb, 1500);
  }
});

// Sync initial reminders for owner DB
runWithTenantDb(ownerDb, () => {
  reminders.generateReminders();
});

// Start periodic verification and reminder checks strictly on ownerDb
if (process.env.DISABLE_BACKGROUND_SCHEDULER !== "true") {
  backgroundScheduler.startPeriodicTasks(300000); // every 5 minutes
}

app.use(express.raw({ type: "application/pdf", limit: "15mb" }));
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// Public Authentication & Access Request API
// ==========================================

app.get("/api/auth/me", (req, res) => {
  const needsOwnerSetup = countUsers(authDb) === 0;
  const rawToken = getSessionTokenFromReq(req);
  const user = getUserBySessionToken(authDb, rawToken);
  res.json({
    authenticated: Boolean(user),
    user: user || null,
    needsOwnerSetup
  });
});

app.post("/api/auth/setup-owner", rateLimit(10, 15 * 60 * 1000), (req, res) => {
  if (countUsers(authDb) > 0) {
    return res.status(403).json({ error: "Owner account has already been configured. Please sign in." });
  }
  const { name, email, password } = req.body || {};
  try {
    const owner = createUser(authDb, { email, name: name || "Owner", password, role: "owner" });
    const session = createSession(authDb, owner.id, req.get("user-agent") || "");
    setSessionCookie(res, session.rawToken, req);
    persistAuthAsync();
    res.status(201).json({ ok: true, user: owner });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/auth/login", rateLimit(20, 15 * 60 * 1000), async (req, res) => {
  const cleanEmail = normalizeEmail((req.body && req.body.email) || "");
  const password = String((req.body && req.body.password) || "");
  if (!cleanEmail || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }
  const row = authDb.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);
  if (!row || Number(row.is_active) !== 1 || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  authDb.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
  const session = createSession(authDb, row.id, req.get("user-agent") || "");
  setSessionCookie(res, session.rawToken, req);
  const user = sanitizeUser(authDb.prepare("SELECT * FROM users WHERE id = ?").get(row.id));
  await ensureTenantReady(user);
  persistAuthAsync();
  res.json({ ok: true, user });
});

function resolveOwnerAlertRecipient() {
  const ownerUser = authDb.prepare("SELECT email, name FROM users WHERE role = 'owner' AND is_active = 1 ORDER BY id ASC LIMIT 1").get();
  const profile = ownerDb.prepare("SELECT email, name FROM profile WHERE id = 1").get() || {};
  const envEmail = normalizeEmail(process.env.OWNER_NOTIFY_EMAIL || process.env.OWNER_EMAIL || "");
  const smtpUser = normalizeEmail(process.env.SMTP_USER || "");
  const email = normalizeEmail(ownerUser?.email || envEmail || profile.email || smtpUser || "");
  const name = ownerUser?.name || profile.name || "Workspace Owner";
  return { email, name };
}

app.post("/api/auth/logout", (req, res) => {
  const rawToken = getSessionTokenFromReq(req);
  const tokenHash = deleteSession(authDb, rawToken);
  clearSessionCookie(res);
  if (isSupabaseConfigured() && tokenHash) {
    deleteSessionFromSupabase(tokenHash, getPool()).catch(() => {});
  }
  persistAuthAsync();
  res.json({ ok: true });
});

app.post("/api/auth/change-password", requireAuth, rateLimit(15, 15 * 60 * 1000), (req, res) => {
  const currentPassword = String((req.body && req.body.currentPassword) || "");
  const newPassword = String((req.body && req.body.newPassword) || "");
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Current password and new password are required." });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: "New password must be at least 8 characters long." });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ error: "New password must be different from your current password." });
  }
  const userRow = authDb.prepare("SELECT * FROM users WHERE id = ?").get(Number(req.user.id));
  if (!userRow || !verifyPassword(currentPassword, userRow.password_hash)) {
    return res.status(401).json({ error: "Current password is incorrect." });
  }
  try {
    const newHash = hashPassword(newPassword);
    authDb.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newHash, userRow.id);
    // Keep only the current session active; invalidate any other signed-in devices
    const rawToken = getSessionTokenFromReq(req);
    if (rawToken) {
      const currentHash = crypto.createHash("sha256").update(String(rawToken)).digest("hex");
      authDb.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(userRow.id, currentHash);
    }
    persistAuthAsync();
    res.json({ ok: true, message: "Password updated successfully." });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not update password." });
  }
});

app.post("/api/auth/request-access", rateLimit(10, 60 * 60 * 1000), async (req, res) => {
  const cleanEmail = normalizeEmail((req.body && req.body.email) || "");
  const name = String((req.body && req.body.name) || "").trim().slice(0, 120);
  const note = String((req.body && req.body.note) || "").trim().slice(0, 400);
  if (!isValidEmail(cleanEmail)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  const existingUser = authDb.prepare("SELECT id FROM users WHERE email = ?").get(cleanEmail);
  if (existingUser) {
    return res.json({ ok: true, message: "If you already have an account, please sign in above." });
  }
  const existingReq = authDb.prepare("SELECT id, status, note FROM access_requests WHERE email = ?").get(cleanEmail);
  let reqId;
  let isReopened = false;
  let referenceKey;
  if (existingReq) {
    isReopened = existingReq.status !== "PENDING";
    const noteChanged = String(existingReq.note || "") !== note;
    authDb.prepare("UPDATE access_requests SET name = ?, note = ?, status = 'PENDING', reviewed_at = NULL WHERE id = ?")
      .run(name, note, existingReq.id);
    reqId = existingReq.id;
    referenceKey = (isReopened || noteChanged)
      ? `access-req-${reqId}-${Date.now()}`
      : `access-req-${reqId}-pending-${Math.floor(Date.now() / (15 * 60 * 1000))}`;
  } else {
    const ins = authDb.prepare("INSERT INTO access_requests (email, name, note, status) VALUES (?, ?, ?, 'PENDING')")
      .run(cleanEmail, name, note);
    reqId = Number(ins.lastInsertRowid);
    referenceKey = `access-req-${reqId}-${Date.now()}`;
  }
  persistAuthAsync();

  const owner = resolveOwnerAlertRecipient();
  const proto = req.get("x-forwarded-proto") || req.protocol || "https";
  const host = req.get("host");
  const appUrl = process.env.APP_BASE_URL || (host ? `${proto}://${host}` : "");
  let mailAlert = { sent: false, reason: "SKIPPED" };
  try {
    mailAlert = await Promise.race([
      sendAccessRequestAlert(ownerDb, {
        requesterEmail: cleanEmail,
        requesterName: name,
        note,
        requestId: reqId,
        ownerEmail: owner.email,
        ownerName: owner.name,
        appUrl,
        isReopened,
        referenceKey
      }),
      new Promise(resolve => setTimeout(() => resolve({ sent: false, reason: "SMTP_TIMEOUT" }), 6000))
    ]);
  } catch (err) {
    mailAlert = { sent: false, reason: err.message };
  }
  if (isSupabaseConfigured()) {
    scheduleSupabaseSync(ownerDb, 1000);
  }

  res.status(201).json({
    ok: true,
    alertSent: Boolean(mailAlert?.sent),
    message: "Request submitted! The owner will review your email and share your sign-in credentials."
  });
});

// ==========================================
// Owner-Only User & Access Request Management
// ==========================================

app.get("/api/admin/access-requests", requireAuth, requireOwner, async (_, res) => {
  if (isSupabaseConfigured()) {
    await hydrateAuthFromSupabase(authDb, getPool()).catch(() => {});
  }
  const requests = authDb.prepare("SELECT * FROM access_requests ORDER BY id DESC").all();
  const users = authDb.prepare("SELECT * FROM users ORDER BY id ASC").all().map(sanitizeUser);
  res.json({ requests, users });
});

app.post("/api/admin/access-requests/:id/approve", requireAuth, requireOwner, (req, res) => {
  const reqRow = authDb.prepare("SELECT * FROM access_requests WHERE id = ?").get(Number(req.params.id));
  if (!reqRow) return res.status(404).json({ error: "Access request not found." });
  const customPassword = String((req.body && req.body.password) || "").trim();
  const tempPassword = customPassword.length >= 8 ? customPassword : generateTempPassword(14);
  try {
    let user = authDb.prepare("SELECT * FROM users WHERE email = ?").get(reqRow.email);
    if (!user) {
      user = createUser(authDb, {
        email: reqRow.email,
        name: reqRow.name || reqRow.email.split("@")[0],
        password: tempPassword,
        role: "user"
      });
    } else {
      authDb.prepare("UPDATE users SET password_hash = ?, is_active = 1 WHERE id = ?").run(hashPassword(tempPassword), user.id);
      user = sanitizeUser(authDb.prepare("SELECT * FROM users WHERE id = ?").get(user.id));
    }
    authDb.prepare("UPDATE access_requests SET status = 'APPROVED', reviewed_at = ? WHERE id = ?")
      .run(new Date().toISOString(), reqRow.id);
    persistAuthAsync();
    res.json({ ok: true, user, tempPassword });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/admin/access-requests/:id/reject", requireAuth, requireOwner, (req, res) => {
  authDb.prepare("UPDATE access_requests SET status = 'REJECTED', reviewed_at = ? WHERE id = ?")
    .run(new Date().toISOString(), Number(req.params.id));
  persistAuthAsync();
  res.json({ ok: true });
});

app.post("/api/admin/users", requireAuth, requireOwner, (req, res) => {
  const { email, name, password } = req.body || {};
  const tempPassword = String(password || "").trim().length >= 8 ? String(password).trim() : generateTempPassword(14);
  try {
    const user = createUser(authDb, { email, name, password: tempPassword, role: "user" });
    persistAuthAsync();
    res.status(201).json({ ok: true, user, tempPassword });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch("/api/admin/users/:id", requireAuth, requireOwner, (req, res) => {
  const uid = Number(req.params.id);
  const target = authDb.prepare("SELECT * FROM users WHERE id = ?").get(uid);
  if (!target) return res.status(404).json({ error: "User not found." });
  const { is_active, reset_password } = req.body || {};
  let tempPassword = null;
  if (typeof is_active === "boolean" && target.role !== "owner") {
    authDb.prepare("UPDATE users SET is_active = ? WHERE id = ?").run(is_active ? 1 : 0, uid);
    if (!is_active) {
      authDb.prepare("DELETE FROM sessions WHERE user_id = ?").run(uid);
      if (isSupabaseConfigured()) revokeUserSessionsInSupabase(uid, getPool()).catch(() => {});
    }
  }
  if (reset_password) {
    tempPassword = typeof reset_password === "string" && reset_password.length >= 8
      ? reset_password
      : generateTempPassword(14);
    authDb.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(tempPassword), uid);
    authDb.prepare("DELETE FROM sessions WHERE user_id = ?").run(uid);
    if (isSupabaseConfigured()) revokeUserSessionsInSupabase(uid, getPool()).catch(() => {});
  }
  persistAuthAsync();
  res.json({
    ok: true,
    user: sanitizeUser(authDb.prepare("SELECT * FROM users WHERE id = ?").get(uid)),
    tempPassword
  });
});

// Gate EVERY other /api/* endpoint behind strict authentication + tenant DB isolation
app.use("/api", (req, res, next) => {
  if (req.path === "/health" || req.path.startsWith("/auth/") || req.path.startsWith("/admin/")) {
    return next();
  }
  return requireAuth(req, res, next);
});

const all = sql => db.prepare(sql).all();
const one = sql => db.prepare(sql).get();

// Helper to attach match score to opportunities (bulk-loaded to avoid N+1 queries)
function attachMatchScores(opps) {
  if (!opps || opps.length === 0) return [];
  const baseProfile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const projects = db.prepare("SELECT title, tech_stack, description FROM profile_projects WHERE profile_id=1").all();
  const profile = { ...baseProfile, projects };

  const fundingMap = new Map();
  for (const row of db.prepare("SELECT * FROM opportunity_funding").all()) {
    if (!fundingMap.has(row.opportunity_id)) fundingMap.set(row.opportunity_id, []);
    fundingMap.get(row.opportunity_id).push(row);
  }

  const evidenceMap = new Map();
  for (const row of db.prepare("SELECT opportunity_id, field_name, snippet, source_url FROM opportunity_evidence").all()) {
    if (!evidenceMap.has(row.opportunity_id)) evidenceMap.set(row.opportunity_id, []);
    evidenceMap.get(row.opportunity_id).push({ field_name: row.field_name, snippet: row.snippet, source_url: row.source_url });
  }

  const appMap = new Map();
  for (const row of db.prepare("SELECT id, opportunity_id, status, applied_date, follow_up_date, notes, submitted_kit_id FROM applications").all()) {
    appMap.set(row.opportunity_id, row);
  }

  const linkedResMap = new Map();
  for (const row of db.prepare(`
    SELECT ro.opportunity_id, ro.relationship_type, ro.evidence_snippet,
           r.id, r.name, r.organization, r.department, r.designation, r.research_areas, r.email, r.profile_url, r.signal_status
    FROM researcher_opportunities ro
    JOIN researchers r ON ro.researcher_id = r.id
  `).all()) {
    if (!linkedResMap.has(row.opportunity_id)) linkedResMap.set(row.opportunity_id, []);
    linkedResMap.get(row.opportunity_id).push(row);
  }

  return opps.map(opp => {
    const fundingRows = fundingMap.get(opp.id) || [];
    const oppWithFunding = { ...opp, funding_components: fundingRows };
    const match = calculateMatchScore(profile, oppWithFunding);
    const evidence = evidenceMap.get(opp.id) || [];
    const appTrack = appMap.get(opp.id) || null;
    const linkedResearchers = linkedResMap.get(opp.id) || [];
    return {
      ...opp,
      funding_components: fundingRows,
      match_score: match.score,
      relevance_score: match.relevance_score,
      eligibility_status: match.eligibility.status,
      eligibility_reasons: match.eligibility.reasons,
      funding_score: match.funding_score,
      funding_label: match.funding_label,
      feasibility_score: match.feasibility_score,
      feasibility_reasons: match.feasibility_reasons,
      verification_status: opp.verification_status || match.verification_status,
      matched_skills: match.matched_skills || [],
      related_skills: match.related_skills || [],
      missing_skills: match.missing_skills || [],
      unknown_requirements: match.unknown_requirements || [],
      match_disclaimer: match.match_disclaimer,
      match_breakdown: match.breakdown,
      match_factors: match.factors,
      evidence,
      application: appTrack,
      linked_researchers: linkedResearchers
    };
  });
}

// ==========================================
// API ROUTES
// ==========================================

// Health
app.get("/api/health", (_, res) => res.json({
  ok: true,
  version: "1.1.0",
  mode: process.env.NODE_ENV || "development",
  dbBackend: dbBackendStatus.backend,
  supabaseEnabled: isSupabaseConfigured(),
  smtpConfigured: isSmtpConfigured(),
  aiStatus: getAiProviderStatus()
}));

// 1. Dashboard Overview (PRD Section 10.1 & FR-09)
app.get("/api/dashboard", (_, res) => {
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const rawOpps = all("SELECT * FROM opportunities ORDER BY id DESC");
  const scoredOpps = attachMatchScores(rawOpps);

  // Top matches sorted by score
  const topMatches = [...scoredOpps].sort((a, b) => b.match_score - a.match_score).slice(0, 6);

  // Upcoming deadlines (within next 30 days)
  const today = new Date().toISOString().split("T")[0];
  const upcomingDeadlines = scoredOpps
    .filter(o => o.deadline && o.deadline >= today && o.application_status !== "CLOSED")
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 5);

  // Top researcher leads
  const researcherLeads = all("SELECT * FROM researchers ORDER BY id DESC LIMIT 5");

  // Active reminders
  const activeReminders = reminders.getReminders().slice(0, 5);
  const outreachSummary = getWeeklyOutreachSummary(db);

  res.json({
    profile,
    stats: {
      opportunities: one("SELECT COUNT(*) n FROM opportunities").n,
      globalOpportunities: one("SELECT COUNT(*) n FROM opportunities WHERE is_international=1").n,
      fullyFunded: one("SELECT COUNT(*) n FROM opportunities WHERE funding_classification='FULLY_FUNDED'").n,
      summer2027: one("SELECT COUNT(*) n FROM opportunities WHERE season LIKE '%Summer 2027%'").n,
      saved: one("SELECT COUNT(*) n FROM opportunities WHERE saved=1").n,
      researchers: one("SELECT COUNT(*) n FROM researchers").n,
      sources: one("SELECT COUNT(*) n FROM sources").n,
      sourcesPending: one("SELECT COUNT(*) n FROM sources WHERE status='PENDING_REVIEW'").n,
      sourcesApproved: one("SELECT COUNT(*) n FROM sources WHERE status='APPROVED'").n,
      applications: one("SELECT COUNT(*) n FROM applications").n,
      activeReminders: activeReminders.length,
      outreachSentThisWeek: outreachSummary.sentCount,
      outreachGoal: outreachSummary.goal
    },
    outreachSummary: {
      weekKey: outreachSummary.weekKey,
      goal: outreachSummary.goal,
      sentCount: outreachSummary.sentCount,
      remaining: outreachSummary.remaining,
      percent: outreachSummary.percent
    },
    topMatches,
    upcomingDeadlines,
    researcherLeads,
    reminders: activeReminders
  });
});

// 2. Opportunities (PRD Section 6 FR-05, FR-06, FR-07, FR-08 & Updated Plan)
app.get("/api/opportunities", (req, res) => {
  const isPublic = req.query.public === "1";
  let opps = all("SELECT * FROM opportunities ORDER BY id DESC");
  opps = attachMatchScores(opps);

  const q = String(req.query.q || "").trim().toLowerCase();
  const region = String(req.query.region || "").trim();
  const country = String(req.query.country || "").trim();
  const workMode = String(req.query.work_mode || "").trim().toUpperCase();
  const season = String(req.query.season || "").trim();
  const category = String(req.query.category || "").trim();
  const funding = String(req.query.funding || "").trim();
  const eligibility = String(req.query.eligibility || "").trim();
  const verification = String(req.query.verification || "").trim();
  const appStatus = String(req.query.application_status || "").trim().toUpperCase();
  const organization = String(req.query.organization || "").trim();
  const institutionType = String(req.query.institution_type || "").trim().toUpperCase();
  const savedOnly = req.query.saved === "1";
  const ignoredOnly = req.query.ignored === "1";
  const includeIgnored = req.query.include_ignored === "1";
  const viewedOnly = req.query.viewed === "1";
  const minScore = Number(req.query.min_score) || 0;
  const sort = String(req.query.sort || (isPublic ? "newest" : "score"));

  if (!isPublic && !includeIgnored && !ignoredOnly) {
    opps = opps.filter(o => !o.ignored);
  }
  if (ignoredOnly) {
    opps = opps.filter(o => Number(o.ignored) === 1);
  }
  if (viewedOnly) {
    opps = opps.filter(o => Boolean(o.last_viewed_at));
  }

  // 1. Text search across all relevant fields
  if (q) {
    opps = opps.filter(o => 
      [o.title, o.organization, o.department, o.description, o.skills_required, o.eligibility, o.country, o.region, o.location]
        .join(" ").toLowerCase().includes(q)
    );
  }

  // 2. Region & Country Filter (Worldwide = All)
  if (region && region !== "Worldwide" && region !== "ALL" && region !== "All") {
    opps = opps.filter(o => {
      const r = (o.region || "").toLowerCase();
      const c = (o.country || "").toLowerCase();
      const target = region.toLowerCase();
      if (target === "india") return r === "india" || c === "india";
      return r === target || c === target;
    });
  }
  if (country && country !== "ALL") {
    const cTarget = country.toLowerCase();
    opps = opps.filter(o => (o.country || "").toLowerCase().includes(cTarget));
  }

  // 3. Work Mode Filter (All = All)
  if (workMode && workMode !== "ALL" && workMode !== "ALL WORK MODES") {
    opps = opps.filter(o => (o.work_mode || "ON_SITE").toUpperCase() === workMode);
  }

  // 4. Season Filter (Default: Summer 2027)
  if (season && season !== "ALL" && season !== "All seasons") {
    opps = opps.filter(o => (o.season || "").toLowerCase().includes(season.toLowerCase()));
  }

  // 5. Category Filter
  if (category && category !== "ALL" && category !== "All opportunities") {
    opps = opps.filter(o => o.category === category);
  }

  // 6. Funding Filter
  if (funding) {
    if (funding === "FULLY_FUNDED") {
      opps = opps.filter(o => o.funding_classification === "FULLY_FUNDED");
    } else if (funding === "SUBSTANTIALLY_FUNDED") {
      opps = opps.filter(o => ["FULLY_FUNDED", "SUBSTANTIALLY_FUNDED"].includes(o.funding_classification));
    } else if (["PARTIALLY_FUNDED", "STIPEND_ONLY", "UNFUNDED", "UNKNOWN"].includes(funding)) {
      opps = opps.filter(o => o.funding_classification === funding);
    } else if (funding === "PAID") {
      opps = opps.filter(o => o.funding === "PAID" || o.funding === "FUNDED");
    }
    // If FULLY_FUNDED_PREFERRED: retain all opportunities, but sort preference will apply
  }

  // 7. Eligibility Filter
  if (eligibility && eligibility !== "ALL") {
    opps = opps.filter(o => o.eligibility_status === eligibility);
  }

  // 8. Verification & Application Status Filters
  if (verification && verification !== "ALL") {
    opps = opps.filter(o => o.verification_status === verification);
  }
  if (appStatus && appStatus !== "ALL") {
    opps = opps.filter(o => (o.application_status || "OPEN").toUpperCase() === appStatus);
  }

  // 9. Organization Filter
  if (organization) {
    opps = opps.filter(o => o.organization.toLowerCase() === organization.toLowerCase());
  }

  // 9b. Institution Type Filter (IIT, NIT, IIIT, GOV_RESEARCH, INTERNATIONAL)
  if (institutionType && institutionType !== "ALL") {
    if (institutionType === "INTERNATIONAL") {
      opps = opps.filter(o => o.is_international === 1 || ["INTL_UNIV", "INTL_RESEARCH", "COMPANY"].includes(o.institution_type));
    } else if (institutionType === "GOV" || institutionType === "GOV_RESEARCH") {
      opps = opps.filter(o => o.institution_type === "GOV_RESEARCH" || o.category === "GOV_INTERNSHIP");
    } else {
      opps = opps.filter(o => (o.institution_type || "").toUpperCase() === institutionType);
    }
  }

  // 10. Saved Only
  if (savedOnly) {
    opps = opps.filter(o => o.saved === 1);
  }

  // 11. Min Score
  if (minScore > 0) {
    opps = opps.filter(o => o.match_score >= minScore);
  }

  // Sorting
  if (sort === "score" || sort === "default") {
    opps.sort((a, b) => {
      let scoreA = a.match_score;
      let scoreB = b.match_score;

      // Fully funded preference boost in ranking
      if (!funding || funding === "FULLY_FUNDED_PREFERRED") {
        if (a.funding_classification === "FULLY_FUNDED") scoreA += 12;
        if (b.funding_classification === "FULLY_FUNDED") scoreB += 12;
        if (a.funding_classification === "SUBSTANTIALLY_FUNDED") scoreA += 6;
        if (b.funding_classification === "SUBSTANTIALLY_FUNDED") scoreB += 6;
      }

      // Demote ineligible
      if (a.eligibility_status === "INELIGIBLE") scoreA -= 25;
      if (b.eligibility_status === "INELIGIBLE") scoreB -= 25;

      // Active vs expired / closed
      const today = new Date().toISOString().split("T")[0];
      if ((a.deadline && a.deadline < today) || a.application_status === "CLOSED" || a.verification_status === "STALE") scoreA -= 35;
      if ((b.deadline && b.deadline < today) || b.application_status === "CLOSED" || b.verification_status === "STALE") scoreB -= 35;

      return scoreB - scoreA;
    });
  } else if (sort === "deadline") {
    opps.sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  } else if (sort === "relevance") {
    opps.sort((a, b) => (b.relevance_score || 0) - (a.relevance_score || 0));
  } else if (sort === "funding") {
    opps.sort((a, b) => (b.funding_score || 0) - (a.funding_score || 0));
  } else if (sort === "newest") {
    opps.sort((a, b) => b.id - a.id);
  }

  if (isPublic) {
    const publicOpps = opps.map(o => ({
      id: o.id,
      title: o.title,
      organization: o.organization,
      institution_type: o.institution_type,
      department: o.department,
      laboratory: o.laboratory,
      category: o.category,
      location: o.location,
      country: o.country,
      region: o.region,
      work_mode: o.work_mode,
      season: o.season,
      is_international: o.is_international,
      funding: o.funding,
      funding_classification: o.funding_classification,
      funding_score: o.funding_score,
      stipend_amount: o.stipend_amount,
      duration: o.duration,
      deadline: o.deadline,
      is_predicted_date: o.is_predicted_date,
      official_url: o.official_url,
      application_url: o.application_url,
      description: o.description,
      eligibility: o.eligibility,
      degree_requirements: o.degree_requirements,
      branch_requirements: o.branch_requirements,
      year_requirements: o.year_requirements,
      cgpa_requirements: o.cgpa_requirements,
      skills_required: o.skills_required,
      nationality_restrictions: o.nationality_restrictions,
      language_requirements: o.language_requirements,
      visa_support: o.visa_support,
      application_status: o.application_status,
      verification_status: o.verification_status,
      funding_components: o.funding_components,
      evidence: o.evidence
    }));
    return res.json(publicOpps);
  }

  res.json(opps);
});

app.get("/api/opportunities/:id", (req, res) => {
  const opp = db.prepare("SELECT * FROM opportunities WHERE id=?").get(Number(req.params.id));
  if (!opp) return res.status(404).json({ error: "Opportunity not found" });
  const [scored] = attachMatchScores([opp]);
  res.json(scored);
});

app.post("/api/opportunities", (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.organization) {
    return res.status(400).json({ error: "Title and organization are required" });
  }

  // Deduplicate by canonical_url or exact (organization, title) unless explicitly disabled
  const canon = canonicalizeUrl(b.official_url || b.source_url || b.application_url);
  if (b.deduplicate !== false) {
    const dup = (canon ? db.prepare("SELECT id FROM opportunities WHERE canonical_url = ?").get(canon) : null)
      || db.prepare("SELECT id FROM opportunities WHERE LOWER(organization)=LOWER(?) AND LOWER(title)=LOWER(?)").get(b.organization, b.title);
    if (dup) {
      const saved = upsertOpportunity(db, { ...b, canonical_url: canon });
      const row = db.prepare("SELECT * FROM opportunities WHERE id=?").get(saved.opportunity_id);
      const [scored] = attachMatchScores([row]);
      return res.status(200).json({ ...scored, deduplicated: true });
    }
  }

  const ver = verifyOpportunity(b, 0);

  const r = db.prepare(`
    INSERT INTO opportunities (
      title, organization, canonical_url, department, laboratory, category, location, country, region,
      work_mode, season, is_international, funding, funding_classification, funding_score,
      stipend_amount, duration, deadline, is_predicted_date, official_url, application_url,
      application_procedure, description, eligibility, degree_requirements, branch_requirements,
      year_requirements, cgpa_requirements, skills_required, nationality_restrictions,
      language_requirements, visa_support, application_status, verification_status,
      confidence_score, source_url
    ) VALUES (
      @title, @organization, @canonical_url, @department, @laboratory, @category, @location, @country, @region,
      @work_mode, @season, @is_international, @funding, @funding_classification, @funding_score,
      @stipend_amount, @duration, @deadline, @is_predicted_date, @official_url, @application_url,
      @application_procedure, @description, @eligibility, @degree_requirements, @branch_requirements,
      @year_requirements, @cgpa_requirements, @skills_required, @nationality_restrictions,
      @language_requirements, @visa_support, @application_status, @verification_status,
      @confidence_score, @source_url
    )
  `).run({
    title: b.title,
    organization: b.organization,
    canonical_url: canon,
    department: b.department || "",
    laboratory: b.laboratory || "",
    category: b.category || "RESEARCH_INTERNSHIP",
    location: b.location || "India",
    country: b.country || "India",
    region: b.region || "India",
    work_mode: b.work_mode || "ON_SITE",
    season: b.season || "",
    is_international: b.is_international ? 1 : 0,
    funding: b.funding || "UNKNOWN",
    funding_classification: b.funding_classification || "UNKNOWN",
    funding_score: Number(b.funding_score) || 0.0,
    stipend_amount: b.stipend_amount || "",
    duration: b.duration || "",
    deadline: b.deadline || null,
    is_predicted_date: b.is_predicted_date ? 1 : 0,
    official_url: b.official_url || null,
    application_url: b.application_url || null,
    application_procedure: b.application_procedure || "",
    description: b.description || "",
    eligibility: b.eligibility || "",
    degree_requirements: b.degree_requirements || "",
    branch_requirements: b.branch_requirements || "",
    year_requirements: b.year_requirements || "",
    cgpa_requirements: b.cgpa_requirements || "",
    skills_required: b.skills_required || "",
    nationality_restrictions: b.nationality_restrictions || "",
    language_requirements: b.language_requirements || "",
    visa_support: b.visa_support || "",
    application_status: ver.application_status,
    verification_status: ver.verification_status,
    confidence_score: 1.0,
    source_url: b.official_url || null
  });

  const oppId = r.lastInsertRowid;

  // Insert funding components if provided
  if (b.funding_components && Array.isArray(b.funding_components)) {
    const insertFC = db.prepare(`
      INSERT INTO opportunity_funding (opportunity_id, component, amount, currency, frequency, is_covered, is_unknown, evidence_snippet, source_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const fc of b.funding_components) {
      insertFC.run(oppId, fc.component, fc.amount || "", fc.currency || "", fc.frequency || "", fc.is_covered || 0, fc.is_unknown || 0, fc.evidence_snippet || "", b.official_url || "");
    }
  }

  const inserted = db.prepare("SELECT * FROM opportunities WHERE id=?").get(oppId);
  const [scored] = attachMatchScores([inserted]);
  res.status(201).json(scored);
});

app.patch("/api/opportunities/:id", (req, res) => {
  const b = req.body || {};
  const allowed = [
    "saved", "ignored", "last_viewed_at", "application_status", "verification_status", "deadline", "funding",
    "funding_classification", "funding_score", "stipend_amount", "title", "department",
    "description", "eligibility", "work_mode", "season", "region", "country",
    "is_predicted_date", "nationality_restrictions", "language_requirements", "visa_support"
  ];
  const keys = allowed.filter(k => b[k] !== undefined);
  if (!keys.length) return res.status(400).json({ error: "No supported fields supplied" });

  const sets = keys.map(k => `${k}=@${k}`).join(", ");
  const result = db.prepare(`UPDATE opportunities SET ${sets} WHERE id=@id`).run({ ...b, id: Number(req.params.id) });
  if (!result.changes) return res.status(404).json({ error: "Opportunity not found" });

  // Phase 4: Idempotent Save -> INTERESTED application link
  if (Number(b.saved) === 1) {
    const oppId = Number(req.params.id);
    const ins = db.prepare(`
      INSERT INTO applications (opportunity_id, status, notes)
      SELECT ?, 'INTERESTED', 'Shortlisted from Explorer'
      WHERE NOT EXISTS (SELECT 1 FROM applications WHERE opportunity_id = ?)
    `).run(oppId, oppId);
    if (ins.changes > 0) {
      db.prepare(`
        INSERT INTO application_stage_history (application_id, from_status, to_status, user_confirmed, note)
        VALUES (?, '', 'INTERESTED', 1, 'Shortlisted via Save')
      `).run(ins.lastInsertRowid);
    }
  }

  const updated = db.prepare("SELECT * FROM opportunities WHERE id=?").get(Number(req.params.id));
  const [scored] = attachMatchScores([updated]);
  res.json(scored);
});

app.delete("/api/opportunities/:id", (req, res) => {
  const r = db.prepare("DELETE FROM opportunities WHERE id=?").run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true, deleted: req.params.id });
});

// 3. Researchers & Labs (Phase 6 — Linked to Organizations & Opportunities; leads stay distinct from vacancies)
app.get("/api/researchers", (req, res) => {
  let rows = all(`
    SELECT r.*, o.location AS org_location, o.website AS org_website
    FROM researchers r
    LEFT JOIN organizations o ON r.organization_id = o.id OR LOWER(r.organization) = LOWER(o.name)
    ORDER BY r.id DESC
  `);
  const q = String(req.query.q || "").trim().toLowerCase();
  const org = String(req.query.organization || "").trim().toLowerCase();
  const signal = String(req.query.signal_status || "").trim();

  if (q) {
    rows = rows.filter(r =>
      [r.name, r.organization, r.department, r.research_areas, r.notes].join(" ").toLowerCase().includes(q)
    );
  }
  if (org) rows = rows.filter(r => r.organization.toLowerCase() === org);
  if (signal) rows = rows.filter(r => r.signal_status === signal);

  rows = rows.map(r => {
    const linked = db.prepare(`
      SELECT opp.id, opp.title, opp.application_status, opp.deadline, ro.relationship_type
      FROM researcher_opportunities ro
      JOIN opportunities opp ON ro.opportunity_id = opp.id
      WHERE ro.researcher_id = ?
    `).all(r.id);
    const orgOpps = linked.length === 0
      ? db.prepare("SELECT id, title, application_status, deadline, 'SAME_ORGANIZATION' AS relationship_type FROM opportunities WHERE LOWER(organization) = LOWER(?) LIMIT 3").all(r.organization)
      : [];
    return {
      ...r,
      is_confirmed_vacancy: r.signal_status === "CONFIRMED_OPEN",
      linked_opportunities: linked.length > 0 ? linked : orgOpps
    };
  });

  res.json(rows);
});

app.post("/api/researchers", (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.organization) return res.status(400).json({ error: "Name and organization required" });

  const orgRow = db.prepare("SELECT id FROM organizations WHERE LOWER(name) = LOWER(?)").get(b.organization);
  const r = db.prepare(`
    INSERT INTO researchers (
      name, organization, organization_id, department, designation, research_areas,
      profile_url, lab_url, email, signal_status, recruitment_evidence, notes
    ) VALUES (
      @name, @organization, @organization_id, @department, @designation, @research_areas,
      @profile_url, @lab_url, @email, @signal_status, @recruitment_evidence, @notes
    )
  `).run({
    name: b.name,
    organization: b.organization,
    organization_id: orgRow ? orgRow.id : null,
    department: b.department || "",
    designation: b.designation || "",
    research_areas: b.research_areas || "",
    profile_url: b.profile_url || null,
    lab_url: b.lab_url || null,
    email: b.email || "",
    signal_status: b.signal_status || "RESEARCH_LEAD",
    recruitment_evidence: b.recruitment_evidence || "",
    notes: b.notes || ""
  });

  res.status(201).json(db.prepare("SELECT * FROM researchers WHERE id=?").get(r.lastInsertRowid));
});

app.post("/api/researchers/:id/link-opportunity", (req, res) => {
  const b = req.body || {};
  if (!b.opportunity_id) return res.status(400).json({ error: "opportunity_id required" });
  db.prepare(`
    INSERT INTO researcher_opportunities (researcher_id, opportunity_id, relationship_type, evidence_snippet)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(researcher_id, opportunity_id) DO UPDATE SET relationship_type = excluded.relationship_type
  `).run(Number(req.params.id), Number(b.opportunity_id), b.relationship_type || "HOST_LAB", b.evidence_snippet || "");
  res.status(201).json({ ok: true });
});

app.patch("/api/researchers/:id", (req, res) => {
  const b = req.body || {};
  const allowed = ["name", "organization", "department", "designation", "research_areas", "profile_url", "lab_url", "email", "signal_status", "recruitment_evidence", "notes", "saved"];
  const keys = allowed.filter(k => b[k] !== undefined);
  if (!keys.length) return res.status(400).json({ error: "No supported fields" });

  const sets = keys.map(k => `${k}=@${k}`).join(", ");
  const result = db.prepare(`UPDATE researchers SET ${sets} WHERE id=@id`).run({ ...b, id: Number(req.params.id) });
  if (!result.changes) return res.status(404).json({ error: "Researcher not found" });

  res.json(db.prepare("SELECT * FROM researchers WHERE id=?").get(Number(req.params.id)));
});

// Phase 6 / P2: Automated Researcher Discovery & Linking
app.post("/api/researchers/sync-links", (_, res) => {
  const result = syncResearcherOpportunityLinks(db);
  res.json({ ok: true, ...result });
});

app.post("/api/researchers/discover", rateLimit(10, 15 * 60 * 1000), async (req, res) => {
  const b = req.body || {};
  try {
    let sourcesScanned = 0;
    let totalCreated = 0;
    let totalUpdated = 0;

    if (b.url) {
      const resp = await safeFetch(b.url, { timeoutMs: 10000 });
      if (resp.ok && resp.text) {
        const leads = extractResearchersFromHtml(resp.text, {
          url: b.url,
          organization: b.organization || "Academic Research Institution",
          department: b.department || ""
        });
        const r = upsertDiscoveredResearchers(db, leads);
        totalCreated += r.created;
        totalUpdated += r.updated;
        sourcesScanned = 1;
      }
    } else {
      const dirSources = db.prepare(`
        SELECT * FROM sources
        WHERE status = 'APPROVED' AND source_type IN ('FACULTY_DIRECTORY', 'LAB_PAGE', 'DEPARTMENT_PAGE')
        LIMIT 12
      `).all();
      for (const src of dirSources) {
        try {
          const resp = await safeFetch(src.url, {
            timeoutMs: 9000,
            allowedDomains: src.allowed_domain ? [src.allowed_domain] : null
          });
          if (resp.ok && resp.text) {
            const leads = extractResearchersFromHtml(resp.text, { url: src.url, organization: src.organization });
            const r = upsertDiscoveredResearchers(db, leads);
            totalCreated += r.created;
            totalUpdated += r.updated;
            sourcesScanned++;
          }
        } catch {}
      }
    }

    const linkRes = syncResearcherOpportunityLinks(db);
    res.json({ ok: true, sourcesScanned, created: totalCreated, updated: totalUpdated, linksCreated: linkRes.linksCreated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Grounded cold-outreach draft for a specific researcher (manual review only; never auto-sends)
app.post("/api/researchers/:id/outreach-draft", rateLimit(20, 15 * 60 * 1000), async (req, res) => {
  const r = db.prepare("SELECT * FROM researchers WHERE id=?").get(Number(req.params.id));
  if (!r) return res.status(404).json({ error: "Researcher not found" });

  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const projects = db.prepare("SELECT title, tech_stack, description FROM profile_projects WHERE profile_id=1 ORDER BY id DESC LIMIT 3").all();
  const projText = projects.length
    ? projects.map(p => `${p.title}${p.tech_stack ? ` (${p.tech_stack})` : ""}`).join("; ")
    : "[Add a real project in My Profile before sending]";

  let draft = `[DRAFT — DO NOT SEND AUTOMATICALLY · REVIEW & COPY TO EMAIL CLIENT]
Subject: Undergraduate Research Internship Inquiry (${r.research_areas ? r.research_areas.split(",")[0].trim() : "Research"}) — ${profile.name || "Applicant"}

Dear ${r.name},

I am ${profile.name || "an undergraduate student"}, currently in Year ${profile.current_year || 2} of ${profile.degree || "B.Tech"} (${profile.branch || "CSE"}) at ${profile.institution || "my university"}${profile.cgpa ? ` (CGPA: ${profile.cgpa}/10)` : ""}.

I am writing regarding potential ${profile.target_season || "Summer 2027"} undergraduate research opportunities in your group at ${r.organization}${r.research_areas ? ` focusing on ${r.research_areas}` : ""}. My hands-on background includes ${profile.skills || "core computing"}, including work on ${projText}.

[USER ACTION REQUIRED: Mention 1 specific paper or project from ${r.lab_url || r.profile_url || "the lab's official webpage"} that you have personally read.]

My CV is attached for your consideration. Thank you for your time.
Sincerely,
${profile.name || "Applicant"}`;

  let providerModel = "deterministic-template";
  if (!req.body?.skipAi) {
    try {
      const ai = await generateStructuredJson({
        prompt: `Draft a concise, respectful 140-word undergraduate cold outreach email to ${r.name} (${r.organization}, research areas: ${r.research_areas}). Use ONLY facts below. Never claim the student read a specific paper—leave a [USER ACTION] bracket for that. Return JSON: {"subject": "...", "body": "..."}. Student: ${profile.name}, ${profile.degree} ${profile.branch}, ${profile.institution}, CGPA ${profile.cgpa}, Skills: ${profile.skills}, Projects: ${JSON.stringify(projects)}.`,
        db,
        actorKey: req.ip || "researcher-outreach",
        userApiKey: req.get("X-User-AI-Key") || "",
        timeoutMs: 5500
      });
      if (ai.ok && ai.data && ai.data.body) {
        draft = `[DRAFT — DO NOT SEND AUTOMATICALLY · REVIEW & COPY TO EMAIL CLIENT]\nSubject: ${ai.data.subject || `Research Inquiry — ${profile.name}`}\n\n${ai.data.body}`;
        providerModel = `${ai.provider}/${ai.model}`;
      }
    } catch {}
  }

  res.json({
    ok: true,
    researcher_id: r.id,
    email: r.email || "",
    provider_model: providerModel,
    draft
  });
});

// 4. Institutions Directory (PRD Section 3.2 & Section 10.4)
app.get("/api/organizations", (_, res) => {
  const orgs = all("SELECT * FROM organizations ORDER BY organization_type, name");
  const enriched = orgs.map(org => {
    const oppsCount = db.prepare("SELECT COUNT(*) AS n FROM opportunities WHERE organization=?").get(org.name).n;
    const resCount = db.prepare("SELECT COUNT(*) AS n FROM researchers WHERE organization=?").get(org.name).n;
    const sourcesCount = db.prepare("SELECT COUNT(*) AS n FROM sources WHERE organization=?").get(org.name).n;
    const approvedSourcesCount = db.prepare("SELECT COUNT(*) AS n FROM sources WHERE organization=? AND status='APPROVED'").get(org.name).n;
    return {
      ...org,
      stats: {
        opportunities: oppsCount,
        researchers: resCount,
        sources: sourcesCount,
        approvedSources: approvedSourcesCount
      }
    };
  });
  res.json(enriched);
});

// 5. Source Registry (PRD Section 6 FR-02 & Section 10.5)
app.get("/api/sources", (req, res) => {
  const where = req.query.status ? "WHERE status=?" : "";
  const rows = req.query.status
    ? db.prepare(`SELECT * FROM sources ${where} ORDER BY organization, name`).all(String(req.query.status))
    : all("SELECT * FROM sources ORDER BY organization, name");

  const snapMap = new Map();
  for (const s of db.prepare("SELECT source_id, change_type, diff_summary, needs_review, created_at FROM source_snapshots ORDER BY id DESC").all()) {
    if (!snapMap.has(s.source_id)) snapMap.set(s.source_id, s);
  }
  res.json(rows.map(r => ({ ...r, latest_diff: snapMap.get(r.id) || null })));
});

app.post("/api/sources", async (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.organization || !b.url) return res.status(400).json({ error: "Name, organization and URL required" });
  let parsed;
  try { parsed = new URL(b.url); } catch { return res.status(400).json({ error: "Enter a valid absolute URL" }); }
  if (!["https:", "http:"].includes(parsed.protocol)) return res.status(400).json({ error: "Only HTTP(S) source URLs are allowed" });

  try {
    const r = db.prepare(`
      INSERT INTO sources (
        name, organization, source_type, url, frequency, status, trust_level,
        organization_type, allowed_domain, review_note
      ) VALUES (
        @name, @organization, @source_type, @url, @frequency, 'PENDING_REVIEW',
        'USER_ADDED_UNVERIFIED', @organization_type, @allowed_domain, @review_note
      )
    `).run({
      name: b.name,
      organization: b.organization,
      source_type: b.source_type || "OFFICIAL_PAGE",
      url: parsed.toString(),
      frequency: b.frequency || "WEEKLY",
      organization_type: b.organization_type || "OTHER",
      allowed_domain: parsed.hostname,
      review_note: "Evaluating source authenticity with AI..."
    });

    const newSource = db.prepare("SELECT * FROM sources WHERE id=?").get(r.lastInsertRowid);
    
    // Evaluate authenticity with AI (Auto-approve if > 85%, otherwise PENDING_REVIEW)
    const auditRes = await auditAndApplySourceApproval(newSource, db, {
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || ""
    });
    const finalized = db.prepare("SELECT * FROM sources WHERE id=?").get(r.lastInsertRowid);

    res.status(201).json({
      ...finalized,
      ai_audit: auditRes
    });
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return res.status(409).json({ error: "This URL is already registered" });
    throw e;
  }
});

// AI Source Authenticity Verification & Auto-Approval (Batch Audit)
app.post("/api/sources/ai-audit", rateLimit(10, 15 * 60 * 1000), async (req, res) => {
  try {
    const sourcesToAudit = all("SELECT * FROM sources WHERE status = 'PENDING_REVIEW' OR status IS NULL");
    let autoApprovedCount = 0;
    let pendingCount = 0;
    const results = [];

    for (const source of sourcesToAudit) {
      const outcome = await auditAndApplySourceApproval(source, db, {
        actorKey: req.ip || "local",
        userApiKey: req.get("X-User-AI-Key") || ""
      });
      if (outcome.auto_approved) {
        autoApprovedCount++;
      } else {
        pendingCount++;
      }
      results.push(outcome);
    }

    res.json({
      ok: true,
      totalAudited: sourcesToAudit.length,
      autoApprovedCount,
      pendingCount,
      threshold: "85%",
      results
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Single Source AI Authenticity Check & Auto-Approval
app.post("/api/sources/:id/ai-verify", rateLimit(25, 15 * 60 * 1000), async (req, res) => {
  const source = db.prepare("SELECT * FROM sources WHERE id=?").get(Number(req.params.id));
  if (!source) return res.status(404).json({ error: "Source not found" });

  try {
    const auditResult = await auditAndApplySourceApproval(source, db, {
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || ""
    });
    const updated = db.prepare("SELECT * FROM sources WHERE id=?").get(Number(req.params.id));
    res.json({
      ok: true,
      source: updated,
      ai_audit: auditResult
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/sources/:id", (req, res) => {
  const b = req.body || {};
  const allowed = ["status", "frequency", "source_type", "name", "organization", "allowed_path_prefix", "review_note"];
  const keys = allowed.filter(k => b[k] !== undefined);
  if (!keys.length) return res.status(400).json({ error: "No supported source fields supplied" });

  if (b.status && !["PENDING_REVIEW", "APPROVED", "PAUSED", "REJECTED"].includes(b.status)) {
    return res.status(400).json({ error: "Invalid source status" });
  }
  if (b.frequency && !["DAILY", "WEEKLY", "MONTHLY", "MANUAL"].includes(b.frequency)) {
    return res.status(400).json({ error: "Invalid check frequency" });
  }

  const sets = keys.map(k => `${k}=@${k}`).join(", ");
  const result = db.prepare(`UPDATE sources SET ${sets} WHERE id=@id`).run({ ...b, id: Number(req.params.id) });
  if (!result.changes) return res.status(404).json({ error: "Source not found" });

  res.json(db.prepare("SELECT * FROM sources WHERE id=?").get(Number(req.params.id)));
});

// Check a single source on-demand (Safe Fetch & Parse)
app.post("/api/sources/:id/check", async (req, res) => {
  try {
    const result = await fetcher.checkSource(Number(req.params.id));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get check history for a source
app.get("/api/sources/:id/checks", (req, res) => {
  const checks = db.prepare("SELECT * FROM source_checks WHERE source_id=? ORDER BY id DESC LIMIT 20").all(Number(req.params.id));
  res.json(checks);
});

// 6. Discovery Engine (PRD Phase 2 & FR-03)
app.get("/api/discovery/stats", (_, res) => {
  res.json(discovery.getDiscoveryStats());
});

app.get("/api/discovery/queries", (_, res) => {
  res.json(discovery.getQueries());
});

app.get("/api/discovery/launchers", (_, res) => {
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  res.json({
    launchers: buildPersonalizedSearchLaunchers(profile, db)
  });
});

app.get("/api/discovery/urls", (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  const rows = status
    ? db.prepare("SELECT * FROM discovered_urls WHERE status=? ORDER BY id DESC LIMIT 100").all(status)
    : all("SELECT * FROM discovered_urls ORDER BY id DESC LIMIT 100");
  res.json(rows);
});

app.post("/api/discovery/run", rateLimit(10, 15 * 60 * 1000), async (req, res) => {
  const { run_type, query, specs, autoIngest, ingestLimit, allowAggregators, useGeminiGrounding } = req.body || {};
  try {
    const runResult = await discovery.runDiscovery(run_type || "SEARCH", query || null, {
      specs: specs || {},
      autoIngest: autoIngest !== false,
      ingestLimit: Number(ingestLimit) || 15,
      allowAggregators: Boolean(allowAggregators),
      useGeminiGrounding: Boolean(useGeminiGrounding),
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || ""
    });
    res.json(runResult);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/discovery/ingest", rateLimit(15, 15 * 60 * 1000), async (req, res) => {
  const { limit, allowAggregators } = req.body || {};
  try {
    const result = await discovery.processDiscoveryQueue({
      limit: Number(limit) || 15,
      allowAggregators: Boolean(allowAggregators)
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/discovery/urls/:id/ingest", rateLimit(30, 15 * 60 * 1000), async (req, res) => {
  const row = db.prepare("SELECT * FROM discovered_urls WHERE id=?").get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: "Discovered URL not found" });
  try {
    const outcome = await refineAndIngestCandidate(db, row, { allowAggregators: true });
    if (outcome.status === "EXTRACTED") {
      db.prepare("UPDATE discovered_urls SET status='EXTRACTED', opportunity_id=?, authenticity_score=? WHERE id=?")
        .run(outcome.opportunity_id, outcome.authenticity_score || row.authenticity_score || 0, row.id);
    } else {
      db.prepare("UPDATE discovered_urls SET status='IGNORED', rejection_reason=? WHERE id=?")
        .run(outcome.reason || "Rejected", row.id);
    }
    res.json({ ok: true, ...outcome });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6b. Third-Party Internship Verifier, Lookup & Suitability Evaluator
app.post("/api/evaluate-internship", rateLimit(25, 15 * 60 * 1000), async (req, res) => {
  const b = req.body || {};
  try {
    const report = await evaluateExternalInternship(db, {
      url: b.url,
      description: b.description,
      imageBase64: b.imageBase64,
      imageMimeType: b.imageMimeType
    }, {
      skipWebLookup: Boolean(b.skipWebLookup),
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || ""
    });

    if (!report.ok) {
      return res.status(422).json(report);
    }

    if (b.saveToCatalog) {
      const saved = upsertOpportunity(db, report.extracted);
      report.saved_opportunity = saved;
    }

    res.json(report);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 7. Applications Tracking Pipeline & Versioned Application Kits (Phase 3 & 4)
app.get("/api/applications", (_, res) => {
  const rows = all(`
    SELECT a.*, o.title, o.organization, o.category, o.deadline, o.official_url, o.funding
    FROM applications a
    JOIN opportunities o ON a.opportunity_id = o.id
    ORDER BY a.updated_at DESC
  `).map(row => ({
    ...row,
    history: db.prepare("SELECT * FROM application_stage_history WHERE application_id=? ORDER BY id DESC").all(row.id),
    latest_kit: formatKitRow(db.prepare("SELECT * FROM application_kits WHERE opportunity_id=? ORDER BY id DESC LIMIT 1").get(row.opportunity_id))
  }));
  res.json(rows);
});

app.post("/api/applications", (req, res) => {
  const b = req.body || {};
  if (!b.opportunity_id) return res.status(400).json({ error: "Opportunity ID required" });

  const oppId = Number(b.opportunity_id);
  const existing = db.prepare("SELECT * FROM applications WHERE opportunity_id=?").get(oppId);
  if (existing) {
    if (b.idempotent) {
      const fullExisting = db.prepare(`
        SELECT a.*, o.title, o.organization, o.category, o.deadline, o.official_url, o.funding
        FROM applications a JOIN opportunities o ON a.opportunity_id = o.id WHERE a.id=?
      `).get(existing.id);
      return res.status(200).json(fullExisting);
    }
    return res.status(409).json({ error: "Opportunity is already being tracked in your applications" });
  }

  const targetStatus = b.status || "INTERESTED";
  if (targetStatus === "APPLIED" && !b.user_confirmed_submission) {
    return res.status(400).json({
      error: "Explicit user confirmation required before recording APPLIED status.",
      needs_user_confirmation: true
    });
  }

  const appliedDate = targetStatus === "APPLIED"
    ? (b.applied_date || new Date().toISOString().split("T")[0])
    : null;

  let submittedKitId = null;
  let submittedSnap = "{}";
  if (targetStatus === "APPLIED") {
    const latestKit = db.prepare("SELECT * FROM application_kits WHERE opportunity_id=? ORDER BY id DESC LIMIT 1").get(oppId);
    if (latestKit) {
      submittedKitId = latestKit.id;
      submittedSnap = JSON.stringify({
        kit_id: latestKit.id,
        template_version: latestKit.template_version,
        provider_model: latestKit.provider_model,
        sop_draft: latestKit.sop_draft,
        outreach_draft: latestKit.outreach_draft,
        captured_at: new Date().toISOString()
      });
    }
  }

  const r = db.prepare(`
    INSERT INTO applications (opportunity_id, status, applied_date, follow_up_date, notes, portal_login_info, submitted_kit_id, submitted_snapshot_json)
    VALUES (@opportunity_id, @status, @applied_date, @follow_up_date, @notes, @portal_login_info, @submitted_kit_id, @submitted_snapshot_json)
  `).run({
    opportunity_id: oppId,
    status: targetStatus,
    applied_date: appliedDate,
    follow_up_date: b.follow_up_date || null,
    notes: b.notes || "",
    portal_login_info: b.portal_login_info || "",
    submitted_kit_id: submittedKitId,
    submitted_snapshot_json: submittedSnap
  });

  db.prepare(`
    INSERT INTO application_stage_history (application_id, from_status, to_status, user_confirmed, note)
    VALUES (?, '', ?, ?, ?)
  `).run(r.lastInsertRowid, targetStatus, b.user_confirmed_submission ? 1 : 0, b.notes || "Created tracker entry");

  if (b.follow_up_date) reminders.generateReminders();

  const inserted = db.prepare(`
    SELECT a.*, o.title, o.organization, o.category, o.deadline, o.official_url, o.funding
    FROM applications a
    JOIN opportunities o ON a.opportunity_id = o.id
    WHERE a.id=?
  `).get(r.lastInsertRowid);

  res.status(201).json(inserted);
});

app.patch("/api/applications/:id", (req, res) => {
  const b = req.body || {};
  const appId = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM applications WHERE id=?").get(appId);
  if (!existing) return res.status(404).json({ error: "Application not found" });

  const allowed = ["status", "applied_date", "follow_up_date", "notes", "portal_login_info"];
  const keys = allowed.filter(k => b[k] !== undefined);
  if (!keys.length) return res.status(400).json({ error: "No supported fields" });

  const patchData = { ...b, id: appId };

  // Enforce explicit user confirmation before setting APPLIED & stamping applied_date
  if (b.status === "APPLIED" && existing.status !== "APPLIED") {
    if (!b.user_confirmed_submission) {
      return res.status(400).json({
        error: "Explicit user confirmation required before marking as APPLIED.",
        needs_user_confirmation: true
      });
    }
    const todayStr = new Date().toISOString().split("T")[0];
    if (!b.applied_date) {
      patchData.applied_date = todayStr;
      if (!keys.includes("applied_date")) keys.push("applied_date");
    }
    if (!b.follow_up_date && !existing.follow_up_date) {
      const followDate = new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0];
      patchData.follow_up_date = followDate;
      if (!keys.includes("follow_up_date")) keys.push("follow_up_date");
    }
    const latestKit = db.prepare("SELECT * FROM application_kits WHERE opportunity_id=? ORDER BY id DESC LIMIT 1").get(existing.opportunity_id);
    if (latestKit) {
      patchData.submitted_kit_id = latestKit.id;
      patchData.submitted_snapshot_json = JSON.stringify({
        kit_id: latestKit.id,
        template_version: latestKit.template_version,
        provider_model: latestKit.provider_model,
        sop_draft: latestKit.sop_draft,
        outreach_draft: latestKit.outreach_draft,
        captured_at: new Date().toISOString()
      });
      if (!keys.includes("submitted_kit_id")) keys.push("submitted_kit_id");
      if (!keys.includes("submitted_snapshot_json")) keys.push("submitted_snapshot_json");
    }
  }

  const sets = keys.map(k => `${k}=@${k}`).join(", ") + ", updated_at=CURRENT_TIMESTAMP";
  db.prepare(`UPDATE applications SET ${sets} WHERE id=@id`).run(patchData);

  if (b.status && b.status !== existing.status) {
    db.prepare(`
      INSERT INTO application_stage_history (application_id, from_status, to_status, user_confirmed, note)
      VALUES (?, ?, ?, ?, ?)
    `).run(appId, existing.status, b.status, b.user_confirmed_submission ? 1 : 0, b.notes || "");
  }

  if (patchData.follow_up_date) reminders.generateReminders();

  const updated = db.prepare(`
    SELECT a.*, o.title, o.organization, o.category, o.deadline, o.official_url, o.funding
    FROM applications a
    JOIN opportunities o ON a.opportunity_id = o.id
    WHERE a.id=?
  `).get(appId);

  res.json({
    ...updated,
    history: db.prepare("SELECT * FROM application_stage_history WHERE application_id=? ORDER BY id DESC").all(appId)
  });
});

app.delete("/api/applications/:id", (req, res) => {
  const r = db.prepare("DELETE FROM applications WHERE id=?").run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true, deleted: req.params.id });
});

// Phase 3 & Studio Intelligence: Explicit Versioned Application Kit Endpoints (Never auto-sends/submits)
app.get("/api/opportunities/:id/studio-context", (req, res) => {
  try {
    const hours = req.query.hours_per_day ? Number(req.query.hours_per_day) : undefined;
    const deadlineOverride = req.query.deadline_override ? String(req.query.deadline_override) : undefined;
    const ctx = buildPersonalizationContext(db, Number(req.params.id), {
      constraints: { hours_per_day: hours, deadline_override: deadlineOverride }
    });
    res.json({
      student_summary: {
        name: ctx.student.name,
        degree: ctx.student.degree,
        branch: ctx.student.branch,
        institution: ctx.student.institution,
        cgpa: ctx.student.cgpa,
        projects_count: ctx.student.projects.length,
        experiences_count: ctx.student.experiences.length,
        publications_count: ctx.student.publications.length,
        has_coursework: Boolean(ctx.student.coursework),
        has_research_interests: Boolean(ctx.student.research_interests),
        github: ctx.student.portfolio_links?.github || ""
      },
      opportunity_summary: {
        id: ctx.opportunity.id,
        title: ctx.opportunity.title,
        organization: ctx.opportunity.organization,
        department: ctx.opportunity.department,
        deadline: ctx.opportunity.deadline,
        verification_status: ctx.opportunity.verification_status,
        eligibility_status: ctx.match.eligibility?.status,
        relevance_score: ctx.match.relevance_score,
        researchers_count: ctx.organization_context.researchers.length,
        has_confirmed_faculty_vacancy: ctx.organization_context.has_confirmed_faculty_vacancy
      },
      constraints: ctx.constraints,
      quality_checks: ctx.quality_checks,
      versions: ctx.versions
    });
  } catch (err) {
    res.status(err.message === "Opportunity not found" ? 404 : 400).json({ error: err.message });
  }
});

app.get("/api/opportunities/:id/kits", (req, res) => {
  const rows = db.prepare("SELECT * FROM application_kits WHERE opportunity_id=? ORDER BY id DESC").all(Number(req.params.id));
  res.json(rows.map(formatKitRow));
});

app.post("/api/opportunities/:id/kit", rateLimit(20, 15 * 60 * 1000), async (req, res) => {
  try {
    const kit = await generateApplicationKit(db, Number(req.params.id), {
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || "",
      skipAi: Boolean(req.body && req.body.skipAi),
      constraints: req.body?.constraints || {}
    });
    res.status(201).json(kit);
  } catch (err) {
    res.status(err.message === "Opportunity not found" ? 404 : 400).json({ error: err.message });
  }
});

app.post("/api/kits/:id/regenerate-section", rateLimit(30, 15 * 60 * 1000), async (req, res) => {
  try {
    const b = req.body || {};
    const updated = await regenerateKitSection(db, Number(req.params.id), String(b.section || ""), {
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || "",
      skipAi: Boolean(b.skipAi),
      confirmOverwrite: Boolean(b.confirmOverwrite),
      constraints: b.constraints || {}
    });
    res.json(updated);
  } catch (err) {
    if (err.code === "EDIT_CONFLICT") {
      return res.status(409).json({ error: err.message, edit_conflict: true });
    }
    res.status(err.message === "Kit not found" ? 404 : 400).json({ error: err.message });
  }
});

app.post("/api/kits/:id/restore-revision", (req, res) => {
  const kitId = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM application_kits WHERE id=?").get(kitId);
  if (!existing) return res.status(404).json({ error: "Kit not found" });

  const b = req.body || {};
  const revisions = (() => { try { return JSON.parse(existing.revisions_json || "[]"); } catch { return []; } })();
  const rev = revisions.find(r => r.id === b.revision_id) || revisions[Number(b.index) || 0];
  if (!rev || !rev.snapshot) return res.status(404).json({ error: "Revision snapshot not found" });

  const currentPayloads = (() => { try { return JSON.parse(existing.tool_payloads_json || "{}"); } catch { return {}; } })();
  const nextRevs = [{
    id: `rev-pre-restore-${Date.now()}`,
    label: `Before restoring "${rev.label || rev.id}"`,
    source: "pre-restore",
    created_at: new Date().toISOString(),
    snapshot: { ...currentPayloads }
  }, ...revisions].slice(0, 15);

  const restoredPayloads = { ...currentPayloads, ...rev.snapshot };
  const ctx = buildPersonalizationContext(db, existing.opportunity_id);
  const fallback = buildDeterministicKit({
    profile: ctx.student,
    projects: ctx.student.projects,
    experiences: ctx.student.experiences,
    publications: ctx.student.publications,
    opp: ctx.opportunity,
    evidence: ctx.opportunity.evidence,
    match: ctx.match
  });
  const synced = syncLegacyColumnsFromPayloads(restoredPayloads, ctx, fallback);

  db.prepare(`
    UPDATE application_kits SET
      brief_json=@brief_json, resume_suggestions_json=@resume_suggestions_json, sop_draft=@sop_draft,
      project_pitch=@project_pitch, portal_answers_json=@portal_answers_json, outreach_draft=@outreach_draft,
      checklist_json=@checklist_json, skill_gap_plan_json=@skill_gap_plan_json, resume_diffs_json=@resume_diffs_json,
      follow_up_drafts_json=@follow_up_drafts_json, noc_lor_drafts_json=@noc_lor_drafts_json,
      roadmap_json=@roadmap_json, tool_payloads_json=@tool_payloads_json, revisions_json=@revisions_json,
      updated_at=CURRENT_TIMESTAMP
    WHERE id=@id
  `).run({
    id: kitId,
    brief_json: JSON.stringify(synced.brief),
    resume_suggestions_json: JSON.stringify(synced.resumeSuggestions),
    sop_draft: synced.sopDraft,
    project_pitch: synced.projectPitch,
    portal_answers_json: JSON.stringify(synced.portalAnswers),
    outreach_draft: synced.outreachDraft,
    checklist_json: JSON.stringify(synced.checklist),
    skill_gap_plan_json: JSON.stringify(synced.skillGapPlan),
    resume_diffs_json: JSON.stringify(synced.resumeDiffs),
    follow_up_drafts_json: JSON.stringify(synced.followUpDrafts),
    noc_lor_drafts_json: JSON.stringify(synced.nocLorDrafts),
    roadmap_json: JSON.stringify(synced.roadmap),
    tool_payloads_json: JSON.stringify(restoredPayloads),
    revisions_json: JSON.stringify(nextRevs)
  });

  res.json(formatKitRow(db.prepare("SELECT * FROM application_kits WHERE id=?").get(kitId)));
});

app.patch("/api/kits/:id", (req, res) => {
  const b = req.body || {};
  const kitId = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM application_kits WHERE id=?").get(kitId);
  if (!existing) return res.status(404).json({ error: "Kit not found" });

  const safeJ = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
  const payloads = safeJ(existing.tool_payloads_json, {});
  const meta = safeJ(existing.generation_meta_json, {});
  const edited = new Set(safeJ(existing.edited_sections_json, []));
  const revisions = safeJ(existing.revisions_json, []);

  // Optional revision snapshot before applying user edits
  if (b.save_revision) {
    revisions.unshift({
      id: `rev-user-${Date.now()}`,
      label: b.revision_label || `Manual save (${new Date().toLocaleTimeString()})`,
      source: "user-save",
      created_at: new Date().toISOString(),
      snapshot: safeJ(existing.tool_payloads_json, {})
    });
  }

  // Apply structured tool_payloads_patch if supplied
  if (b.tool_payloads_patch && typeof b.tool_payloads_patch === "object") {
    for (const [sec, val] of Object.entries(b.tool_payloads_patch)) {
      if (Array.isArray(val) || typeof val !== "object" || val === null) {
        payloads[sec] = val;
      } else {
        payloads[sec] = { ...(payloads[sec] || {}), ...val };
      }
      edited.add(sec);
      meta[sec] = { ...(meta[sec] || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
    }
  }

  // Sync legacy patch fields back into tool_payloads as well
  if (b.sop_draft !== undefined) {
    payloads.sop = { ...(payloads.sop || {}), full_draft: String(b.sop_draft) };
    edited.add("sop");
    meta.sop = { ...(meta.sop || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
  }
  if (b.project_pitch !== undefined) {
    payloads.pitch = { ...(payloads.pitch || {}), editable_summary: String(b.project_pitch) };
    edited.add("pitch");
    meta.pitch = { ...(meta.pitch || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
  }
  if (b.outreach_draft !== undefined) {
    payloads.outreach = { ...(payloads.outreach || {}), detailed_email: String(b.outreach_draft) };
    edited.add("outreach");
    meta.outreach = { ...(meta.outreach || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
  }
  if (b.portal_answers !== undefined) {
    payloads.questions = b.portal_answers;
    edited.add("questions");
    meta.questions = { ...(meta.questions || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
  }
  if (b.roadmap !== undefined) {
    payloads.roadmap = b.roadmap;
    edited.add("roadmap");
    meta.roadmap = { ...(meta.roadmap || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
  }
  if (b.checklist !== undefined) {
    payloads.checklist = b.checklist;
    edited.add("checklist");
    meta.checklist = { ...(meta.checklist || {}), status: "USER_EDITED", updated_at: new Date().toISOString() };
  }

  const ctx = buildPersonalizationContext(db, existing.opportunity_id);
  const grounding = detectUnsupportedClaims(payloads, ctx);
  for (const sec of edited) {
    if (meta[sec]) meta[sec].unsupported_flags = grounding.warnings;
  }

  const nextSop = b.sop_draft !== undefined ? String(b.sop_draft) : (payloads.sop?.full_draft || existing.sop_draft);
  const nextPitch = b.project_pitch !== undefined ? String(b.project_pitch) : (payloads.pitch?.editable_summary || existing.project_pitch);
  const nextOutreach = b.outreach_draft !== undefined ? String(b.outreach_draft) : (payloads.outreach?.detailed_email || existing.outreach_draft);

  db.prepare(`
    UPDATE application_kits SET
      sop_draft = @sop_draft,
      project_pitch = @project_pitch,
      outreach_draft = @outreach_draft,
      portal_answers_json = @portal_answers_json,
      resume_suggestions_json = @resume_suggestions_json,
      checklist_json = @checklist_json,
      skill_gap_plan_json = @skill_gap_plan_json,
      roadmap_json = @roadmap_json,
      interview_prep_json = @interview_prep_json,
      tool_payloads_json = @tool_payloads_json,
      generation_meta_json = @generation_meta_json,
      edited_sections_json = @edited_sections_json,
      revisions_json = @revisions_json,
      user_notes = @user_notes,
      status = @status,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `).run({
    id: kitId,
    sop_draft: nextSop,
    project_pitch: nextPitch,
    outreach_draft: nextOutreach,
    portal_answers_json: b.portal_answers !== undefined ? JSON.stringify(b.portal_answers) : JSON.stringify(payloads.questions || safeJ(existing.portal_answers_json, [])),
    resume_suggestions_json: b.resume_suggestions !== undefined ? JSON.stringify(b.resume_suggestions) : existing.resume_suggestions_json,
    checklist_json: b.checklist !== undefined ? JSON.stringify(b.checklist) : JSON.stringify(payloads.checklist || safeJ(existing.checklist_json, [])),
    skill_gap_plan_json: b.skill_gap_plan !== undefined ? JSON.stringify(b.skill_gap_plan) : existing.skill_gap_plan_json,
    roadmap_json: b.roadmap !== undefined ? JSON.stringify(b.roadmap) : JSON.stringify(payloads.roadmap || safeJ(existing.roadmap_json, [])),
    interview_prep_json: b.interview_prep !== undefined ? JSON.stringify(b.interview_prep) : existing.interview_prep_json,
    tool_payloads_json: JSON.stringify(payloads),
    generation_meta_json: JSON.stringify(meta),
    edited_sections_json: JSON.stringify([...edited]),
    revisions_json: JSON.stringify(revisions.slice(0, 15)),
    user_notes: b.user_notes !== undefined ? String(b.user_notes) : existing.user_notes,
    status: b.status === "REVIEWED" ? "REVIEWED" : (b.status === "DRAFT" ? "DRAFT" : existing.status)
  });

  res.json(formatKitRow(db.prepare("SELECT * FROM application_kits WHERE id=?").get(kitId)));
});

// 8. Deadlines & Reminders (PRD FR-11 & Section 10.8)
app.get("/api/reminders", (_, res) => {
  reminders.generateReminders();
  res.json(reminders.getReminders());
});

app.post("/api/reminders", (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.due_date) return res.status(400).json({ error: "Title and due date required" });

  const r = db.prepare(`
    INSERT INTO reminders (title, reminder_type, due_date, reference_id, reference_type)
    VALUES (?, ?, ?, ?, ?)
  `).run(b.title, b.reminder_type || "CUSTOM", b.due_date, b.reference_id || null, b.reference_type || "custom");

  res.status(201).json(db.prepare("SELECT * FROM reminders WHERE id=?").get(r.lastInsertRowid));
});

app.patch("/api/reminders/:id/dismiss", (req, res) => {
  reminders.dismiss(Number(req.params.id));
  res.json({ ok: true, dismissed: req.params.id });
});

// 9. Candidate Profile & Structured Resume Foundation (Phase 1)
function getFullProfile(profileId = 1) {
  const base = db.prepare("SELECT * FROM profile WHERE id=?").get(profileId) || {};
  let links = {};
  try { links = base.portfolio_links ? JSON.parse(base.portfolio_links) : {}; } catch { links = {}; }
  return {
    ...base,
    portfolio_links: links,
    projects: db.prepare("SELECT * FROM profile_projects WHERE profile_id=? ORDER BY id DESC").all(profileId),
    experiences: db.prepare("SELECT * FROM profile_experiences WHERE profile_id=? ORDER BY id DESC").all(profileId),
    publications: db.prepare("SELECT * FROM profile_publications WHERE profile_id=? ORDER BY id DESC").all(profileId),
    education: db.prepare("SELECT * FROM profile_education WHERE profile_id=? ORDER BY id DESC").all(profileId)
  };
}

function saveConfirmedProfileData(b, { markResumeUpload = false } = {}) {
  const existing = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const linksJson = typeof b.portfolio_links === "object" && b.portfolio_links !== null
    ? JSON.stringify(b.portfolio_links)
    : (typeof b.portfolio_links === "string" ? b.portfolio_links : (existing.portfolio_links || "{}"));

  db.prepare(`
    UPDATE profile SET
      name = @name,
      degree = @degree,
      branch = @branch,
      institution = @institution,
      current_year = @current_year,
      graduation_year = @graduation_year,
      cgpa = @cgpa,
      skills = @skills,
      languages = @languages,
      coursework = @coursework,
      technical_interests = @technical_interests,
      research_interests = @research_interests,
      preferred_locations = @preferred_locations,
      location_preference = @location_preference,
      willing_to_relocate = @willing_to_relocate,
      passport_held = @passport_held,
      open_to_international = @open_to_international,
      target_season = @target_season,
      funding_preference = @funding_preference,
      preferred_duration = @preferred_duration,
      availability = @availability,
      preferences = @preferences,
      bio = @bio,
      portfolio_links = @portfolio_links,
      email = @email,
      email_notifications_enabled = @email_notifications_enabled,
      email_digest_frequency = @email_digest_frequency,
      email_min_match_score = @email_min_match_score,
      email_include_outreach = @email_include_outreach,
      email_include_deadlines = @email_include_deadlines,
      target_roles = @target_roles,
      target_company_types = @target_company_types,
      weekly_outreach_goal = @weekly_outreach_goal,
      timezone = @timezone,
      country = @country,
      resume_consent = @resume_consent,
      raw_resume_retention = @raw_resume_retention,
      resume_uploaded_at = CASE WHEN @mark_resume_upload = 1 THEN CURRENT_TIMESTAMP ELSE resume_uploaded_at END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `).run({
    name: b.name || existing.name || "Student Researcher",
    degree: b.degree !== undefined ? b.degree : (existing.degree || "B.Tech"),
    branch: b.branch !== undefined ? b.branch : (existing.branch || "Computer Science and Engineering"),
    institution: b.institution !== undefined ? b.institution : (existing.institution || "MMMUT"),
    current_year: b.current_year ? Number(b.current_year) : (existing.current_year || 2),
    graduation_year: b.graduation_year ? Number(b.graduation_year) : (existing.graduation_year || 2029),
    cgpa: b.cgpa === null
      ? (markResumeUpload ? null : existing.cgpa)
      : (b.cgpa !== undefined && b.cgpa !== "" && !isNaN(parseFloat(b.cgpa)) ? parseFloat(b.cgpa) : existing.cgpa),
    skills: b.skills !== undefined ? b.skills : (existing.skills || ""),
    languages: b.languages !== undefined ? b.languages : (existing.languages || ""),
    coursework: b.coursework !== undefined ? b.coursework : (existing.coursework || ""),
    technical_interests: b.technical_interests !== undefined ? b.technical_interests : (existing.technical_interests || ""),
    research_interests: b.research_interests !== undefined ? b.research_interests : (existing.research_interests || ""),
    preferred_locations: b.preferred_locations || existing.preferred_locations || "India, Remote",
    location_preference: b.location_preference || b.preferred_locations || existing.location_preference || "India, Remote",
    willing_to_relocate: b.willing_to_relocate !== undefined ? (Number(b.willing_to_relocate) ? 1 : 0) : (existing.willing_to_relocate || 0),
    passport_held: b.passport_held !== undefined ? (Number(b.passport_held) ? 1 : 0) : (existing.passport_held ?? 1),
    open_to_international: b.open_to_international !== undefined ? (Number(b.open_to_international) ? 1 : 0) : (existing.open_to_international ?? 1),
    target_season: b.target_season || existing.target_season || "Summer 2027",
    funding_preference: b.funding_preference || existing.funding_preference || "PRIORITIZE_PAID",
    preferred_duration: b.preferred_duration !== undefined ? b.preferred_duration : (existing.preferred_duration || ""),
    availability: b.availability !== undefined ? b.availability : (existing.availability || ""),
    preferences: b.preferences !== undefined ? b.preferences : (existing.preferences || ""),
    bio: b.bio !== undefined ? b.bio : (existing.bio || ""),
    portfolio_links: linksJson,
    email: b.email !== undefined ? String(b.email).trim() : (existing.email || ""),
    email_notifications_enabled: b.email_notifications_enabled !== undefined ? (Number(b.email_notifications_enabled) ? 1 : 0) : (existing.email_notifications_enabled || 0),
    email_digest_frequency: b.email_digest_frequency !== undefined ? String(b.email_digest_frequency).toUpperCase() : (existing.email_digest_frequency || "WEEKLY"),
    email_min_match_score: b.email_min_match_score !== undefined ? Number(b.email_min_match_score) : (existing.email_min_match_score ?? 60),
    email_include_outreach: b.email_include_outreach !== undefined ? (Number(b.email_include_outreach) ? 1 : 0) : (existing.email_include_outreach ?? 1),
    email_include_deadlines: b.email_include_deadlines !== undefined ? (Number(b.email_include_deadlines) ? 1 : 0) : (existing.email_include_deadlines ?? 1),
    target_roles: b.target_roles !== undefined ? String(b.target_roles) : (existing.target_roles || "Software Engineering Intern, Backend Intern, AI/ML Intern, Cybersecurity Intern, Research Intern"),
    target_company_types: b.target_company_types !== undefined ? String(b.target_company_types).toUpperCase() : (existing.target_company_types || "ALL"),
    weekly_outreach_goal: b.weekly_outreach_goal !== undefined ? Math.max(1, Math.min(50, Number(b.weekly_outreach_goal) || 10)) : (existing.weekly_outreach_goal || 10),
    timezone: b.timezone || existing.timezone || "Asia/Kolkata",
    country: b.country || existing.country || "India",
    resume_consent: b.resume_consent !== undefined ? (b.resume_consent ? 1 : 0) : (existing.resume_consent || 0),
    raw_resume_retention: "NONE", // Never store raw resume body by default (Phase 1 privacy rule)
    mark_resume_upload: markResumeUpload ? 1 : 0
  });

  if (Array.isArray(b.projects)) {
    db.prepare("DELETE FROM profile_projects WHERE profile_id=1 AND source='resume'").run();
    const insP = db.prepare(`
      INSERT INTO profile_projects (profile_id, title, description, tech_stack, duration, link, source, verified_by_user)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const pr of b.projects.slice(0, 12)) {
      if (!pr || !pr.title) continue;
      insP.run(pr.title, pr.description || "", pr.tech_stack || "", pr.duration || "", pr.link || "", pr.source || "resume", b.resume_consent ? 1 : 0);
    }
  }

  if (Array.isArray(b.experiences)) {
    db.prepare("DELETE FROM profile_experiences WHERE profile_id=1 AND source='resume'").run();
    const insEx = db.prepare(`
      INSERT INTO profile_experiences (profile_id, organization, role, duration, description, source, verified_by_user)
      VALUES (1, ?, ?, ?, ?, ?, ?)
    `);
    for (const ex of b.experiences.slice(0, 12)) {
      if (!ex || (!ex.organization && !ex.role)) continue;
      insEx.run(ex.organization || "Organization", ex.role || "", ex.duration || "", ex.description || "", ex.source || "resume", b.resume_consent ? 1 : 0);
    }
  }

  if (Array.isArray(b.publications)) {
    db.prepare("DELETE FROM profile_publications WHERE profile_id=1 AND source='resume'").run();
    const insPub = db.prepare(`
      INSERT INTO profile_publications (profile_id, title, venue, year, link, authors, source, verified_by_user)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const pub of b.publications.slice(0, 12)) {
      if (!pub || !pub.title) continue;
      insPub.run(pub.title, pub.venue || "", pub.year || "", pub.link || "", pub.authors || "", pub.source || "resume", b.resume_consent ? 1 : 0);
    }
  }

  if (Array.isArray(b.education)) {
    db.prepare("DELETE FROM profile_education WHERE profile_id=1 AND source='resume'").run();
    const insEd = db.prepare(`
      INSERT INTO profile_education (profile_id, institution, degree, branch, start_year, end_year, cgpa, source, verified_by_user)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ed of b.education.slice(0, 6)) {
      if (!ed || !ed.institution) continue;
      insEd.run(ed.institution, ed.degree || "", ed.branch || "", ed.start_year || "", ed.end_year || "", ed.cgpa || "", ed.source || "resume", b.resume_consent ? 1 : 0);
    }
  }

  return getFullProfile(1);
}

app.get("/api/profile", (_, res) => {
  res.json(getFullProfile(1));
});

app.put("/api/profile", (req, res) => {
  const updated = saveConfirmedProfileData(req.body || {});
  res.json(updated);
});

// Upload and Parse PDF / Text Resume (Review-before-overwrite + Zero raw retention)
app.post("/api/profile/upload-resume", rateLimit(15, 15 * 60 * 1000), async (req, res) => {
  try {
    let resumeText = "";
    const userApiKey = req.get("X-User-AI-Key") || "";

    if (Buffer.isBuffer(req.body)) {
      resumeText = await parsePdfBuffer(req.body);
    } else if (req.body && req.body.base64) {
      const cleanBase64 = String(req.body.base64).replace(/^data:application\/pdf;base64,/, "");
      const buffer = Buffer.from(cleanBase64, "base64");
      resumeText = await parsePdfBuffer(buffer);
    } else if (req.body && req.body.text) {
      resumeText = String(req.body.text);
    } else {
      return res.status(400).json({ error: "Please provide a PDF file (base64 or binary) or resume text." });
    }

    if (!resumeText || resumeText.trim().length < 20) {
      return res.status(400).json({ error: "Could not extract sufficient text from the provided resume." });
    }

    const actorKey = req.ip || "local";
    const extracted = await extractProfileFromResume(resumeText, { db, actorKey, userApiKey });

    // By default in Phase 1, support reviewable preview mode before overwriting profile
    const previewOnly = Boolean(req.body && !Buffer.isBuffer(req.body) && req.body.previewOnly);
    if (previewOnly) {
      return res.json({
        ok: true,
        review_required: true,
        extracted,
        current_profile: getFullProfile(1),
        raw_retention_policy: "DISCARDED_BY_DEFAULT"
      });
    }

    // Legacy / direct confirm path requires consent flag if explicitly passed false
    if (req.body && !Buffer.isBuffer(req.body) && req.body.consent === false) {
      return res.status(400).json({ error: "Explicit user consent is required to import extracted resume fields." });
    }

    const updated = saveConfirmedProfileData({ ...extracted, resume_consent: 1 }, { markResumeUpload: true });
    reminders.generateReminders();

    res.json({
      ok: true,
      review_required: false,
      profile: updated,
      extracted,
      raw_retention_policy: "DISCARDED_BY_DEFAULT"
    });
  } catch (err) {
    console.error("Resume processing error:", err);
    res.status(400).json({ error: err.message || "Failed to parse resume." });
  }
});

// Explicit confirmation after reviewing extracted resume preview
app.post("/api/profile/confirm-import", (req, res) => {
  const b = req.body || {};
  if (!b.consent) {
    return res.status(400).json({ error: "User confirmation & consent required before importing resume profile." });
  }
  const updated = saveConfirmedProfileData({ ...b, resume_consent: 1 }, { markResumeUpload: true });
  reminders.generateReminders();
  res.json({ ok: true, profile: updated, raw_retention_policy: "DISCARDED_BY_DEFAULT" });
});

// Structured Profile Sections CRUD (projects, experiences, publications, education)
const PROFILE_SECTION_TABLES = {
  projects: { table: "profile_projects", cols: ["title", "description", "tech_stack", "role", "duration", "link"] },
  experiences: { table: "profile_experiences", cols: ["organization", "role", "duration", "description"] },
  publications: { table: "profile_publications", cols: ["title", "venue", "year", "link", "authors"] },
  education: { table: "profile_education", cols: ["institution", "degree", "branch", "start_year", "end_year", "cgpa"] }
};

app.post("/api/profile/sections/:type", (req, res) => {
  const meta = PROFILE_SECTION_TABLES[req.params.type];
  if (!meta) return res.status(404).json({ error: "Unknown profile section type" });
  const b = req.body || {};
  const firstCol = meta.cols[0];
  if (!b[firstCol]) return res.status(400).json({ error: `${firstCol} is required` });

  const colNames = ["profile_id", ...meta.cols, "source", "verified_by_user"];
  const placeholders = colNames.map(c => `@${c}`).join(", ");
  const params = { profile_id: 1, source: b.source || "manual", verified_by_user: 1 };
  for (const c of meta.cols) params[c] = b[c] || "";

  const r = db.prepare(`INSERT INTO ${meta.table} (${colNames.join(", ")}) VALUES (${placeholders})`).run(params);
  res.status(201).json(db.prepare(`SELECT * FROM ${meta.table} WHERE id=?`).get(r.lastInsertRowid));
});

app.delete("/api/profile/sections/:type/:id", (req, res) => {
  const meta = PROFILE_SECTION_TABLES[req.params.type];
  if (!meta) return res.status(404).json({ error: "Unknown profile section type" });
  const r = db.prepare(`DELETE FROM ${meta.table} WHERE id=? AND profile_id=1`).run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: "Item not found" });
  res.json({ ok: true });
});

// Privacy: Export user data or Delete resume-imported records
app.get("/api/profile/export", (_, res) => {
  res.json({
    exported_at: new Date().toISOString(),
    profile: getFullProfile(1),
    applications: all("SELECT * FROM applications"),
    kits: all("SELECT id, opportunity_id, status, provider_model, template_version, created_at, updated_at FROM application_kits")
  });
});

app.delete("/api/profile/resume-data", (_, res) => {
  db.prepare("DELETE FROM profile_projects WHERE profile_id=1 AND source='resume'").run();
  db.prepare("DELETE FROM profile_experiences WHERE profile_id=1 AND source='resume'").run();
  db.prepare("DELETE FROM profile_publications WHERE profile_id=1 AND source='resume'").run();
  db.prepare("DELETE FROM profile_education WHERE profile_id=1 AND source='resume'").run();
  db.prepare("UPDATE profile SET resume_consent=0, raw_resume_retention='NONE', resume_uploaded_at=NULL WHERE id=1").run();
  res.json({ ok: true, profile: getFullProfile(1) });
});

// 10. Automation & Scheduled Jobs (PRD Phase 10 & Section 10.10)
app.get("/api/jobs", (_, res) => {
  res.json(scheduler.getJobHistory());
});

app.post("/api/jobs/run", rateLimit(15, 15 * 60 * 1000), async (req, res) => {
  const { job_type } = req.body || {};
  try {
    let result;
    if (job_type === "SOURCE_MONITOR") {
      result = await scheduler.runMonitoringJob();
    } else if (job_type === "SEARCH_DISCOVERY") {
      result = await scheduler.runDiscoveryJob();
    } else if (job_type === "VERIFICATION") {
      result = await scheduler.runVerificationJob();
    } else if (job_type === "REMINDERS_SYNC") {
      result = await scheduler.runRemindersJob();
    } else {
      return res.status(400).json({ error: "Unknown job_type" });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. Opt-In Email Notifications via Nodemailer (Dashboard-only remains default)
app.post("/api/notifications/test-email", rateLimit(5, 15 * 60 * 1000), async (req, res) => {
  const profile = db.prepare("SELECT email, email_notifications_enabled, name FROM profile WHERE id=1").get() || {};
  if (!profile.email_notifications_enabled || !profile.email) {
    return res.status(400).json({ error: "Enable opt-in email notifications and save a valid email address in My Profile first." });
  }
  const result = await sendOptInNotification(db, {
    recipientEmail: profile.email,
    notificationType: "TEST_ALERT",
    referenceKey: `test-${Date.now()}`,
    subject: "Opportunity Radar — Test Deadline Notification",
    text: `Hello ${profile.name || "Researcher"},\n\nYour opt-in Opportunity Radar email notification channel is active.\nDashboard-only remains default and no external portal/faculty emails are ever sent automatically.`
  });
  res.json(result);
});

app.post("/api/notifications/dispatch-digest", rateLimit(5, 15 * 60 * 1000), async (_, res) => {
  const result = await dispatchDeadlineAlerts(db);
  res.json(result);
});

app.get("/api/notifications/digest-preview", (_, res) => {
  const digest = buildPersonalizedDigest(db);
  res.json({
    smtpConfigured: isSmtpConfigured(),
    ...digest
  });
});

app.post("/api/notifications/send-personalized", rateLimit(8, 15 * 60 * 1000), async (req, res) => {
  const profile = db.prepare("SELECT email, email_notifications_enabled FROM profile WHERE id=1").get() || {};
  if (!profile.email_notifications_enabled || !profile.email) {
    return res.status(400).json({ error: "Enable opt-in email notifications and save a valid email address first." });
  }
  const force = req.body?.force !== false;
  const result = await dispatchPersonalizedDigest(db, { force });
  res.json(result);
});

app.get("/api/notifications/logs", (_, res) => {
  const logs = db.prepare("SELECT * FROM notification_logs ORDER BY id DESC LIMIT 20").all();
  res.json(logs);
});

// 11b. Weekly 10-Startup Outreach Engine (Manual Send Only)
app.get("/api/outreach", (_, res) => {
  res.json(getWeeklyOutreachSummary(db));
});

app.post("/api/outreach", async (req, res) => {
  const b = req.body || {};
  const companyName = String(b.company_name || "").trim();
  if (!companyName) return res.status(400).json({ error: "company_name is required" });

  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const projects = db.prepare("SELECT * FROM profile_projects WHERE profile_id=1").all();
  const scored = scoreStartupForProfile(b, profile, projects);
  let domain = String(b.domain || "").trim();
  if (!domain && b.website) {
    try { domain = new URL(b.website).hostname.replace(/^www\./, ""); } catch {}
  }

  const weekKey = b.assign_this_week ? getCurrentWeekKey(profile.timezone || "Asia/Kolkata") : String(b.week_key || "");
  const r = db.prepare(`
    INSERT INTO outreach_targets (
      company_name, website, domain, sector, stage, location, tech_stack, why_fit,
      contact_name, contact_role, contact_email, linkedin_url, source, match_score,
      status, channel, week_key, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'MANUAL', ?, 'QUEUED', ?, ?, ?)
  `).run(
    companyName,
    String(b.website || ""),
    domain,
    String(b.sector || "Tech Startup"),
    String(b.stage || "Startup"),
    String(b.location || "India / Remote"),
    String(b.tech_stack || ""),
    b.why_fit || scored.whyFit,
    String(b.contact_name || ""),
    String(b.contact_role || "Founder / Engineering Lead"),
    String(b.contact_email || ""),
    String(b.linkedin_url || buildLinkedinPeopleSearchUrl(companyName)),
    scored.score,
    String(b.channel || "BOTH"),
    weekKey,
    String(b.notes || "")
  );

  const target = db.prepare("SELECT * FROM outreach_targets WHERE id=?").get(r.lastInsertRowid);
  if (b.generate_drafts !== false) {
    await generateStartupOutreachDrafts(db, target, profile, {
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || ""
    });
  }
  const updated = db.prepare("SELECT * FROM outreach_targets WHERE id=?").get(r.lastInsertRowid);
  res.status(201).json({ ok: true, target: updated, summary: getWeeklyOutreachSummary(db) });
});

app.post("/api/outreach/discover", rateLimit(15, 15 * 60 * 1000), async (req, res) => {
  try {
    const liveSearch = Boolean(req.body?.liveSearch);
    const result = await discoverStartupsForProfile(db, { liveSearch });
    res.json({ ok: true, ...result, summary: getWeeklyOutreachSummary(db) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/outreach/prepare-weekly", rateLimit(15, 15 * 60 * 1000), async (req, res) => {
  try {
    const summary = await prepareWeeklyStartupBatch(db, {
      goal: req.body?.goal ? Number(req.body.goal) : undefined,
      liveSearch: Boolean(req.body?.liveSearch),
      skipAi: Boolean(req.body?.skipAi),
      actorKey: req.ip || "local",
      userApiKey: req.get("X-User-AI-Key") || ""
    });
    reminders.generateReminders();
    res.json({ ok: true, ...summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/outreach/:id/draft", rateLimit(30, 15 * 60 * 1000), async (req, res) => {
  const id = Number(req.params.id);
  const target = db.prepare("SELECT * FROM outreach_targets WHERE id=?").get(id);
  if (!target) return res.status(404).json({ error: "Outreach target not found" });
  const profile = db.prepare("SELECT * FROM profile WHERE id=1").get() || {};
  const drafts = await generateStartupOutreachDrafts(db, target, profile, {
    skipAi: Boolean(req.body?.skipAi),
    actorKey: req.ip || "local",
    userApiKey: req.get("X-User-AI-Key") || ""
  });
  const updated = db.prepare("SELECT * FROM outreach_targets WHERE id=?").get(id);
  res.json({ ok: true, target: updated, drafts });
});

app.patch("/api/outreach/:id", (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM outreach_targets WHERE id=?").get(id);
  if (!existing) return res.status(404).json({ error: "Outreach target not found" });

  const b = req.body || {};
  const profile = db.prepare("SELECT timezone FROM profile WHERE id=1").get() || {};
  const currentWeek = getCurrentWeekKey(profile.timezone || "Asia/Kolkata");
  const nextStatus = b.status ? String(b.status).toUpperCase() : existing.status;
  const isSendingNow = ["SENT", "REPLIED", "MEETING"].includes(nextStatus) && !["SENT", "REPLIED", "MEETING"].includes(existing.status);

  const sentAt = b.sent_at !== undefined ? b.sent_at : (isSendingNow ? new Date().toISOString() : existing.sent_at);
  const followUpAt = b.follow_up_at !== undefined ? b.follow_up_at : (isSendingNow && !existing.follow_up_at ? addDaysIso(7) : existing.follow_up_at);
  const weekKey = b.week_key !== undefined ? b.week_key : (isSendingNow || nextStatus === "DRAFTED" ? (existing.week_key || currentWeek) : existing.week_key);

  db.prepare(`
    UPDATE outreach_targets SET
      contact_name = ?,
      contact_role = ?,
      contact_email = ?,
      linkedin_url = ?,
      status = ?,
      channel = ?,
      email_subject = ?,
      email_draft = ?,
      linkedin_note = ?,
      linkedin_dm = ?,
      week_key = ?,
      sent_at = ?,
      follow_up_at = ?,
      notes = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    b.contact_name !== undefined ? String(b.contact_name) : existing.contact_name,
    b.contact_role !== undefined ? String(b.contact_role) : existing.contact_role,
    b.contact_email !== undefined ? String(b.contact_email).trim() : existing.contact_email,
    b.linkedin_url !== undefined ? String(b.linkedin_url).trim() : existing.linkedin_url,
    nextStatus,
    b.channel !== undefined ? String(b.channel).toUpperCase() : existing.channel,
    b.email_subject !== undefined ? String(b.email_subject) : existing.email_subject,
    b.email_draft !== undefined ? String(b.email_draft) : existing.email_draft,
    b.linkedin_note !== undefined ? String(b.linkedin_note).slice(0, 300) : existing.linkedin_note,
    b.linkedin_dm !== undefined ? String(b.linkedin_dm) : existing.linkedin_dm,
    weekKey,
    sentAt,
    followUpAt,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    id
  );

  // Create a 7-day follow-up reminder when marked SENT
  if (isSendingNow && followUpAt) {
    try {
      db.prepare(`
        INSERT INTO reminders (title, reminder_type, due_date, reference_id, reference_type)
        SELECT ?, 'FOLLOW_UP', ?, ?, 'outreach_target'
        WHERE NOT EXISTS (
          SELECT 1 FROM reminders WHERE reference_id = ? AND reference_type = 'outreach_target' AND reminder_type = 'FOLLOW_UP' AND is_dismissed = 0
        )
      `).run(`Startup Follow-up: ${existing.company_name}`, followUpAt, id, id);
    } catch {}
  }
  reminders.generateReminders();

  const updated = db.prepare("SELECT * FROM outreach_targets WHERE id=?").get(id);
  res.json({ ok: true, target: updated, summary: getWeeklyOutreachSummary(db) });
});

app.delete("/api/outreach/:id", (req, res) => {
  const id = Number(req.params.id);
  db.prepare("DELETE FROM outreach_targets WHERE id=?").run(id);
  res.json({ ok: true, summary: getWeeklyOutreachSummary(db) });
});

// 12. OpenAPI Spec for Mobile App Clients (Flutter / React Native / Android)
app.get("/api/openapi.json", (_, res) => {
  res.json({
    openapi: "3.0.3",
    info: { title: "Opportunity Radar API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
    paths: {
      "/health": { get: { summary: "Service, Supabase & AI provider status" } },
      "/opportunities": { get: { summary: "Filter & rank global opportunities" }, post: { summary: "Add opportunity (canonical deduplication)" } },
      "/opportunities/{id}/kits": { get: { summary: "List versioned application kits" } },
      "/opportunities/{id}/kit": { post: { summary: "Generate editable application preparation kit" } },
      "/kits/{id}": { patch: { summary: "Update kit drafts, checklist, or status" } },
      "/researchers": { get: { summary: "Search researchers & linked opportunities" }, post: { summary: "Register researcher lead" } },
      "/researchers/discover": { post: { summary: "Discover faculty leads from approved directory sources" } },
      "/researchers/{id}/outreach-draft": { post: { summary: "Generate editable cold outreach email draft" } },
      "/profile": { get: { summary: "Get structured academic profile & projects" }, put: { summary: "Update profile" } },
      "/profile/upload-resume": { post: { summary: "Parse PDF/text resume for review without retaining raw text" } },
      "/profile/export": { get: { summary: "Export structured profile, applications, and kits" } },
      "/profile/resume-data": { delete: { summary: "Delete resume-imported sections" } },
      "/evaluate-internship": { post: { summary: "Audit third-party link/screenshot/text against profile" } },
      "/applications": { get: { summary: "List tracked applications, kits & stage history" }, post: { summary: "Create tracked application" } },
      "/applications/{id}": { patch: { summary: "Update application stage with confirmation gate" } },
      "/reminders": { get: { summary: "List active deadline & follow-up reminders" } }
    }
  });
});

// 13. Security-Hardened Configuration & AI Provider Status
function requireAdminForConfigWrite(req, res, next) {
  const adminSecret = process.env.ADMIN_SECRET || "";
  if (process.env.NODE_ENV === "production" || adminSecret) {
    const provided = req.get("X-Admin-Secret") || (req.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!adminSecret || provided !== adminSecret) {
      return res.status(403).json({
        error: "Server configuration updates require ADMIN_SECRET authorization. Testers can supply their own per-session key via X-User-AI-Key."
      });
    }
  }
  next();
}

app.get("/api/config", (req, res) => {
  const isProd = process.env.NODE_ENV === "production";
  const isOwner = req.user && req.user.role === "owner";
  const key = process.env.GEMINI_API_KEY || "";
  res.json({
    hasGeminiKey: Boolean(key),
    hasGroqKey: Boolean(process.env.GROQ_API_KEY),
    hasOpenRouterKey: Boolean(process.env.OPENROUTER_API_KEY),
    maskedKey: (isOwner && !isProd && key.length > 8) ? (key.slice(0, 4) + "..." + key.slice(-4)) : "",
    port: process.env.PORT || 3000,
    dbBackend: dbBackendStatus.backend,
    aiStatus: getAiProviderStatus(),
    supportsByokHeader: "X-User-AI-Key"
  });
});

app.post("/api/config", requireOwner, requireAdminForConfigWrite, (req, res) => {
  const { gemini_api_key } = req.body || {};
  if (typeof gemini_api_key === "string") {
    process.env.GEMINI_API_KEY = gemini_api_key.trim();

    // Only persist to local .env during local development; never mutate filesystem in production
    if (process.env.NODE_ENV !== "production") {
      const envPath = path.join(__dirname, ".env");
      let envContent = "";
      try {
        if (fs.existsSync(envPath)) envContent = fs.readFileSync(envPath, "utf8");
      } catch {}
      if (/^GEMINI_API_KEY=.*$/m.test(envContent)) {
        envContent = envContent.replace(/^GEMINI_API_KEY=.*$/m, `GEMINI_API_KEY=${process.env.GEMINI_API_KEY}`);
      } else {
        envContent += `\nGEMINI_API_KEY=${process.env.GEMINI_API_KEY}\n`;
      }
      try { fs.writeFileSync(envPath, envContent.trim() + "\n", "utf8"); } catch {}
    }
  }

  res.json({
    ok: true,
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    aiStatus: getAiProviderStatus()
  });
});

// Serve frontend SPA fallback
app.get("*", (_, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const port = process.env.PORT || 3000;
async function startServer() {
  try {
    dbBackendStatus = await initSupabasePersistence(ownerDb);
    if (isSupabaseConfigured()) {
      await hydrateAuthFromSupabase(authDb, getPool());
      const created = bootstrapOwnerFromEnv(authDb);
      if (created) await syncAuthToSupabase(authDb, getPool());
    }
  } catch (err) {
    console.warn("Supabase startup check warning:", err.message);
    dbBackendStatus = { enabled: false, backend: "sqlite-local", error: err.message };
  }
  app.listen(port, "0.0.0.0", () => {
    console.log(`Opportunity Radar running on: http://localhost:${port} [${dbBackendStatus.backend}]`);
  });
}

if (require.main === module) {
  startServer();
  const shutdownFlush = async () => {
    try { await flushSupabaseSync(ownerDb); } catch {}
    process.exit(0);
  };
  process.on("SIGTERM", shutdownFlush);
  process.on("SIGINT", shutdownFlush);
}

module.exports = { app, startServer };
