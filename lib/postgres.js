/**
 * Supabase PostgreSQL Persistence & Startup Hydration Adapter
 * Allows Opportunity Radar to run cleanly on Render without Docker by using
 * Supabase PostgreSQL (DATABASE_URL) as durable backing storage while keeping
 * existing SQLite queries fast and backward-compatible.
 */

const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const DURABLE_TABLES = [
  "organizations",
  "sources",
  "opportunities",
  "opportunity_funding",
  "opportunity_evidence",
  "researchers",
  "researcher_opportunities",
  "profile",
  "profile_projects",
  "profile_experiences",
  "profile_publications",
  "profile_education",
  "applications",
  "application_kits",
  "application_stage_history",
  "reminders",
  "discovery_runs",
  "discovered_urls",
  "source_checks",
  "source_snapshots",
  "jobs",
  "notification_logs",
  "outreach_targets"
];

const DELETE_PROPAGATED_TABLES = new Set([
  "opportunities",
  "applications",
  "application_kits",
  "profile_projects",
  "profile_experiences",
  "profile_publications",
  "profile_education",
  "researcher_opportunities",
  "reminders",
  "outreach_targets"
]);

let pool = null;
let syncTimer = null;

function isSupabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL));
}

function getPool() {
  if (!isSupabaseConfigured()) return null;
  if (pool) return pool;
  const connStr = process.env.DATABASE_URL;
  const isLocal = /localhost|127\.0\.0\.1/i.test(connStr);
  pool = new Pool({
    connectionString: connStr,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000
  });
  pool.on("error", err => {
    console.warn("Supabase Postgres pool warning:", err.message);
  });
  return pool;
}

async function ensureSupabaseSchema(pgPool) {
  const schemaPath = path.join(__dirname, "..", "supabase-schema.sql");
  if (!fs.existsSync(schemaPath)) return false;
  const ddl = fs.readFileSync(schemaPath, "utf8");
  await pgPool.query(ddl);
  return true;
}

/**
 * Hydrates local SQLite from durable Supabase Postgres rows on startup if Supabase already holds data.
 */
async function hydrateFromSupabase(db, pgPool) {
  try {
    const oppRes = await pgPool.query("SELECT COUNT(*)::int AS cnt FROM opportunities");
    const appRes = await pgPool.query("SELECT COUNT(*)::int AS cnt FROM applications");
    const remoteHasData = (oppRes.rows[0]?.cnt || 0) > 0 || (appRes.rows[0]?.cnt || 0) > 0;

    if (!remoteHasData) {
      // Seed Supabase initially from local SQLite seed data
      await syncAllToSupabase(db, pgPool);
      return { hydrated: false, seededRemote: true };
    }

    for (const table of DURABLE_TABLES) {
      const res = await pgPool.query(`SELECT * FROM ${table} ORDER BY id ASC`).catch(() => null);
      if (!res || res.rows.length === 0) continue;

      const sqliteCols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
      const validCols = Object.keys(res.rows[0]).filter(c => sqliteCols.includes(c));
      if (validCols.length === 0) continue;

      const placeholders = validCols.map(c => `@${c}`).join(", ");
      const updates = validCols.filter(c => c !== "id").map(c => `${c}=excluded.${c}`).join(", ");
      const sql = updates
        ? `INSERT INTO ${table} (${validCols.join(", ")}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updates}`
        : `INSERT OR IGNORE INTO ${table} (${validCols.join(", ")}) VALUES (${placeholders})`;

      const stmt = db.prepare(sql);
      const tx = db.transaction(rows => {
        for (const r of rows) {
          const obj = {};
          for (const c of validCols) {
            const val = r[c];
            obj[c] = val instanceof Date ? val.toISOString() : (val === undefined ? null : val);
          }
          stmt.run(obj);
        }
      });
      tx(res.rows);
    }

    return { hydrated: true, seededRemote: false };
  } catch (err) {
    console.warn("Supabase hydration warning (continuing with local cache):", err.message);
    return { hydrated: false, error: err.message };
  }
}

/**
 * Mirrors durable tables cleanly to Supabase PostgreSQL via parameterized UPSERTs.
 */
async function syncAllToSupabase(db, pgPool, tables = DURABLE_TABLES) {
  if (!pgPool) return { synced: 0 };
  let totalRows = 0;
  for (const table of tables) {
    try {
      const rows = db.prepare(`SELECT * FROM ${table}`).all();
      const pgColsRes = await pgPool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
        [table]
      );
      const pgCols = new Set(pgColsRes.rows.map(r => r.column_name));

      // Propagate local deletes cleanly for user-mutable tables so deleted records don't resurrect on restart
      if (DELETE_PROPAGATED_TABLES.has(table) && pgCols.has("id")) {
        const localIds = rows.map(r => Number(r.id)).filter(n => !isNaN(n));
        if (localIds.length === 0) {
          await pgPool.query(`DELETE FROM ${table}`);
        } else {
          await pgPool.query(`DELETE FROM ${table} WHERE id <> ALL($1::int[])`, [localIds]);
        }
      }

      if (rows.length === 0) continue;
      const cols = Object.keys(rows[0]).filter(c => pgCols.has(c));
      if (cols.length === 0) continue;

      const updateCols = cols.filter(c => c !== "id").map(c => `${c} = EXCLUDED.${c}`).join(", ");
      const paramStr = cols.map((_, idx) => `$${idx + 1}`).join(", ");
      const sql = updateCols
        ? `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${paramStr}) ON CONFLICT (id) DO UPDATE SET ${updateCols}`
        : `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${paramStr}) ON CONFLICT DO NOTHING`;

      for (const r of rows) {
        await pgPool.query(sql, cols.map(c => (r[c] === undefined ? null : r[c])));
        totalRows++;
      }

      if (cols.includes("id")) {
        await pgPool.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), true)`,
          [table]
        ).catch(() => {});
      }
    } catch (err) {
      console.warn(`Supabase sync warning (${table}):`, err.message);
    }
  }
  return { synced: totalRows };
}

function scheduleSupabaseSync(db, delayMs = 2000) {
  const pgPool = getPool();
  if (!pgPool) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncAllToSupabase(db, pgPool).catch(err => console.warn("Async Supabase sync failed:", err.message));
  }, delayMs);
  if (syncTimer.unref) syncTimer.unref();
}

async function initSupabasePersistence(db) {
  if (!isSupabaseConfigured()) {
    return { enabled: false, backend: "sqlite-local" };
  }
  const pgPool = getPool();
  await ensureSupabaseSchema(pgPool);
  const status = await hydrateFromSupabase(db, pgPool);
  return { enabled: true, backend: "supabase-postgres", ...status };
}

module.exports = {
  DURABLE_TABLES,
  isSupabaseConfigured,
  getPool,
  ensureSupabaseSchema,
  hydrateFromSupabase,
  syncAllToSupabase,
  scheduleSupabaseSync,
  initSupabasePersistence
};
