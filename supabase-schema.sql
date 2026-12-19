-- Opportunity Radar — Supabase PostgreSQL Production Schema
-- Safe to run repeatedly in Supabase SQL Editor or auto-applied when DATABASE_URL is configured.

CREATE TABLE IF NOT EXISTS organizations (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  organization_type TEXT NOT NULL DEFAULT 'OTHER',
  website TEXT,
  location TEXT DEFAULT 'India',
  country TEXT DEFAULT 'India',
  region TEXT DEFAULT 'India',
  is_international INTEGER DEFAULT 0,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sources (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  organization TEXT NOT NULL,
  source_type TEXT DEFAULT 'OFFICIAL_PAGE',
  url TEXT NOT NULL UNIQUE,
  frequency TEXT DEFAULT 'WEEKLY',
  status TEXT DEFAULT 'PENDING_REVIEW',
  trust_level TEXT DEFAULT 'OFFICIAL_DOMAIN_UNCONFIRMED',
  organization_type TEXT DEFAULT 'OTHER',
  allowed_domain TEXT,
  allowed_path_prefix TEXT,
  last_checked_at TEXT,
  last_success_at TEXT,
  next_check_at TEXT,
  consecutive_failures INTEGER DEFAULT 0,
  review_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS opportunities (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  organization TEXT NOT NULL,
  institution_type TEXT DEFAULT 'OTHER',
  canonical_url TEXT DEFAULT '',
  department TEXT DEFAULT '',
  laboratory TEXT DEFAULT '',
  category TEXT DEFAULT 'RESEARCH_INTERNSHIP',
  location TEXT DEFAULT 'India',
  country TEXT DEFAULT 'India',
  region TEXT DEFAULT 'India',
  work_mode TEXT DEFAULT 'ON_SITE',
  season TEXT DEFAULT '',
  is_international INTEGER DEFAULT 0,
  funding TEXT DEFAULT 'UNKNOWN',
  funding_classification TEXT DEFAULT 'UNKNOWN',
  funding_score DOUBLE PRECISION DEFAULT 0.0,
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
  application_status TEXT DEFAULT 'OPEN',
  verification_status TEXT DEFAULT 'UNVERIFIED',
  confidence_score DOUBLE PRECISION DEFAULT 0.0,
  source_url TEXT,
  publication_date TEXT,
  last_verified_at TEXT,
  saved INTEGER DEFAULT 0,
  ignored INTEGER DEFAULT 0,
  last_viewed_at TEXT,
  embedding_json TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS opportunity_funding (
  id SERIAL PRIMARY KEY,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  component TEXT NOT NULL,
  amount TEXT DEFAULT '',
  currency TEXT DEFAULT '',
  frequency TEXT DEFAULT '',
  is_covered INTEGER DEFAULT 0,
  is_unknown INTEGER DEFAULT 1,
  evidence_snippet TEXT DEFAULT '',
  source_url TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS opportunity_evidence (
  id SERIAL PRIMARY KEY,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  snippet TEXT NOT NULL,
  source_url TEXT NOT NULL,
  extracted_at TEXT
);

CREATE TABLE IF NOT EXISTS researchers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  organization TEXT NOT NULL,
  organization_id INTEGER,
  department TEXT DEFAULT '',
  designation TEXT DEFAULT '',
  research_areas TEXT DEFAULT '',
  profile_url TEXT,
  lab_url TEXT,
  email TEXT DEFAULT '',
  country TEXT DEFAULT 'India',
  region TEXT DEFAULT 'India',
  is_international INTEGER DEFAULT 0,
  signal_status TEXT DEFAULT 'RESEARCH_LEAD',
  recruitment_evidence TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  last_verified_at TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS researcher_opportunities (
  id SERIAL PRIMARY KEY,
  researcher_id INTEGER NOT NULL REFERENCES researchers(id) ON DELETE CASCADE,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  relationship_type TEXT DEFAULT 'MENTIONED_FACULTY',
  evidence_snippet TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(researcher_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT DEFAULT '',
  degree TEXT DEFAULT '',
  branch TEXT DEFAULT '',
  institution TEXT DEFAULT '',
  current_year INTEGER DEFAULT 0,
  graduation_year INTEGER DEFAULT 0,
  cgpa DOUBLE PRECISION DEFAULT 0,
  skills TEXT DEFAULT '',
  languages TEXT DEFAULT '',
  coursework TEXT DEFAULT '',
  technical_interests TEXT DEFAULT '',
  research_interests TEXT DEFAULT '',
  preferred_locations TEXT DEFAULT '',
  location_preference TEXT DEFAULT '',
  willing_to_relocate INTEGER DEFAULT 0,
  passport_held INTEGER DEFAULT 0,
  open_to_international INTEGER DEFAULT 1,
  target_season TEXT DEFAULT '',
  funding_preference TEXT DEFAULT 'PRIORITIZE_PAID',
  preferred_duration TEXT DEFAULT '',
  availability TEXT DEFAULT '',
  preferences TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  portfolio_links TEXT DEFAULT '{}',
  resume_consent INTEGER DEFAULT 0,
  raw_resume_retention TEXT DEFAULT 'NONE',
  resume_uploaded_at TEXT,
  email TEXT DEFAULT '',
  email_notifications_enabled INTEGER DEFAULT 0,
  email_digest_frequency TEXT DEFAULT 'WEEKLY',
  email_min_match_score INTEGER DEFAULT 60,
  email_include_outreach INTEGER DEFAULT 1,
  email_include_deadlines INTEGER DEFAULT 1,
  target_roles TEXT DEFAULT '',
  target_company_types TEXT DEFAULT 'ALL',
  weekly_outreach_goal INTEGER DEFAULT 10,
  timezone TEXT DEFAULT 'UTC',
  country TEXT DEFAULT '',
  embedding_json TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profile_projects (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  tech_stack TEXT DEFAULT '',
  role TEXT DEFAULT '',
  duration TEXT DEFAULT '',
  link TEXT DEFAULT '',
  source TEXT DEFAULT 'manual',
  verified_by_user INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profile_experiences (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL DEFAULT 1,
  organization TEXT NOT NULL,
  role TEXT DEFAULT '',
  duration TEXT DEFAULT '',
  description TEXT DEFAULT '',
  source TEXT DEFAULT 'manual',
  verified_by_user INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profile_publications (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  venue TEXT DEFAULT '',
  year TEXT DEFAULT '',
  link TEXT DEFAULT '',
  authors TEXT DEFAULT '',
  source TEXT DEFAULT 'manual',
  verified_by_user INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profile_education (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL DEFAULT 1,
  institution TEXT NOT NULL,
  degree TEXT DEFAULT '',
  branch TEXT DEFAULT '',
  start_year TEXT DEFAULT '',
  end_year TEXT DEFAULT '',
  cgpa TEXT DEFAULT '',
  source TEXT DEFAULT 'manual',
  verified_by_user INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
  id SERIAL PRIMARY KEY,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'INTERESTED',
  applied_date TEXT,
  follow_up_date TEXT,
  notes TEXT DEFAULT '',
  portal_login_info TEXT DEFAULT '',
  submitted_kit_id INTEGER,
  submitted_snapshot_json TEXT DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS application_kits (
  id SERIAL PRIMARY KEY,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  profile_id INTEGER NOT NULL DEFAULT 1,
  profile_version TEXT DEFAULT '',
  opportunity_version TEXT DEFAULT '',
  provider_model TEXT DEFAULT 'deterministic-template',
  template_version TEXT DEFAULT '1.0',
  status TEXT DEFAULT 'DRAFT',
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
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS application_stage_history (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_status TEXT DEFAULT '',
  to_status TEXT NOT NULL,
  user_confirmed INTEGER DEFAULT 0,
  note TEXT DEFAULT '',
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reminders (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  reminder_type TEXT NOT NULL,
  due_date TEXT NOT NULL,
  reference_id INTEGER,
  reference_type TEXT DEFAULT 'opportunity',
  is_dismissed INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  actor_key TEXT NOT NULL,
  usage_date TEXT NOT NULL,
  request_count INTEGER DEFAULT 0,
  last_request_at TEXT,
  PRIMARY KEY (actor_key, usage_date)
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id SERIAL PRIMARY KEY,
  recipient_email TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  reference_key TEXT NOT NULL,
  status TEXT DEFAULT 'SENT',
  error_message TEXT DEFAULT '',
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(recipient_email, notification_type, reference_key)
);

CREATE TABLE IF NOT EXISTS source_checks (
  id SERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  http_status INTEGER,
  response_time_ms INTEGER,
  content_length INTEGER,
  new_links_found INTEGER DEFAULT 0,
  opportunities_found INTEGER DEFAULT 0,
  error_message TEXT DEFAULT '',
  checked_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS source_snapshots (
  id SERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL,
  content_preview TEXT,
  normalized_text TEXT DEFAULT '',
  change_type TEXT DEFAULT 'NONE',
  diff_summary TEXT DEFAULT '',
  change_confidence DOUBLE PRECISION DEFAULT 0.0,
  needs_review INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS discovery_runs (
  id SERIAL PRIMARY KEY,
  run_type TEXT NOT NULL DEFAULT 'SEARCH',
  query_or_target TEXT,
  urls_found INTEGER DEFAULT 0,
  new_urls INTEGER DEFAULT 0,
  opportunities_created INTEGER DEFAULT 0,
  opportunities_updated INTEGER DEFAULT 0,
  providers_used TEXT DEFAULT '',
  status TEXT DEFAULT 'COMPLETED',
  error_message TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS discovered_urls (
  id SERIAL PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  title TEXT DEFAULT '',
  snippet TEXT DEFAULT '',
  source_type TEXT DEFAULT 'SEARCH_RESULT',
  discovery_run_id INTEGER REFERENCES discovery_runs(id),
  organization TEXT DEFAULT '',
  institution_type TEXT DEFAULT 'OTHER',
  authenticity_score INTEGER DEFAULT 0,
  rejection_reason TEXT DEFAULT '',
  opportunity_id INTEGER,
  status TEXT DEFAULT 'NEW',
  discovered_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jobs (
  id SERIAL PRIMARY KEY,
  job_type TEXT NOT NULL,
  status TEXT DEFAULT 'COMPLETED',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TEXT,
  summary TEXT DEFAULT '',
  error_log TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS outreach_targets (
  id SERIAL PRIMARY KEY,
  company_name TEXT NOT NULL,
  website TEXT DEFAULT '',
  domain TEXT DEFAULT '',
  sector TEXT DEFAULT '',
  stage TEXT DEFAULT 'Startup',
  location TEXT DEFAULT 'India / Remote',
  tech_stack TEXT DEFAULT '',
  why_fit TEXT DEFAULT '',
  contact_name TEXT DEFAULT '',
  contact_role TEXT DEFAULT 'Founder / Engineering Lead',
  contact_email TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  source TEXT DEFAULT 'CURATED',
  match_score INTEGER DEFAULT 0,
  status TEXT DEFAULT 'QUEUED',
  channel TEXT DEFAULT 'BOTH',
  email_subject TEXT DEFAULT '',
  email_draft TEXT DEFAULT '',
  linkedin_note TEXT DEFAULT '',
  linkedin_dm TEXT DEFAULT '',
  week_key TEXT DEFAULT '',
  sent_at TEXT,
  follow_up_at TEXT,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Idempotent column additions for existing Supabase deployments
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS region TEXT DEFAULT 'India';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_international INTEGER DEFAULT 0;

ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS institution_type TEXT DEFAULT 'OTHER';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS canonical_url TEXT DEFAULT '';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS embedding_json TEXT DEFAULT '';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS ignored INTEGER DEFAULT 0;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS last_viewed_at TEXT;

ALTER TABLE researchers ADD COLUMN IF NOT EXISTS organization_id INTEGER;
ALTER TABLE researchers ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India';
ALTER TABLE researchers ADD COLUMN IF NOT EXISTS region TEXT DEFAULT 'India';
ALTER TABLE researchers ADD COLUMN IF NOT EXISTS is_international INTEGER DEFAULT 0;
ALTER TABLE researchers ADD COLUMN IF NOT EXISTS recruitment_evidence TEXT DEFAULT '';
ALTER TABLE researchers ADD COLUMN IF NOT EXISTS last_verified_at TEXT;
ALTER TABLE researchers ADD COLUMN IF NOT EXISTS saved INTEGER DEFAULT 0;

ALTER TABLE profile ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS coursework TEXT DEFAULT '';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS portfolio_links TEXT DEFAULT '{}';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS resume_consent INTEGER DEFAULT 0;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS raw_resume_retention TEXT DEFAULT 'NONE';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS resume_uploaded_at TEXT;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS email_notifications_enabled INTEGER DEFAULT 0;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS email_digest_frequency TEXT DEFAULT 'WEEKLY';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS email_min_match_score INTEGER DEFAULT 60;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS email_include_outreach INTEGER DEFAULT 1;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS email_include_deadlines INTEGER DEFAULT 1;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS target_roles TEXT DEFAULT '';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS target_company_types TEXT DEFAULT 'ALL';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS weekly_outreach_goal INTEGER DEFAULT 10;
ALTER TABLE profile ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS country TEXT DEFAULT '';
ALTER TABLE profile ADD COLUMN IF NOT EXISTS embedding_json TEXT DEFAULT '';

ALTER TABLE applications ADD COLUMN IF NOT EXISTS submitted_kit_id INTEGER;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS submitted_snapshot_json TEXT DEFAULT '{}';

ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS resume_diffs_json TEXT DEFAULT '[]';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS follow_up_drafts_json TEXT DEFAULT '[]';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS noc_lor_drafts_json TEXT DEFAULT '{}';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS interview_prep_json TEXT DEFAULT '{}';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS roadmap_json TEXT DEFAULT '[]';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS context_json TEXT DEFAULT '{}';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS generation_meta_json TEXT DEFAULT '{}';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS tool_payloads_json TEXT DEFAULT '{}';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS revisions_json TEXT DEFAULT '[]';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS edited_sections_json TEXT DEFAULT '[]';
ALTER TABLE application_kits ADD COLUMN IF NOT EXISTS generation_status TEXT DEFAULT 'DETERMINISTIC_FALLBACK';

ALTER TABLE source_snapshots ADD COLUMN IF NOT EXISTS normalized_text TEXT DEFAULT '';
ALTER TABLE source_snapshots ADD COLUMN IF NOT EXISTS change_type TEXT DEFAULT 'NONE';
ALTER TABLE source_snapshots ADD COLUMN IF NOT EXISTS diff_summary TEXT DEFAULT '';
ALTER TABLE source_snapshots ADD COLUMN IF NOT EXISTS change_confidence DOUBLE PRECISION DEFAULT 0.0;
ALTER TABLE source_snapshots ADD COLUMN IF NOT EXISTS needs_review INTEGER DEFAULT 0;

ALTER TABLE discovery_runs ADD COLUMN IF NOT EXISTS opportunities_created INTEGER DEFAULT 0;
ALTER TABLE discovery_runs ADD COLUMN IF NOT EXISTS opportunities_updated INTEGER DEFAULT 0;
ALTER TABLE discovery_runs ADD COLUMN IF NOT EXISTS providers_used TEXT DEFAULT '';

ALTER TABLE discovered_urls ADD COLUMN IF NOT EXISTS institution_type TEXT DEFAULT 'OTHER';
ALTER TABLE discovered_urls ADD COLUMN IF NOT EXISTS authenticity_score INTEGER DEFAULT 0;
ALTER TABLE discovered_urls ADD COLUMN IF NOT EXISTS rejection_reason TEXT DEFAULT '';
ALTER TABLE discovered_urls ADD COLUMN IF NOT EXISTS opportunity_id INTEGER;

-- ==========================================
-- Multi-Tenant Authentication & Access Control
-- ==========================================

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
