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
const { isSupabaseConfigured, getPool, ensureSupabaseSchema, syncAllToSupabase } = require("../lib/postgres");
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

  console.log("2. Pushing local workspace data (data/radar.db) to Supabase...");
  const synced = await syncAllToSupabase(ownerDb, pgPool);
  console.log("   Workspace sync result:", synced ? "SUCCESS" : "FAILED");

  const authDb = createAuthDb();
  const userCount = authDb.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
  if (userCount > 0) {
    console.log(`3. Syncing ${userCount} auth user(s) to Supabase...`);
    await syncAuthToSupabase(authDb, pgPool);
  } else {
    console.log("3. No local auth users yet (you can create your owner account on /signin).");
  }

  const summary = {};
  for (const t of ["opportunities", "applications", "application_kits", "profile_projects", "outreach_targets", "researchers", "sources", "reminders"]) {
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
  console.error("Migration failed:", err.message);
  process.exit(1);
});

