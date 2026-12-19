function setupSchema(db) {
  db.exec(`
    -- Organizations Catalog (IITs, Government Labs, International Universities, etc.)
    CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      organization_type TEXT NOT NULL DEFAULT 'OTHER', -- IIT, GOV_RESEARCH, CENTRAL_UNIV, INTL_UNIV, INTL_RESEARCH, COMPANY, OTHER
      website TEXT,
      location TEXT DEFAULT 'India',
      country TEXT DEFAULT 'India',
      region TEXT DEFAULT 'India', -- India, North America, Europe, Asia, Worldwide, etc.
      is_international INTEGER DEFAULT 0,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Institutional Sources & Monitored Pages
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      organization TEXT NOT NULL,
      source_type TEXT DEFAULT 'OFFICIAL_PAGE', -- INSTITUTION_HOME, INTERNSHIP_PAGE, DEPARTMENT_PAGE, FACULTY_DIRECTORY, LAB_PAGE, PROJECT_PAGE, RSS_FEED
      url TEXT NOT NULL UNIQUE,
      frequency TEXT DEFAULT 'WEEKLY', -- DAILY, WEEKLY, MONTHLY, MANUAL
      status TEXT DEFAULT 'PENDING_REVIEW', -- PENDING_REVIEW, APPROVED, PAUSED, REJECTED
      trust_level TEXT DEFAULT 'OFFICIAL_DOMAIN_UNCONFIRMED', -- OFFICIAL_CONFIRMED, OFFICIAL_DOMAIN_UNCONFIRMED, SECONDARY_TRUSTED, USER_ADDED_UNVERIFIED
      organization_type TEXT DEFAULT 'OTHER',
      allowed_domain TEXT,
      allowed_path_prefix TEXT,
      last_checked_at TEXT,
      last_success_at TEXT,
      next_check_at TEXT,
      consecutive_failures INTEGER DEFAULT 0,
      review_note TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Monitoring & Health Checks History
    CREATE TABLE IF NOT EXISTS source_checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      status TEXT NOT NULL, -- SUCCESS, FAILED, TIMEOUT, BLOCKED
      http_status INTEGER,
      response_time_ms INTEGER,
      content_length INTEGER,
      new_links_found INTEGER DEFAULT 0,
      opportunities_found INTEGER DEFAULT 0,
      error_message TEXT DEFAULT '',
      checked_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Historical Page Snapshots for Change Detection
    CREATE TABLE IF NOT EXISTS source_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      content_hash TEXT NOT NULL,
      content_preview TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Discovery Runs (Search Engine, RSS, Crawler Runs)
    CREATE TABLE IF NOT EXISTS discovery_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_type TEXT NOT NULL DEFAULT 'SEARCH', -- SEARCH, RSS, CRAWL, MANUAL
      query_or_target TEXT,
      urls_found INTEGER DEFAULT 0,
      new_urls INTEGER DEFAULT 0,
      opportunities_created INTEGER DEFAULT 0,
      opportunities_updated INTEGER DEFAULT 0,
      providers_used TEXT DEFAULT '',
      status TEXT DEFAULT 'COMPLETED', -- RUNNING, COMPLETED, FAILED
      error_message TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Discovered URLs Queue & Deduplication
    CREATE TABLE IF NOT EXISTS discovered_urls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL UNIQUE,
      title TEXT DEFAULT '',
      snippet TEXT DEFAULT '',
      source_type TEXT DEFAULT 'SEARCH_RESULT', -- SEARCH_RESULT, RSS_FEED, PAGE_LINK, PDF_LINK, MANUAL
      discovery_run_id INTEGER REFERENCES discovery_runs(id),
      organization TEXT DEFAULT '',
      institution_type TEXT DEFAULT 'OTHER',
      authenticity_score INTEGER DEFAULT 0,
      rejection_reason TEXT DEFAULT '',
      opportunity_id INTEGER,
      status TEXT DEFAULT 'NEW', -- NEW, FETCHED, EXTRACTED, IGNORED
      discovered_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Opportunities Catalog
    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      institution_type TEXT DEFAULT 'OTHER', -- IIT, NIT, IIIT, GOV_RESEARCH, INTL_UNIV, INTL_RESEARCH, COMPANY, OTHER
      canonical_url TEXT DEFAULT '',
      department TEXT DEFAULT '',
      laboratory TEXT DEFAULT '',
      category TEXT DEFAULT 'RESEARCH_INTERNSHIP', -- SUMMER_INTERNSHIP, WINTER_INTERNSHIP, SEMESTER_INTERNSHIP, RESEARCH_INTERNSHIP, PROJECT_ASSISTANT, RESEARCH_ASSISTANT, FELLOWSHIP, UNDERGRAD_RESEARCH, GOV_INTERNSHIP, INFORMAL_LEAD, OTHER
      location TEXT DEFAULT 'India',
      country TEXT DEFAULT 'India',
      region TEXT DEFAULT 'India', -- India, Worldwide, North America, Europe, Asia, South America, Africa, Oceania
      work_mode TEXT DEFAULT 'ON_SITE', -- ON_SITE, HYBRID, REMOTE, UNKNOWN
      season TEXT DEFAULT '', -- Summer 2027, Winter 2026, Year-round, etc.
      is_international INTEGER DEFAULT 0,
      funding TEXT DEFAULT 'UNKNOWN', -- PAID, UNPAID, STIPEND_UNKNOWN, FUNDED, FUNDING_UNSPECIFIED
      funding_classification TEXT DEFAULT 'UNKNOWN', -- FULLY_FUNDED, SUBSTANTIALLY_FUNDED, PARTIALLY_FUNDED, STIPEND_ONLY, UNFUNDED, UNKNOWN
      funding_score REAL DEFAULT 0.0,
      stipend_amount TEXT DEFAULT '',
      duration TEXT DEFAULT '',
      application_opens TEXT,
      start_date TEXT,
      programme_start TEXT,
      programme_end TEXT,
      is_predicted_date INTEGER DEFAULT 0,
      deadline TEXT,
      official_url TEXT,
      application_url TEXT,
      application_procedure TEXT DEFAULT '',
      contact_info TEXT DEFAULT '',
      description TEXT DEFAULT '',
      eligibility TEXT DEFAULT '',
      degree_requirements TEXT DEFAULT '',
      branch_requirements TEXT DEFAULT '',
      year_requirements TEXT DEFAULT '',
      cgpa_requirements TEXT DEFAULT '',
      skills_required TEXT DEFAULT '',
      nationality_restrictions TEXT DEFAULT '',
      language_requirements TEXT DEFAULT '',
      visa_support TEXT DEFAULT '',
      application_status TEXT DEFAULT 'OPEN', -- UPCOMING, OPEN, CLOSED, PAUSED, CANCELLED, UNKNOWN
      verification_status TEXT DEFAULT 'UNVERIFIED', -- VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, STALE, CONFLICTED
      confidence_score REAL DEFAULT 0.0,
      source_url TEXT,
      publication_date TEXT,
      last_verified_at TEXT DEFAULT CURRENT_TIMESTAMP,
      saved INTEGER DEFAULT 0,
      embedding_json TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Structured Funding Components per Opportunity
    CREATE TABLE IF NOT EXISTS opportunity_funding (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      component TEXT NOT NULL, -- STIPEND, TUITION, TRAVEL, ACCOMMODATION, MEALS, VISA, RELOCATION, OTHER
      amount TEXT DEFAULT '',
      currency TEXT DEFAULT '',
      frequency TEXT DEFAULT '', -- MONTHLY, WEEKLY, ONE_TIME, etc.
      is_covered INTEGER DEFAULT 0,
      is_unknown INTEGER DEFAULT 1,
      evidence_snippet TEXT DEFAULT '',
      source_url TEXT DEFAULT ''
    );

    -- Field-Level Supporting Evidence for Opportunities
    CREATE TABLE IF NOT EXISTS opportunity_evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      field_name TEXT NOT NULL, -- deadline, stipend, eligibility, duration, procedure, etc.
      snippet TEXT NOT NULL,
      source_url TEXT NOT NULL,
      extracted_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Researchers & Scientists Profiles
    CREATE TABLE IF NOT EXISTS researchers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      organization TEXT NOT NULL,
      department TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      research_areas TEXT DEFAULT '',
      profile_url TEXT,
      lab_url TEXT,
      email TEXT DEFAULT '',
      country TEXT DEFAULT 'India',
      region TEXT DEFAULT 'India',
      is_international INTEGER DEFAULT 0,
      signal_status TEXT DEFAULT 'RESEARCH_LEAD', -- CONFIRMED_OPEN, POTENTIAL_OPENING, RESEARCH_LEAD, CLOSED, UNKNOWN
      recruitment_evidence TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      last_verified_at TEXT DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Candidate Profile (FR-01)
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK(id=1),
      name TEXT DEFAULT 'Student Researcher',
      degree TEXT DEFAULT 'B.Tech',
      branch TEXT DEFAULT 'Computer Science and Engineering',
      institution TEXT DEFAULT 'MMMUT',
      current_year INTEGER DEFAULT 2,
      graduation_year INTEGER DEFAULT 2029,
      cgpa REAL DEFAULT 8.5,
      skills TEXT DEFAULT 'C, C++, Python, JavaScript, Linux, Git, SQL, Docker, Machine Learning, Network Security',
      languages TEXT DEFAULT 'Python, C++, C, JavaScript, Bash',
      technical_interests TEXT DEFAULT 'Cybersecurity, Computer Science, Artificial Intelligence, Machine Learning, Digital Forensics, Computer Networks, Backend Engineering, Databases',
      research_interests TEXT DEFAULT 'Network Security, Applied Cryptography, Adversarial ML, Intrusion Detection Systems, High Performance Distributed Databases',
      preferred_locations TEXT DEFAULT 'India, Remote, Delhi NCR, Mumbai, Kanpur, Bangalore',
      location_preference TEXT DEFAULT 'India, Remote',
      willing_to_relocate INTEGER DEFAULT 0,
      passport_held INTEGER DEFAULT 1,
      open_to_international INTEGER DEFAULT 1,
      target_season TEXT DEFAULT 'Summer 2027',
      funding_preference TEXT DEFAULT 'PRIORITIZE_PAID', -- ALL, PRIORITIZE_PAID, PAID_ONLY
      preferred_duration TEXT DEFAULT '2-3 Months (Summer/Winter)',
      availability TEXT DEFAULT 'Summer 2027 (May-July) and Winter 2026 (Dec-Jan)',
      preferences TEXT DEFAULT 'Prioritize paid opportunities; include academically valuable unpaid research.',
      country TEXT DEFAULT 'India',
      embedding_json TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Application Tracking Pipeline (FR-10)
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      status TEXT DEFAULT 'INTERESTED', -- INTERESTED, PREPARING, APPLIED, INTERVIEW, ACCEPTED, REJECTED, WITHDRAWN
      applied_date TEXT,
      follow_up_date TEXT,
      notes TEXT DEFAULT '',
      portal_login_info TEXT DEFAULT '',
      submitted_kit_id INTEGER,
      submitted_snapshot_json TEXT DEFAULT '{}',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Deadline and Follow-up Reminders (FR-11)
    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      reminder_type TEXT NOT NULL, -- DEADLINE, FOLLOW_UP, SOURCE_REVIEW, CUSTOM
      due_date TEXT NOT NULL,
      reference_id INTEGER,
      reference_type TEXT DEFAULT 'opportunity', -- opportunity, application, source
      is_dismissed INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Automated Jobs & Execution History (Phase 10)
    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_type TEXT NOT NULL, -- SOURCE_MONITOR, SEARCH_DISCOVERY, RSS_FETCH, VERIFICATION, AUTO_MATCHER
      status TEXT DEFAULT 'COMPLETED', -- RUNNING, COMPLETED, FAILED
      started_at TEXT DEFAULT CURRENT_TIMESTAMP,
      finished_at TEXT,
      summary TEXT DEFAULT '',
      error_log TEXT DEFAULT ''
    );

    -- Structured Profile Sections (Phase 1 — Resume & Academic Provenance)
    CREATE TABLE IF NOT EXISTS profile_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      tech_stack TEXT DEFAULT '',
      role TEXT DEFAULT '',
      duration TEXT DEFAULT '',
      link TEXT DEFAULT '',
      source TEXT DEFAULT 'manual', -- manual, resume
      verified_by_user INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profile_experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL DEFAULT 1,
      organization TEXT NOT NULL,
      role TEXT DEFAULT '',
      duration TEXT DEFAULT '',
      description TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      verified_by_user INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profile_publications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      venue TEXT DEFAULT '',
      year TEXT DEFAULT '',
      link TEXT DEFAULT '',
      authors TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      verified_by_user INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profile_education (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL DEFAULT 1,
      institution TEXT NOT NULL,
      degree TEXT DEFAULT '',
      branch TEXT DEFAULT '',
      start_year TEXT DEFAULT '',
      end_year TEXT DEFAULT '',
      cgpa TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      verified_by_user INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Versioned Application Preparation Kits (Phase 3)
    CREATE TABLE IF NOT EXISTS application_kits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL DEFAULT 1,
      profile_version TEXT DEFAULT '',
      opportunity_version TEXT DEFAULT '',
      provider_model TEXT DEFAULT 'deterministic-template',
      template_version TEXT DEFAULT '1.0',
      status TEXT DEFAULT 'DRAFT', -- DRAFT, REVIEWED
      brief_json TEXT DEFAULT '{}',
      resume_suggestions_json TEXT DEFAULT '[]',
      sop_draft TEXT DEFAULT '',
      project_pitch TEXT DEFAULT '',
      portal_answers_json TEXT DEFAULT '[]',
      outreach_draft TEXT DEFAULT '',
      checklist_json TEXT DEFAULT '[]',
      skill_gap_plan_json TEXT DEFAULT '[]',
      resume_diffs_json TEXT DEFAULT '[]',
      follow_up_drafts_json TEXT DEFAULT '[]',
      noc_lor_drafts_json TEXT DEFAULT '{}',
      interview_prep_json TEXT DEFAULT '{}',
      roadmap_json TEXT DEFAULT '[]',
      context_json TEXT DEFAULT '{}',
      generation_meta_json TEXT DEFAULT '{}',
      tool_payloads_json TEXT DEFAULT '{}',
      revisions_json TEXT DEFAULT '[]',
      edited_sections_json TEXT DEFAULT '[]',
      generation_status TEXT DEFAULT 'DETERMINISTIC_FALLBACK',
      user_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Application Stage Audit History (Phase 4)
    CREATE TABLE IF NOT EXISTS application_stage_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      from_status TEXT DEFAULT '',
      to_status TEXT NOT NULL,
      user_confirmed INTEGER DEFAULT 0,
      note TEXT DEFAULT '',
      changed_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Researcher <-> Opportunity Explicit Links (Phase 6)
    CREATE TABLE IF NOT EXISTS researcher_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      researcher_id INTEGER NOT NULL REFERENCES researchers(id) ON DELETE CASCADE,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      relationship_type TEXT DEFAULT 'MENTIONED_FACULTY', -- PI, HOST_LAB, MENTIONED_FACULTY, CO_ADVISOR
      evidence_snippet TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(researcher_id, opportunity_id)
    );

    -- Tester / Per-User Daily AI Quota Guard
    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      actor_key TEXT NOT NULL,
      usage_date TEXT NOT NULL,
      request_count INTEGER DEFAULT 0,
      last_request_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (actor_key, usage_date)
    );

    -- Email Notification Audit & Opt-In Deduplication Log (Nodemailer)
    CREATE TABLE IF NOT EXISTS notification_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_email TEXT NOT NULL,
      notification_type TEXT NOT NULL, -- DEADLINE_ALERT, DIGEST, PERSONALIZED_DIGEST, TEST
      reference_key TEXT NOT NULL,
      status TEXT DEFAULT 'SENT', -- SENT, SKIPPED_OPT_OUT, FAILED
      error_message TEXT DEFAULT '',
      sent_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(recipient_email, notification_type, reference_key)
    );

    -- Weekly Startup & Industry Outreach Tracker (Manual Send Only)
    CREATE TABLE IF NOT EXISTS outreach_targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      website TEXT DEFAULT '',
      domain TEXT DEFAULT '',
      sector TEXT DEFAULT '',
      stage TEXT DEFAULT 'Startup', -- Seed, Series A, Growth, Startup, MNC, Research Lab
      location TEXT DEFAULT 'India / Remote',
      tech_stack TEXT DEFAULT '',
      why_fit TEXT DEFAULT '',
      contact_name TEXT DEFAULT '',
      contact_role TEXT DEFAULT 'Founder / Engineering Lead',
      contact_email TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      source TEXT DEFAULT 'CURATED', -- CURATED, DISCOVERED, MANUAL
      match_score INTEGER DEFAULT 0,
      status TEXT DEFAULT 'QUEUED', -- QUEUED, DRAFTED, SENT, REPLIED, MEETING, ARCHIVED
      channel TEXT DEFAULT 'BOTH', -- EMAIL, LINKEDIN, BOTH
      email_subject TEXT DEFAULT '',
      email_draft TEXT DEFAULT '',
      linkedin_note TEXT DEFAULT '',
      linkedin_dm TEXT DEFAULT '',
      week_key TEXT DEFAULT '',
      sent_at TEXT,
      follow_up_at TEXT,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ensure default candidate profile exists
  db.exec("INSERT OR IGNORE INTO profile(id) VALUES(1);");

  // Backward-compatibility check: ensure any missing columns on existing tables are added
  const tableColumns = (tableName) => db.prepare(`PRAGMA table_info(${tableName})`).all().map(c => c.name);

  // Opportunities additions (backward-compat for existing dbs)
  const oppCols = tableColumns("opportunities");
  const oppAdditions = {
    institution_type: "TEXT DEFAULT 'OTHER'",
    canonical_url: "TEXT DEFAULT ''",
    department: "TEXT DEFAULT ''",
    laboratory: "TEXT DEFAULT ''",
    country: "TEXT DEFAULT 'India'",
    region: "TEXT DEFAULT 'India'",
    work_mode: "TEXT DEFAULT 'ON_SITE'",
    season: "TEXT DEFAULT ''",
    is_international: "INTEGER DEFAULT 0",
    funding_classification: "TEXT DEFAULT 'UNKNOWN'",
    funding_score: "REAL DEFAULT 0.0",
    stipend_amount: "TEXT DEFAULT ''",
    duration: "TEXT DEFAULT ''",
    application_opens: "TEXT",
    start_date: "TEXT",
    programme_start: "TEXT",
    programme_end: "TEXT",
    is_predicted_date: "INTEGER DEFAULT 0",
    application_url: "TEXT",
    application_procedure: "TEXT DEFAULT ''",
    contact_info: "TEXT DEFAULT ''",
    degree_requirements: "TEXT DEFAULT ''",
    branch_requirements: "TEXT DEFAULT ''",
    year_requirements: "TEXT DEFAULT ''",
    cgpa_requirements: "TEXT DEFAULT ''",
    skills_required: "TEXT DEFAULT ''",
    nationality_restrictions: "TEXT DEFAULT ''",
    language_requirements: "TEXT DEFAULT ''",
    visa_support: "TEXT DEFAULT ''",
    application_status: "TEXT DEFAULT 'OPEN'",
    verification_status: "TEXT DEFAULT 'UNVERIFIED'",
    confidence_score: "REAL DEFAULT 0.0",
    source_url: "TEXT",
    publication_date: "TEXT",
    last_verified_at: "TEXT DEFAULT CURRENT_TIMESTAMP",
    ignored: "INTEGER DEFAULT 0",
    last_viewed_at: "TEXT"
  };
  for (const [col, def] of Object.entries(oppAdditions)) {
    if (!oppCols.includes(col)) {
      try { db.exec(`ALTER TABLE opportunities ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Organizations additions
  const orgCols = tableColumns("organizations");
  const orgAdditions = {
    country: "TEXT DEFAULT 'India'",
    region: "TEXT DEFAULT 'India'",
    is_international: "INTEGER DEFAULT 0"
  };
  for (const [col, def] of Object.entries(orgAdditions)) {
    if (!orgCols.includes(col)) {
      try { db.exec(`ALTER TABLE organizations ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Researchers additions
  const resCols = tableColumns("researchers");
  const resAdditions = {
    designation: "TEXT DEFAULT ''",
    lab_url: "TEXT",
    email: "TEXT DEFAULT ''",
    country: "TEXT DEFAULT 'India'",
    region: "TEXT DEFAULT 'India'",
    is_international: "INTEGER DEFAULT 0",
    recruitment_evidence: "TEXT DEFAULT ''",
    last_verified_at: "TEXT DEFAULT CURRENT_TIMESTAMP",
    saved: "INTEGER DEFAULT 0"
  };
  for (const [col, def] of Object.entries(resAdditions)) {
    if (!resCols.includes(col)) {
      try { db.exec(`ALTER TABLE researchers ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Profile additions
  const profCols = tableColumns("profile");
  const profAdditions = {
    name: "TEXT DEFAULT 'Student Researcher'",
    current_year: "INTEGER DEFAULT 2",
    cgpa: "REAL DEFAULT 8.5",
    skills: "TEXT DEFAULT 'C, C++, Python, JavaScript, Linux, Git, SQL, Docker, Machine Learning, Network Security'",
    languages: "TEXT DEFAULT 'Python, C++, C, JavaScript, Bash'",
    technical_interests: "TEXT DEFAULT 'Cybersecurity, Computer Science, Artificial Intelligence, Machine Learning, Digital Forensics, Computer Networks, Backend Engineering, Databases'",
    research_interests: "TEXT DEFAULT 'Network Security, Applied Cryptography, Adversarial ML, Intrusion Detection Systems, High Performance Distributed Databases'",
    preferred_locations: "TEXT DEFAULT 'India, Remote, Delhi NCR, Mumbai, Kanpur, Bangalore'",
    location_preference: "TEXT DEFAULT 'India, Remote'",
    willing_to_relocate: "INTEGER DEFAULT 0",
    passport_held: "INTEGER DEFAULT 1",
    open_to_international: "INTEGER DEFAULT 1",
    target_season: "TEXT DEFAULT 'Summer 2027'",
    funding_preference: "TEXT DEFAULT 'PRIORITIZE_PAID'",
    preferred_duration: "TEXT DEFAULT '2-3 Months (Summer/Winter)'",
    availability: "TEXT DEFAULT 'Summer 2027 (May-July) and Winter 2026 (Dec-Jan)'",
    preferences: "TEXT DEFAULT 'Prioritize paid opportunities; include academically valuable unpaid research.'",
    bio: "TEXT DEFAULT ''",
    coursework: "TEXT DEFAULT ''",
    portfolio_links: "TEXT DEFAULT '{}'",
    resume_consent: "INTEGER DEFAULT 0",
    raw_resume_retention: "TEXT DEFAULT 'NONE'",
    resume_uploaded_at: "TEXT",
    email: "TEXT DEFAULT ''",
    email_notifications_enabled: "INTEGER DEFAULT 0",
    email_digest_frequency: "TEXT DEFAULT 'WEEKLY'",
    email_min_match_score: "INTEGER DEFAULT 60",
    email_include_outreach: "INTEGER DEFAULT 1",
    email_include_deadlines: "INTEGER DEFAULT 1",
    target_roles: "TEXT DEFAULT 'Software Engineering Intern, Backend Intern, AI/ML Intern, Cybersecurity Intern, Research Intern'",
    target_company_types: "TEXT DEFAULT 'ALL'",
    weekly_outreach_goal: "INTEGER DEFAULT 10",
    timezone: "TEXT DEFAULT 'Asia/Kolkata'",
    country: "TEXT DEFAULT 'India'",
    embedding_json: "TEXT DEFAULT ''",
    updated_at: "TEXT DEFAULT CURRENT_TIMESTAMP"
  };
  for (const [col, def] of Object.entries(profAdditions)) {
    if (!profCols.includes(col)) {
      try { db.exec(`ALTER TABLE profile ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Source snapshot semantic diff additions (Phase 5)
  const snapCols = tableColumns("source_snapshots");
  for (const [col, def] of Object.entries({
    normalized_text: "TEXT DEFAULT ''",
    change_type: "TEXT DEFAULT 'NONE'",
    diff_summary: "TEXT DEFAULT ''",
    change_confidence: "REAL DEFAULT 0.0",
    needs_review: "INTEGER DEFAULT 0"
  })) {
    if (!snapCols.includes(col)) {
      try { db.exec(`ALTER TABLE source_snapshots ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Researcher organization FK addition (Phase 6)
  const resOrgCols = tableColumns("researchers");
  if (!resOrgCols.includes("organization_id")) {
    try { db.exec("ALTER TABLE researchers ADD COLUMN organization_id INTEGER"); } catch {}
  }

  // Discovery runs & discovered URLs additions
  const runCols = tableColumns("discovery_runs");
  for (const [col, def] of Object.entries({
    opportunities_created: "INTEGER DEFAULT 0",
    opportunities_updated: "INTEGER DEFAULT 0",
    providers_used: "TEXT DEFAULT ''"
  })) {
    if (!runCols.includes(col)) {
      try { db.exec(`ALTER TABLE discovery_runs ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  const durlCols = tableColumns("discovered_urls");
  for (const [col, def] of Object.entries({
    institution_type: "TEXT DEFAULT 'OTHER'",
    authenticity_score: "INTEGER DEFAULT 0",
    rejection_reason: "TEXT DEFAULT ''",
    opportunity_id: "INTEGER"
  })) {
    if (!durlCols.includes(col)) {
      try { db.exec(`ALTER TABLE discovered_urls ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Opportunities semantic embedding addition
  if (!oppCols.includes("embedding_json")) {
    try { db.exec("ALTER TABLE opportunities ADD COLUMN embedding_json TEXT DEFAULT ''"); } catch {}
  }

  // Applications submission snapshot additions
  const appCols = tableColumns("applications");
  for (const [col, def] of Object.entries({
    submitted_kit_id: "INTEGER",
    submitted_snapshot_json: "TEXT DEFAULT '{}'"
  })) {
    if (!appCols.includes(col)) {
      try { db.exec(`ALTER TABLE applications ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Application kits extended prep fields
  const kitCols = tableColumns("application_kits");
  for (const [col, def] of Object.entries({
    resume_diffs_json: "TEXT DEFAULT '[]'",
    follow_up_drafts_json: "TEXT DEFAULT '[]'",
    noc_lor_drafts_json: "TEXT DEFAULT '{}'",
    interview_prep_json: "TEXT DEFAULT '{}'",
    roadmap_json: "TEXT DEFAULT '[]'",
    context_json: "TEXT DEFAULT '{}'",
    generation_meta_json: "TEXT DEFAULT '{}'",
    tool_payloads_json: "TEXT DEFAULT '{}'",
    revisions_json: "TEXT DEFAULT '[]'",
    edited_sections_json: "TEXT DEFAULT '[]'",
    generation_status: "TEXT DEFAULT 'DETERMINISTIC_FALLBACK'"
  })) {
    if (!kitCols.includes(col)) {
      try { db.exec(`ALTER TABLE application_kits ADD COLUMN ${col} ${def}`); } catch {}
    }
  }

  // Create indexes for fast searches and filtering
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_opportunities_deadline ON opportunities(deadline);
    CREATE INDEX IF NOT EXISTS idx_opportunities_category ON opportunities(category);
    CREATE INDEX IF NOT EXISTS idx_opportunities_funding ON opportunities(funding);
    CREATE INDEX IF NOT EXISTS idx_opportunities_region ON opportunities(region);
    CREATE INDEX IF NOT EXISTS idx_opportunities_work_mode ON opportunities(work_mode);
    CREATE INDEX IF NOT EXISTS idx_opportunities_season ON opportunities(season);
    CREATE INDEX IF NOT EXISTS idx_opportunities_inst_type ON opportunities(institution_type);
    CREATE INDEX IF NOT EXISTS idx_opportunities_canonical ON opportunities(canonical_url);
    CREATE INDEX IF NOT EXISTS idx_opportunities_funding_class ON opportunities(funding_classification);
    CREATE INDEX IF NOT EXISTS idx_opp_funding_opp_id ON opportunity_funding(opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_opportunities_org ON opportunities(organization);
    CREATE INDEX IF NOT EXISTS idx_researchers_org ON researchers(organization);
    CREATE INDEX IF NOT EXISTS idx_sources_status ON sources(status);
    CREATE INDEX IF NOT EXISTS idx_sources_org ON sources(organization);
    CREATE INDEX IF NOT EXISTS idx_discovered_urls_url ON discovered_urls(url);
    CREATE INDEX IF NOT EXISTS idx_applications_opp ON applications(opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(due_date);
    CREATE INDEX IF NOT EXISTS idx_profile_projects_pid ON profile_projects(profile_id);
    CREATE INDEX IF NOT EXISTS idx_profile_exp_pid ON profile_experiences(profile_id);
    CREATE INDEX IF NOT EXISTS idx_profile_pub_pid ON profile_publications(profile_id);
    CREATE INDEX IF NOT EXISTS idx_profile_edu_pid ON profile_education(profile_id);
    CREATE INDEX IF NOT EXISTS idx_app_kits_opp ON application_kits(opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_stage_hist_app ON application_stage_history(application_id);
    CREATE INDEX IF NOT EXISTS idx_res_opp_res ON researcher_opportunities(researcher_id);
    CREATE INDEX IF NOT EXISTS idx_res_opp_opp ON researcher_opportunities(opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_outreach_status ON outreach_targets(status);
    CREATE INDEX IF NOT EXISTS idx_outreach_week ON outreach_targets(week_key);
    CREATE INDEX IF NOT EXISTS idx_outreach_domain ON outreach_targets(domain);
  `);
}

module.exports = { setupSchema };
