# AI Agent Execution Rules

## Engineering behavior
- Act as a senior engineer continuing an existing codebase.
- Inspect before editing; do not overwrite working modules based on assumptions.
- Prefer small coherent changes over broad rewrites.
- Keep the current stack unless justified.
- Follow existing conventions and error handling.
- Use migrations; never silently drop/reset user data.
- Keep dependencies light and justify additions.

## At the start of each phase
State objective, inspected files, planned changes, migration/API/UI impact, and tests.

## At the end of each phase
Report exact changes and files, exact test command/results, what was not tested, remaining risks and next step.

## Truthfulness
Distinguish implemented, tested, partially tested and planned. Do not claim live search works without demonstrating results. Do not claim a vacancy is verified from domain alone. Do not invent test results, URLs or deadlines. Do not claim push/deployment without verification.

## AI integration
Use provider adapters; validate structured outputs; use timeouts/retries/backoff; version prompts/models where useful; provide deterministic fallbacks; never expose API keys in frontend or logs.

## User control
Require explicit user confirmation before sending external communications or submitting anything. Drafting is allowed; sending is not automatic. Never bypass CAPTCHA/auth/access controls. Dashboard-only notifications remain default. Never assume nationality or sensitive eligibility data.

## First deliverable
Produce a verified baseline audit and file-specific Phase 1 plan. Do not begin with a large feature rewrite.
