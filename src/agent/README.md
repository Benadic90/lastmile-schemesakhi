# `src/agent/` — Intelligence layer

**Phase:** P1–P3 · **Owner:** Brain

The "didi". Orchestrates the 8-question intake, detects language, calls the LLM
through a tool-calling interface, runs the scheme matcher, and generates filled
PDFs.

Sub-modules:
- `orchestrator.ts` — 8-question state machine
- `llm.ts` — Sarvam tool-calling
- `lang-detect.ts` — language detection
- `translator.ts` — Bhashini NMT wrapper
- `application-helper.ts` — PDF fill + checklist

See `docs/MODULES.md` §3, §4, §5, §6, §10 and `docs/SRS.md` FR4–FR9, FR17.
