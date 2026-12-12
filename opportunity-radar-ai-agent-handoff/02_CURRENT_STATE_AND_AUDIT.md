# Current State and Audit — Evidence and Caveats

## Source
This summarizes the user-provided 175-line project analysis. That analysis says it inspected server, database schema, backend modules and frontend.

**Caveat:** This is not proof that the current checkout runs. Verify all claims against source code and execute tests. This handoff does not claim the project was run or is production-ready.

## Capabilities reported by the supplied audit

| Area | Reported capability | Verify |
|---|---|---|
| Discovery | Spec/profile-driven queries; Indian sources and selected international labs; DuckDuckGo Lite, Bing RSS, optional Gemini Search Grounding | Provider execution, query behavior, error handling, rate limits and real results |
| Monitoring | SSRF-protected fetch, HTML/RSS parsing, SHA-256 snapshots, URL canonicalization/deduplication | Redirect validation, DNS rebinding, byte/time limits, Atom and duplicates |
| Extraction | Deadlines, stipend/funding components, work mode, season, eligibility, evidence snippets; Gemini JSON plus fallback | Accuracy, evidence mapping, unknown handling |
| Verification | Official-domain checks, stale/expired flags, third-party evaluation, OCR and scam indicators | Page-specific evidence, false positives/negatives |
| Matching | Relevance, eligibility, funding, feasibility and verification dimensions | Normalization, short-token noise, hard eligibility and explanations |
| Resume | PDF/text parsing into degree, branch, CGPA, skills, languages and interests | Whether full resume detail is retained, consent and security |
| Tracking | Six stages: INTERESTED, PREPARING, APPLIED, INTERVIEW, ACCEPTED, REJECTED | Stage transitions, timestamps, reminders and history |
| Scheduler | Periodic verification/reminder sync, reportedly every five minutes | Idempotency, overlap prevention, failure recovery and timezone behavior |

## Gaps reported

### Resume retention
The audit says the resume upload route extracts profile keywords but discards full resume text, project descriptions, publications and detailed experience. Verify. If accurate, add a reviewable structured profile and controlled retention. Do not retain raw resume content indefinitely by default.

### Keyword matching
The audit identifies substring matching such as `oppText.includes(item)`. This misses synonyms and can create noise from short tokens. Add skill normalization and semantic similarity as supporting signals. Explicit eligibility rules remain authoritative.

### Disconnected workflows
The audit says Save only toggles a flag; researchers and opportunities are not linked; APPLIED does not set `applied_date` or create suitable reminders. Verify and connect these workflows idempotently.

### Blind snapshot diffs
The audit says snapshots store hashes but do not identify semantic changes. Add change classification for deadlines, status, dates, funding, eligibility and requirements, retaining before/after evidence and confidence.

### Researcher leads
Link researcher, lab, organization and opportunity records. Research interests are not vacancy evidence. Keep research leads distinct from confirmed openings.

## Additional risks
- **Discovery discrepancy:** Earlier inspection described limited/predefined URL discovery, while this supplied audit describes live search providers. Inspect current code and prove what works.
- **Verification:** A trusted domain does not prove a specific vacancy is open or every extracted claim is correct.
- **Funding:** Separate stipend, travel, housing, meals, visa and fees. Unknown is not zero or not covered.
- **Eligibility:** Explicit restrictions must be respected. Missing data must not become eligible.
- **Deduplication:** Use canonical URL and robust opportunity identity, not title alone.
- **Scheduler:** Make jobs idempotent, observable and safe to retry.
- **Privacy:** Resume and academic data require access controls, retention rules and deletion/export.
- **Application copilot:** Draft only; require explicit human action before external communication or submission.

## Conclusion
The supplied audit supports treating the project as an existing discovery/verification/matching foundation with an incomplete application-preparation lifecycle. It does not support claiming a fully autonomous, production-ready system. Strengthen profile data, matching, workflow integration and tests before optional features.
