const { DiscoveryEngine } = require("./discovery");
const { SourceFetcher } = require("./fetcher");
const { ReminderManager } = require("./reminders");
const { verifyOpportunity } = require("./verification");
const { dispatchDeadlineAlerts, dispatchPersonalizedDigest } = require("./mailer");

class JobScheduler {
  constructor(db, options = {}) {
    this.db = db;
    this.onCycleComplete = typeof options.onCycleComplete === "function" ? options.onCycleComplete : null;
    this.discoveryEngine = new DiscoveryEngine(db);
    this.fetcher = new SourceFetcher(db);
    this.reminders = new ReminderManager(db);
    this.runningJobs = new Set();
    this.timer = null;
  }

  async runJob(jobType, taskFn) {
    if (this.runningJobs.has(jobType)) {
      return { skipped: true, reason: `Job ${jobType} is already running` };
    }

    this.runningJobs.add(jobType);
    const startRes = this.db.prepare(`
      INSERT INTO jobs (job_type, status, started_at)
      VALUES (?, 'RUNNING', CURRENT_TIMESTAMP)
    `).run(jobType);
    const jobId = startRes.lastInsertRowid;

    try {
      const summary = await taskFn();
      const summaryStr = typeof summary === "string" ? summary : JSON.stringify(summary);
      this.db.prepare(`
        UPDATE jobs 
        SET status = 'COMPLETED', finished_at = CURRENT_TIMESTAMP, summary = ?
        WHERE id = ?
      `).run(summaryStr, jobId);
      return { jobId, status: "COMPLETED", summary };
    } catch (err) {
      this.db.prepare(`
        UPDATE jobs 
        SET status = 'FAILED', finished_at = CURRENT_TIMESTAMP, error_log = ?
        WHERE id = ?
      `).run(err.message, jobId);
      throw err;
    } finally {
      this.runningJobs.delete(jobType);
    }
  }

  async runDiscoveryJob() {
    return this.runJob("SEARCH_DISCOVERY", async () => {
      const res = await this.discoveryEngine.runDiscovery("SEARCH", null, { autoIngest: true, ingestLimit: 12 });
      return `Searched ${res.providersUsed.join("/") || "web"}; found ${res.urlsFound} URLs (${res.newUrls} new), refined ${res.opportunitiesCreated} created / ${res.opportunitiesUpdated} updated.`;
    });
  }

  cleanupStaleRuns() {
    try {
      this.db.prepare(`
        UPDATE discovery_runs
        SET status = 'FAILED', error_message = 'Interrupted or timed out before completion'
        WHERE status = 'RUNNING' AND datetime(created_at) < datetime('now', '-10 minutes')
      `).run();
      this.db.prepare(`
        UPDATE jobs
        SET status = 'FAILED', finished_at = CURRENT_TIMESTAMP, error_log = 'Interrupted by restart'
        WHERE status = 'RUNNING' AND datetime(started_at) < datetime('now', '-10 minutes')
      `).run();
    } catch {}
  }

  async runMonitoringJob(options = {}) {
    return this.runJob("SOURCE_MONITOR", async () => {
      const results = await this.fetcher.checkAllApprovedSources(options);
      const okCount = results.filter(r => r.status === "SUCCESS").length;
      const failCount = results.length - okCount;
      const diffs = results.filter(r => r.diff && r.diff.needs_review === 1).length;
      return `Checked ${results.length} approved sources (${okCount} ok, ${failCount} failed, ${diffs} material diff alerts).`;
    });
  }

  async runVerificationJob() {
    return this.runJob("VERIFICATION", async () => {
      const opps = this.db.prepare("SELECT * FROM opportunities").all();
      let updated = 0;
      for (const opp of opps) {
        const evidenceCount = this.db.prepare("SELECT COUNT(*) AS n FROM opportunity_evidence WHERE opportunity_id = ?").get(opp.id).n;
        const ver = verifyOpportunity(opp, evidenceCount);
        if (ver.application_status !== opp.application_status || ver.verification_status !== opp.verification_status) {
          this.db.prepare(`
            UPDATE opportunities 
            SET application_status = ?, verification_status = ?, last_verified_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(ver.application_status, ver.verification_status, opp.id);
          updated++;
        }
      }
      return `Re-verified ${opps.length} opportunities; ${updated} status changes applied.`;
    });
  }

  async runRemindersJob() {
    return this.runJob("REMINDERS_SYNC", async () => {
      const list = this.reminders.generateReminders();
      const mailRes = await dispatchDeadlineAlerts(this.db).catch(e => ({ dispatched: 0, reason: e.message }));
      const digestRes = await dispatchPersonalizedDigest(this.db).catch(e => ({ dispatched: 0, reason: e.message }));
      const totalSent = (mailRes.dispatched || 0) + (digestRes.dispatched || 0);
      return `Active reminders synced: ${list.length} pending alerts (Email alerts dispatched: ${totalSent}).`;
    });
  }

  getJobHistory() {
    return this.db.prepare("SELECT * FROM jobs ORDER BY id DESC LIMIT 20").all();
  }

  startPeriodicTasks(intervalMs = 300000) { // default 5 minutes
    if (this.timer) clearInterval(this.timer);
    this.cleanupStaleRuns();
    this.lastMonitorAt = 0;

    const runCycle = async () => {
      try {
        this.cleanupStaleRuns();
        await this.runVerificationJob();
        await this.runRemindersJob();

        // Run due-only source monitoring at most once per 30 minutes
        if (Date.now() - this.lastMonitorAt >= 30 * 60 * 1000) {
          this.lastMonitorAt = Date.now();
          await this.runMonitoringJob({ dueOnly: true, concurrency: 4, limit: 15 });
        }
        if (this.onCycleComplete) {
          try { await this.onCycleComplete(); } catch {}
        }
      } catch (e) {
        console.error("Scheduled task cycle error:", e.message);
      }
    };

    this.timer = setInterval(runCycle, intervalMs);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

module.exports = { JobScheduler };
