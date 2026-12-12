const fs = require("fs");
const path = require("path");
const { initDb } = require("../db");
const { setupSchema } = require("../lib/schema");
const { INSTITUTIONS_CATALOG } = require("../lib/institutions-catalog");

const db = initDb();
setupSchema(db);

let catalogFile = [];
try {
  catalogFile = JSON.parse(fs.readFileSync(path.join(__dirname, "source-catalog.json"), "utf8"));
} catch {}

// Merge INSTITUTIONS_CATALOG with source-catalog.json, deduplicated by URL
const byUrl = new Map();
for (const row of catalogFile) {
  byUrl.set(row.url, row);
}
for (const inst of INSTITUTIONS_CATALOG) {
  if (inst.website && !byUrl.has(inst.website)) {
    byUrl.set(inst.website, {
      name: inst.name,
      organization: inst.name,
      url: inst.website,
      organization_type: inst.organization_type
    });
  }
}

const catalog = [...byUrl.values()];

const insert = db.prepare(`
 INSERT INTO sources
 (name, organization, source_type, url, frequency, status, trust_level, organization_type, allowed_domain, review_note)
 VALUES (@name, @organization, 'INSTITUTION_HOME', @url, 'WEEKLY', 'PENDING_REVIEW',
         'OFFICIAL_DOMAIN_UNCONFIRMED', @organization_type, @allowed_domain,
         'Institution homepage seed. Run AI Audit to verify official domain and approve for monitoring.')
 ON CONFLICT(url) DO NOTHING
`);
const run = db.transaction(rows => rows.forEach(row => {
  let domain = "";
  try { domain = new URL(row.url).hostname; } catch {}
  insert.run({ ...row, allowed_domain: domain });
}));
run(catalog);

const total = db.prepare("SELECT COUNT(*) AS n FROM sources").get().n;
const pending = db.prepare("SELECT COUNT(*) AS n FROM sources WHERE status='PENDING_REVIEW'").get().n;
console.log(`Source catalog processed: ${catalog.length}`);
console.log(`Sources currently in database: ${total}`);
console.log(`Pending review: ${pending}`);
db.close();
