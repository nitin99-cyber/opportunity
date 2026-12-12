# Implementation Roadmap

## Principle
Extend the existing codebase incrementally. Inspect before editing. Preserve working features and data. Deliver tested vertical slices.

## Phase 0 — Reconnaissance and baseline
Inspect repository, branch, working tree, Node version, scripts, README, schema/migrations, server routes, `lib/`, frontend and tests. Run tests and record exact results. Smoke-test core routes where feasible. Reconcile the audit, especially search providers and resume retention. Produce a file-specific plan.

Deliverable: baseline report separating verified, partially verified, missing and broken capabilities.

## Phase 1 — Profile and resume foundation
- Define backward-compatible profile fields for education, skills, interests, projects, experience, coursework, publications, languages and portfolio links.
- Retain only structured data needed for matching and preparation.
- Raw resume retention requires clear consent, protection, deletion and retention policy.
- Preserve provenance and original facts; never fabricate achievements.
- Add profile review/correction.

Acceptance: resume upload creates a reviewable profile; old records remain compatible; parsing failure and privacy tests pass.

## Phase 2 — Skill normalization and hybrid matching
- Add normalized skill taxonomy and aliases (ML/Machine Learning, infosec/cybersecurity).
- Exclude/down-weight ambiguous short tokens.
- Add semantic similarity as supporting signal with provider abstraction and fallback.
- Keep explicit eligibility rules separate and authoritative.
- Explain matched, related, missing and unknown requirements.
- Do not present match score as admission probability.

Acceptance: synonym, noise, hard-restriction, unknown-eligibility and explanation tests pass.

## Phase 3 — Application kit foundation
- Add versioned `application_kits` linked to profile and opportunity.
- Generate on explicit request or opt-in after Save/INTERESTED.
- Include tailored resume suggestions, SOP/motivation draft, project pitch, portal answers, outreach draft, skill-gap plan and source-backed opportunity brief.
- Record opportunity/profile versions, timestamp, provider/model and template version.
- Label drafts. Never invent experience or claim the student read a paper without confirmation.

Acceptance: drafts are editable and auditable; nothing is sent or submitted.

## Phase 4 — Application lifecycle automation
- Connect Save and INTERESTED to one idempotent application record.
- PREPARING can generate checklist from published instructions.
- APPLIED date is set only after user confirms submission; create configurable reminders.
- Track stage history, timestamps and notes.
- Store user-selected submission snapshots.
- Add snooze/dismiss and timezone-aware reminders.

Acceptance: transitions and retries do not create duplicate records or reminders.

## Phase 5 — Semantic page-change intelligence
- Preserve old/new normalized text.
- Classify deadline, status, dates, funding, eligibility, requirements and application URL changes.
- Store evidence, source URL, observation time and confidence.
- Require review for uncertain/conflicting changes.
- Notify only material changes.

Acceptance: fixtures distinguish layout-only changes from meaningful changes.

## Phase 6 — Researcher and organization intelligence
- Link researcher, lab, organization and opportunity.
- Use public scholarly APIs where appropriate and within terms.
- Enrich research themes with citations and observed dates.
- Pair relevant researchers with opportunities.
- Keep `RESEARCH_LEAD` separate from `CONFIRMED_OPENING`.
- Never infer a vacancy from research interests or an email address.

## Phase 7 — Portfolio/GitHub
- Optional user-supplied public GitHub/portfolio URL.
- Respect API limits and terms.
- Let user choose repositories to use.
- Match project evidence to requirements; do not infer proficiency from stars.
- Support disconnect and deletion.

## Phase 8 — Browser copilot (later/optional)
- Consider extension/local helper only after core workflows are stable.
- Autofill only appropriate fields and show values for review.
- Never bypass authentication, CAPTCHA or access controls.
- Never click final Submit automatically.

## Phase 9 — Ask Radar and digests (later/optional)
- Natural-language query over user data and public opportunity records.
- Dashboard digest for new matches, newly opened portals, material changes and upcoming deadlines.
- External email/Telegram only with explicit opt-in and disable controls. Dashboard-only remains default.

## Priority
P0: Phase 0, 1, 2 and application-kit foundation.
P1: Phase 4, 5 and 6.
P2: Phase 7.
P3: Phase 8 and 9.

Do not build all phases concurrently.
