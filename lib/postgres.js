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
  "application_stage_history",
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
let syncInFlight = null;
let syncQueuedDb = null;
const verifiedSyncedDbs = new WeakSet();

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
    connectionTimeoutMillis: 25000,
    keepAlive: true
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
    const projRes = await pgPool.query("SELECT COUNT(*)::int AS cnt FROM profile_projects");
    const outRes = await pgPool.query("SELECT COUNT(*)::int AS cnt FROM outreach_targets");
    const profRes = await pgPool.query("SELECT COUNT(*)::int AS cnt FROM profile WHERE COALESCE(email, '') <> ''");
    const remoteHasData =
      (oppRes.rows[0]?.cnt || 0) > 0 ||
      (appRes.rows[0]?.cnt || 0) > 0 ||
      (projRes.rows[0]?.cnt || 0) > 0 ||
      (outRes.rows[0]?.cnt || 0) > 0 ||
      (profRes.rows[0]?.cnt || 0) > 0;

    if (!remoteHasData) {
      await syncAllToSupabase(db, pgPool);
      verifiedSyncedDbs.add(db);
      return { hydrated: false, seededRemote: true };
    }

    // Fetch all durable tables from Supabase before mutating local SQLite cache
    const fetched = new Map();
    for (const table of DURABLE_TABLES) {
      const res = await pgPool.query(`SELECT * FROM ${table} ORDER BY id ASC`);
      fetched.set(table, res.rows || []);
    }

    db.pragma("foreign_keys = OFF");
    try {
      const tx = db.transaction(() => {
        for (const table of DURABLE_TABLES) {
          const rows = fetched.get(table) || [];
          if (rows.length > 0 || DELETE_PROPAGATED_TABLES.has(table)) {
            db.prepare(`DELETE FROM ${table}`).run();
          }
          if (rows.length === 0) continue;

          const sqliteCols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
          const validCols = Object.keys(rows[0]).filter(c => sqliteCols.includes(c));
          if (validCols.length === 0) continue;

          const placeholders = validCols.map(c => `@${c}`).join(", ");
          const sql = `INSERT OR REPLACE INTO ${table} (${validCols.join(", ")}) VALUES (${placeholders})`;
          const stmt = db.prepare(sql);
          for (const r of rows) {
            const obj = {};
            for (const c of validCols) {
              const val = r[c];
              obj[c] = val instanceof Date ? val.toISOString() : (val === undefined ? null : val);
            }
            stmt.run(obj);
          }
        }
        db.exec("INSERT OR IGNORE INTO profile(id) VALUES(1);");
      });
      tx();
    } finally {
      try { db.pragma("foreign_keys = ON"); } catch {}
    }

    verifiedSyncedDbs.add(db);
    return { hydrated: true, seededRemote: false };
  } catch (err) {
    console.warn("Supabase hydration warning (continuing with local cache):", err.message);
    return { hydrated: false, error: err.message };
  }
}

