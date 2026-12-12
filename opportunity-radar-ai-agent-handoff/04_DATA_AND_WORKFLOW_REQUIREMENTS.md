# Data and Workflow Requirements

This is a logical contract, not a mandate to create every table exactly as named. Inspect the current schema and adapt with minimal backward-compatible migrations.

## Logical entities
- `profile`: academic profile and preferences.
- structured resume sections/projects/experience.
- `organizations`: universities, companies, institutes, government bodies, labs and nonprofits.
- `sources`: public webpages, RSS/Atom feeds, search results and official application pages.
- `source_snapshots`: normalized content, hash, observed time and change history.
- `opportunities`: canonical opportunity record.
- `opportunity_evidence`: claim-specific source references and snippets.
- `opportunity_funding`: financial support components and conditions.
- `opportunity_requirements`: eligibility and application requirements.
- `researchers`: public researcher profiles and research areas.
- researcher/organization/opportunity relationship records.
- `applications`: user tracking record and stage history.
- `application_kits`: generated drafts and version metadata.
- `reminders`: user-configurable reminders.
- optional `user_feedback`: saved/ignored actions for preference learning.

## Opportunity fields
Preserve title, description, type, organization/source references, country/city/location, work mode, season, programme dates, opening date, deadline, application URL, application status, verification status, eligibility, structured requirements, funding classification/components, last checked/verified timestamps, provenance and evidence.

## Funding component contract
Each component supports:
- type: stipend, travel, airfare, accommodation, meals, tuition, visa, relocation, other.
- amount and currency where applicable.
- frequency/coverage basis.
- status: covered, partially covered, not covered, conditional, unknown.
- conditions/exclusions.
- evidence reference and verification state.

Do not infer not-covered from missing text.

## Separate statuses
Application status: UPCOMING, OPEN, CLOSED, PAUSED, CANCELLED, UNKNOWN.
Verification: VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, STALE, CONFLICTED.
Eligibility: ELIGIBLE, POSSIBLY_ELIGIBLE, INELIGIBLE, INSUFFICIENT_INFORMATION.

## Application lifecycle
Stages: INTERESTED, PREPARING, APPLIED, INTERVIEW, ACCEPTED, REJECTED.

- Save and tracker creation must be idempotent.
- PREPARING may offer a kit and checklist.
- APPLIED requires user confirmation; set `applied_date` at confirmation, not draft creation.
- Reminder creation must be idempotent.
- Preserve stage history, timestamps and notes.
- No stage transition sends external communications or makes commitments.

## Application kit artifacts
Opportunity brief with evidence; tailored resume suggestions; SOP/motivation draft; research proposal/project pitch; portal-answer drafts; outreach draft; document checklist; skill-gap plan; interview preparation.

Record opportunity/profile versions, generation timestamp, model/provider and template version, user edits/approval state, and source references.

## Matching output
Keep relevance, eligibility, funding, feasibility and verification separate. Explain matched/missing/unknown criteria. A high semantic score must not conceal an explicit ineligibility or poor verification state.

## Explorer defaults
Worldwide; all opportunity types; fully funded preferred; all work modes; Summer 2027. Funding preference affects sorting, not exclusion.
