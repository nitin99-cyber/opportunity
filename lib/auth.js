/**
 * Multi-Tenant Authentication, Session & Owner-Gated Access Control
 *
 * - Built-in email/password auth with Node crypto.scryptSync (zero external deps)
 * - SHA-256 hashed session tokens stored in DB + Supabase Postgres
 * - Signed HttpOnly cookies (SameSite=Lax, Secure in production)
 * - Strict per-user tenant isolation via isolated SQLite databases + AsyncLocalStorage
 * - Owner (id = 1) owns the existing data/radar.db & legacy Supabase tables
 * - Additional users (id > 1) get isolated data/tenants/user_<id>.db + Supabase tenant_workspaces
 */

const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { AsyncLocalStorage } = require("async_hooks");
const { initDb } = require("../db");
const { setupSchema } = require("./schema");
const { DURABLE_TABLES } = require("./postgres");

const SESSION_COOKIE_NAME = "radar_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const tenantAls = new AsyncLocalStorage();
const tenantDbCache = new Map();

function normalizeEmail(email = "") {
  return String(email || "").trim().toLowerCase();
}

function isValidEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
}

function hashPassword(password) {
  const pwd = String(password || "");
  if (pwd.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pwd, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, originalHex] = parts;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const original = Buffer.from(originalHex, "hex");
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashSessionToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken || "")).digest("hex");
}

function generateTempPassword(length = 14) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function parseCookies(cookieHeader = "") {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of String(cookieHeader).split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function setSessionCookie(res, rawToken, req) {
  const isProd = process.env.NODE_ENV === "production";
  const isHttps = req && (req.secure || req.get("x-forwarded-proto") === "https");
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isProd || isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function initAuthSchema(authDb) {
  authDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      user_agent TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS access_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT '',
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      reviewed_at TEXT
    );
  `);
}

function createAuthDb(customPath) {
  const authPath = customPath || process.env.RADAR_AUTH_DB_PATH || path.join(__dirname, "..", "data", "auth.db");
  const authDb = initDb(authPath);
  initAuthSchema(authDb);
  return authDb;
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name || row.email.split("@")[0],
    role: row.role,
    is_active: Number(row.is_active) === 1,
    created_at: row.created_at,
    last_login_at: row.last_login_at
  };
}

function countUsers(authDb) {
  const row = authDb.prepare("SELECT COUNT(*) AS cnt FROM users").get();
  return Number(row?.cnt || 0);
}

function createUser(authDb, { email, name = "", password, role = "user" }) {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error("Please provide a valid email address.");
  }
  const existing = authDb.prepare("SELECT id FROM users WHERE email = ?").get(cleanEmail);
  if (existing) {
    throw new Error("An account with this email already exists.");
  }
  const passwordHash = hashPassword(password);
  const res = authDb.prepare(`
    INSERT INTO users (email, name, password_hash, role, is_active)
    VALUES (?, ?, ?, ?, 1)
  `).run(cleanEmail, String(name || cleanEmail.split("@")[0]).trim(), passwordHash, role === "owner" ? "owner" : "user");
  return sanitizeUser(authDb.prepare("SELECT * FROM users WHERE id = ?").get(res.lastInsertRowid));
}

function createSession(authDb, userId, userAgent = "") {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  authDb.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, user_agent)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, Number(userId), expiresAt, String(userAgent || "").slice(0, 240));
  return { rawToken, tokenHash, expiresAt };
}

function getUserBySessionToken(authDb, rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const row = authDb.prepare(`
    SELECT u.*, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash);
  if (!row) return null;
  if (Number(row.is_active) !== 1) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    authDb.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  return sanitizeUser(row);
}

function deleteSession(authDb, rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  authDb.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
  return tokenHash;
}

function bootstrapOwnerFromEnv(authDb) {
  if (countUsers(authDb) > 0) return null;
  const ownerEmail = normalizeEmail(process.env.OWNER_EMAIL || "");
  const ownerPass = String(process.env.OWNER_PASSWORD || "");
  const ownerName = String(process.env.OWNER_NAME || "Owner").trim();
  if (!ownerEmail || !ownerPass) return null;
  return createUser(authDb, {
    email: ownerEmail,
    name: ownerName,
    password: ownerPass,
    role: "owner"
  });
}

// =========================================================
// Tenant DB Isolation (Owner uses data/radar.db; others isolated)
// =========================================================