async function runSyncTransaction(db, pgPool, tables) {
  const client = await pgPool.connect();
  let totalRows = 0;

  try {
    const schemaRes = await client.query(
      "SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = 'public'"
    );
    const pgColTypes = new Map();
    for (const r of schemaRes.rows) {
      if (!pgColTypes.has(r.table_name)) pgColTypes.set(r.table_name, new Map());
      pgColTypes.get(r.table_name).set(r.column_name, r.data_type);
    }

    await client.query("BEGIN");

    // 1. Propagate deletes in reverse (child-before-parent) order for user-mutable tables
    const deleteOrder = [...tables].reverse().filter(t => DELETE_PROPAGATED_TABLES.has(t));
    for (const table of deleteOrder) {
      const colTypes = pgColTypes.get(table);
      if (!colTypes || !colTypes.has("id")) continue;
      const rows = db.prepare(`SELECT id FROM ${table}`).all();
      const localIds = rows.map(r => Number(r.id)).filter(n => Number.isFinite(n));
      if (localIds.length === 0) {
        await client.query(`DELETE FROM ${table}`);
      } else {
        await client.query(`DELETE FROM ${table} WHERE id <> ALL($1::int[])`, [localIds]);
      }
    }

    // 2. Batch upsert all tables in parent-before-child order
    for (const table of tables) {
      const colTypes = pgColTypes.get(table);
      if (!colTypes) continue;
      const rows = db.prepare(`SELECT * FROM ${table}`).all();
      if (rows.length === 0) continue;

      const cols = Object.keys(rows[0]).filter(c => colTypes.has(c));
      if (cols.length === 0) continue;

      const hasId = cols.includes("id");
      const updateCols = cols.filter(c => c !== "id").map(c => `${c} = EXCLUDED.${c}`).join(", ");
      const conflictClause = hasId
        ? (updateCols ? `ON CONFLICT (id) DO UPDATE SET ${updateCols}` : "ON CONFLICT (id) DO NOTHING")
        : "ON CONFLICT DO NOTHING";

      const chunkSize = Math.max(1, Math.min(200, Math.floor(8000 / cols.length)));
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const params = [];
        const tuples = [];
        let paramIdx = 1;

        for (const r of chunk) {
          const placeholders = [];
          for (const c of cols) {
            let val = r[c];
            if (val === undefined) val = null;
            if (val === "" && String(colTypes.get(c) || "").includes("timestamp")) {
              val = null;
            }
            params.push(val);
            placeholders.push(`$${paramIdx++}`);
          }
          tuples.push(`(${placeholders.join(", ")})`);
        }

        const sql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES ${tuples.join(", ")} ${conflictClause}`;
        await client.query(sql, params);
        totalRows += chunk.length;
      }

      if (hasId) {
        await client.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), true)`,
          [table]
        ).catch(() => {});
      }
    }

    await client.query("COMMIT");
    return { synced: totalRows };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Mirrors durable tables cleanly to Supabase PostgreSQL via batched parameterized UPSERTs.
 */
async function syncAllToSupabase(db, pgPool, tables = DURABLE_TABLES) {
  if (!pgPool) return { synced: 0 };
  if (syncInFlight) {
    await syncInFlight.catch(() => {});
  }
  const run = runSyncTransaction(db, pgPool, tables);
  syncInFlight = run;
  try {
    return await run;
  } finally {
    if (syncInFlight === run) syncInFlight = null;
  }
}

function scheduleSupabaseSync(db, delayMs = 1500) {
  const pgPool = getPool();
  if (!pgPool) return;
  if (!verifiedSyncedDbs.has(db)) {
    // Safety guard: never wipe Supabase from an unhydrated fresh SQLite cache
    return;
  }
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    syncTimer = null;
    if (syncInFlight) {
      syncQueuedDb = db;
      return;
    }
    try {
      await syncAllToSupabase(db, pgPool);
    } catch (err) {
      console.warn("Async Supabase sync failed:", err.message);
    } finally {
      if (syncQueuedDb) {
        const queued = syncQueuedDb;
        syncQueuedDb = null;
        scheduleSupabaseSync(queued, 250);
      }
    }
  }, delayMs);
  if (syncTimer.unref) syncTimer.unref();
}

async function flushSupabaseSync(db) {
  const pgPool = getPool();
  if (!pgPool || !verifiedSyncedDbs.has(db)) return { synced: 0 };
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  return syncAllToSupabase(db, pgPool);
}

async function initSupabasePersistence(db) {
  if (!isSupabaseConfigured()) {
    return { enabled: false, backend: "sqlite-local" };
  }
  const pgPool = getPool();
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await ensureSupabaseSchema(pgPool);
      const status = await hydrateFromSupabase(db, pgPool);
      if (!status.error) {
        return { enabled: true, backend: "supabase-postgres", ...status };
      }
      lastErr = new Error(status.error);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < 2) await new Promise(r => setTimeout(r, 800));
  }
  return { enabled: true, backend: "supabase-postgres", hydrated: false, error: lastErr?.message || "Init failed" };
}

module.exports = {
  DURABLE_TABLES,
  isSupabaseConfigured,
  getPool,
  ensureSupabaseSchema,
  hydrateFromSupabase,
  syncAllToSupabase,
  scheduleSupabaseSync,
  flushSupabaseSync,
  initSupabasePersistence
};
