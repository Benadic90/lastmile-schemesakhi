# `src/eligibility/` — Eligibility Engine

**Phase:** P1 · **Owner:** Brain

Pure, deterministic JSON-Logic evaluator. Given a `Scheme` and an
`EligibilityProfile`, returns `{ eligible, missingFields, confidence }`.
No LLM, no network — fast, testable, auditable.

See `docs/MODULES.md` §7 and `docs/SRS.md` FR7.