function getTenantDb(user, ownerDb, tenantBaseDir) {
  if (!user || !user.id) {
    throw new Error("SECURITY: Valid authenticated user is required to open tenant workspace.");
  }
  if (user.role === "owner" && Number(user.id) === 1) {
    return ownerDb;
  }
  const uid = Number(user.id);
  if (tenantDbCache.has(uid)) {
    return tenantDbCache.get(uid);
  }
  const defaultBase = process.env.RADAR_DB_PATH
    ? path.join(path.dirname(process.env.RADAR_DB_PATH), "tenants")
    : path.join(__dirname, "..", "data", "tenants");
  const dir = tenantBaseDir || defaultBase;
  fs.mkdirSync(dir, { recursive: true });
  const dbPath = path.join(dir, `user_${uid}.db`);
  const isNewTenant = !fs.existsSync(dbPath);
  const tDb = initDb(dbPath);
  setupSchema(tDb);

  // Non-owner users start with a 100% clean, blank workspace — never any owner/shared data
  if (isNewTenant) {
    tDb.prepare(`
      UPDATE profile SET
        name = ?,
        email = ?,
        degree = '',
        branch = '',
        institution = '',
        current_year = 0,
        graduation_year = 0,
        cgpa = 0,
        skills = '',
        languages = '',
        coursework = '',
        technical_interests = '',
        research_interests = '',
        preferred_locations = '',
        location_preference = '',
        target_season = '',
        preferred_duration = '',
        availability = '',
        preferences = '',
        target_roles = '',
        bio = '',
        portfolio_links = '{}',
        resume_consent = 0,
        raw_resume_retention = 'NONE',
        resume_uploaded_at = NULL
      WHERE id = 1
    `).run(user.name || "", user.email || "");
  }

  tenantDbCache.set(uid, tDb);
  return tDb;
}

/**
 * Wraps DB access in a Proxy that strictly requires an explicit tenant context
 * via AsyncLocalStorage (zero silent fallback to ownerDb).
 */
function createScopedDbProxy(ownerDb) {
  return new Proxy(ownerDb, {
    get(target, prop) {
      const activeDb = tenantAls.getStore();
      if (!activeDb) {
        throw new Error(`SECURITY: Attempted database access (.${String(prop)}) without active tenant context.`);
      }
      const val = activeDb[prop];
      return typeof val === "function" ? val.bind(activeDb) : val;
    }
  });
}

function runWithTenantDb(tenantDb, fn) {
  return tenantAls.run(tenantDb, fn);
}

// =========================================================
// Supabase Postgres Sync for Auth Tables & Tenant Workspaces
// =========================================================

const tenantSyncTimers = new Map();

