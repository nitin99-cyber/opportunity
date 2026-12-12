# Test and Acceptance Plan

## Baseline
Run the existing test command before changes. Record Node version, exact command, pass/fail count and existing failures. Do not alter tests merely to make them green. Add regression tests before refactoring.

## Profile/resume
Test PDF/text parsing, malformed/empty/oversized files, review/correction, structured project retention, no invented facts, consent and deletion.

## Matching/eligibility
Test skill aliases, short-token noise, related concepts, explicit degree/year/citizenship restrictions, missing data as INSUFFICIENT_INFORMATION, explanations and funding preference ranking without exclusion.

## Discovery/monitoring
Test provider success/failure/timeout/rate limits, RSS and Atom, URL canonicalization, duplicate detection, SSRF blocks, redirect-hop validation, DNS rebinding defenses, byte/time limits, and snapshot classification.

## Extraction/verification
Test evidence for material claims, ambiguous dates, stipend versus full funding, unknown coverage, official domain versus vacancy verification, conflicting sources, expired deadlines and stale records.

## Application lifecycle
Test idempotent save, no duplicate application, checklist generation, user-confirmed APPLIED date, idempotent/timezone-aware reminders, stage history and no external sending/submission.

## End-to-end scenario
1. Start with clean test database.
2. Confirm defaults: Worldwide, All types, Fully funded preferred, All modes, Summer 2027.
3. Discover from controlled test sources.
4. Ingest a test opportunity with deadline, eligibility and funding evidence.
5. Verify extraction, evidence, verification and deduplication.
6. Match against a test profile; display separate relevance, eligibility, funding and verification.
7. Save and generate a kit only on explicit user action.
8. Move to PREPARING and verify checklist.
9. Confirm APPLIED and verify date/reminder.
10. Confirm no email or application was sent automatically.

## Release gate
A phase is complete only when tests pass, migrations are backward-compatible, existing UI behavior remains intact, relevant security checks pass, a smoke test is recorded and limitations are documented.
