/**
 * One-time migration script: pushes all local SQLite data (data/radar.db)
 * and auth records (data/auth.db) to Supabase PostgreSQL (DATABASE_URL).
 *
 * Usage:
 *   node scripts/migrate-to-supabase.js
 */

try { process.loadEnvFile(); } catch {}

const { initDb } = require("../db");
const { setupSchema } = require("../lib/schema");
const { DURABLE_TABLES, isSupabaseConfigured, getPool, ensureSupabaseSchema, syncAllToSupabase } = require("../lib/postgres");
const { createAuthDb, syncAuthToSupabase } = require("../lib/auth");

async function main() {
  if (!isSupabaseConfigured()) {
    console.error("DATABASE_URL is not configured in .env or environment.");
    process.exit(1);
  }

  const pgPool = getPool();
  const ownerDb = initDb();
  setupSchema(ownerDb);

  console.log("1. Ensuring Supabase schema exists...");
  await ensureSupabaseSchema(pgPool);
  console.log("   Schema verified.");

  console.log("2. Pushing local workspace data (data/radar.db) to Supabase table-by-table...");
  let totalSynced = 0;
  for (const table of DURABLE_TABLES) {
    const cnt = ownerDb.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
    if (cnt === 0) {
      // Still sync empty user-mutable tables to clear stale rows if needed
      await syncAllToSupabase(ownerDb, pgPool, [table]);
      console.log(`   - ${table}: 0 rows`);
      continue;
    }
    const res = await syncAllToSupabase(ownerDb, pgPool, [table]);
    totalSynced += res.synced || 0;
    console.log(`   - ${table}: synced ${res.synced || 0} row(s)`);
  }
  console.log(`   Workspace sync complete (${totalSynced} total rows).`);

  const authDb = createAuthDb();
  const userCount = authDb.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
  if (userCount > 0) {
    console.log(`3. Syncing ${userCount} auth user(s) to Supabase...`);
    await syncAuthToSupabase(authDb, pgPool);
  } else {
    console.log("3. No local auth users (Supabase users remain untouched).");
  }

  const summary = {};
  for (const t of ["opportunities", "applications", "application_kits", "profile_projects", "profile_experiences", "profile_education", "outreach_targets", "researchers", "sources", "reminders"]) {
    try {
      const r = await pgPool.query(`SELECT COUNT(*)::int AS cnt FROM ${t}`);
      summary[t] = r.rows[0].cnt;
    } catch {}
  }
  console.log("\nSupabase row counts:", summary);

  await pgPool.end();
  console.log("\nMigration complete! All local data is now in Supabase and reserved for your owner account.");
}

main().catch(err => {
  console.error("Migration failed:", err);
  process.exit(1);
});