async function ensureAuthTablesInSupabase(pgPool) {
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT,
      last_login_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      user_agent TEXT DEFAULT '',
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS access_requests (
      id INTEGER PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT '',
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT,
      reviewed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS tenant_workspaces (
      user_id INTEGER PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

async function hydrateAuthFromSupabase(authDb, pgPool) {
  if (!pgPool) return { hydrated: false };
  try {
    await ensureAuthTablesInSupabase(pgPool);
    const usersRes = await pgPool.query("SELECT * FROM users ORDER BY id ASC");
    const sessRes = await pgPool.query("SELECT * FROM sessions");
    const reqRes = await pgPool.query("SELECT * FROM access_requests ORDER BY id ASC");

    const tx = authDb.transaction(() => {
      if (usersRes.rows.length > 0) {
        const insUser = authDb.prepare(`
          INSERT OR REPLACE INTO users (id, email, name, password_hash, role, is_active, created_at, last_login_at)
          VALUES (@id, @email, @name, @password_hash, @role, @is_active, @created_at, @last_login_at)
        `);
        for (const r of usersRes.rows) insUser.run(r);
      }

      if (sessRes.rows.length > 0) {
        const insSess = authDb.prepare(`
          INSERT OR REPLACE INTO sessions (token_hash, user_id, expires_at, user_agent, created_at)
          VALUES (@token_hash, @user_id, @expires_at, @user_agent, @created_at)
        `);
        for (const r of sessRes.rows) insSess.run(r);
      }

      if (reqRes.rows.length > 0) {
        const insReq = authDb.prepare(`
          INSERT OR REPLACE INTO access_requests (id, email, name, note, status, created_at, reviewed_at)
          VALUES (@id, @email, @name, @note, @status, @created_at, @reviewed_at)
        `);
        for (const r of reqRes.rows) insReq.run(r);
      }
    });
    tx();

    return {
      hydrated: true,
      users: usersRes.rows.length,
      sessions: sessRes.rows.length,
      access_requests: reqRes.rows.length
    };
  } catch (err) {
    console.warn("Auth hydration from Supabase warning:", err.message);
    return { hydrated: false, error: err.message };
  }
}

async function deleteSessionFromSupabase(tokenHash, pgPool) {
  if (!pgPool || !tokenHash) return false;
  try {
    await pgPool.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
    return true;
  } catch {
    return false;
  }
}

async function revokeUserSessionsInSupabase(userId, pgPool) {
  if (!pgPool || !userId) return false;
  try {
    await pgPool.query("DELETE FROM sessions WHERE user_id = $1", [Number(userId)]);
    return true;
  } catch {
    return false;
  }
}

async function syncAuthToSupabase(authDb, pgPool) {
  if (!pgPool) return false;
  try {
    await ensureAuthTablesInSupabase(pgPool);
    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");
      const users = authDb.prepare("SELECT * FROM users").all();
      for (const u of users) {
        await client.query(`
          INSERT INTO users (id, email, name, password_hash, role, is_active, created_at, last_login_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (id) DO UPDATE SET
            email = EXCLUDED.email,
            name = EXCLUDED.name,
            password_hash = EXCLUDED.password_hash,
            role = EXCLUDED.role,
            is_active = EXCLUDED.is_active,
            last_login_at = EXCLUDED.last_login_at
        `, [u.id, u.email, u.name, u.password_hash, u.role, u.is_active, u.created_at, u.last_login_at]);
      }

      const nowIso = new Date().toISOString();
      await client.query("DELETE FROM sessions WHERE expires_at <= $1", [nowIso]);
      const sessions = authDb.prepare("SELECT * FROM sessions WHERE expires_at > ?").all(nowIso);
      for (const s of sessions) {
        await client.query(`
          INSERT INTO sessions (token_hash, user_id, expires_at, user_agent, created_at)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (token_hash) DO NOTHING
        `, [s.token_hash, s.user_id, s.expires_at, s.user_agent || "", s.created_at]);
      }

      const requests = authDb.prepare("SELECT * FROM access_requests").all();
      for (const r of requests) {
        await client.query(`
          INSERT INTO access_requests (id, email, name, note, status, created_at, reviewed_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            note = EXCLUDED.note,
            status = EXCLUDED.status,
            reviewed_at = EXCLUDED.reviewed_at
        `, [r.id, r.email, r.name || "", r.note || "", r.status, r.created_at, r.reviewed_at]);
      }
      await client.query("COMMIT");
      return true;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.warn("Auth sync to Supabase warning:", err.message);
    return false;
  }
}

function dumpTenantWorkspace(tDb) {
  const payload = {};
  for (const table of DURABLE_TABLES) {
    try {
      payload[table] = tDb.prepare(`SELECT * FROM ${table}`).all();
    } catch {
      payload[table] = [];
    }
  }
  return payload;
}

function restoreTenantWorkspace(tDb, payload) {
  if (!payload || typeof payload !== "object") return false;
  try {
    tDb.pragma("foreign_keys = OFF");
    for (const table of DURABLE_TABLES) {
      const rows = payload[table];
      if (!Array.isArray(rows)) continue;
      tDb.prepare(`DELETE FROM ${table}`).run();
      if (rows.length === 0) continue;
      const sqliteCols = tDb.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
      const validCols = Object.keys(rows[0]).filter(c => sqliteCols.includes(c));
      if (!validCols.length) continue;
      const placeholders = validCols.map(c => `@${c}`).join(", ");
      const ins = tDb.prepare(`INSERT OR REPLACE INTO ${table} (${validCols.join(", ")}) VALUES (${placeholders})`);
      for (const r of rows) ins.run(r);
    }
    return true;
  } catch (err) {
    console.warn("Tenant workspace restore warning:", err.message);
    return false;
  } finally {
    try { tDb.pragma("foreign_keys = ON"); } catch {}
  }
}

async function hydrateTenantFromSupabase(userId, tDb, pgPool) {
  if (!pgPool || Number(userId) <= 1) return false;
  try {
    await ensureAuthTablesInSupabase(pgPool);
    const res = await pgPool.query("SELECT data_json FROM tenant_workspaces WHERE user_id = $1", [Number(userId)]);
    if (!res.rows.length) return false;
    const parsed = JSON.parse(res.rows[0].data_json);
    return restoreTenantWorkspace(tDb, parsed);
  } catch (err) {
    console.warn(`Tenant ${userId} hydration warning:`, err.message);
    return false;
  }
}

async function syncTenantWorkspaceNow(userId, tDb, pgPool) {
  if (!pgPool || Number(userId) <= 1) return false;
  const uid = Number(userId);
  try {
    const json = JSON.stringify(dumpTenantWorkspace(tDb));
    await ensureAuthTablesInSupabase(pgPool);
    await pgPool.query(`
      INSERT INTO tenant_workspaces (user_id, data_json, updated_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id) DO UPDATE SET
        data_json = EXCLUDED.data_json,
        updated_at = EXCLUDED.updated_at
    `, [uid, json, new Date().toISOString()]);
    return true;
  } catch (err) {
    console.warn(`Tenant ${uid} sync warning:`, err.message);
    return false;
  }
}

function scheduleTenantWorkspaceSync(userId, tDb, pgPool, delayMs = 1500) {
  if (!pgPool || Number(userId) <= 1) return;
  const uid = Number(userId);
  if (tenantSyncTimers.has(uid)) clearTimeout(tenantSyncTimers.get(uid));
  const timer = setTimeout(() => {
    tenantSyncTimers.delete(uid);
    syncTenantWorkspaceNow(uid, tDb, pgPool);
  }, delayMs);
  tenantSyncTimers.set(uid, timer);
}

module.exports = {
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
  ensureAuthTablesInSupabase,
  hydrateAuthFromSupabase,
  syncAuthToSupabase,
  deleteSessionFromSupabase,
  revokeUserSessionsInSupabase,
  hydrateTenantFromSupabase,
  syncTenantWorkspaceNow,
  scheduleTenantWorkspaceSync
};

