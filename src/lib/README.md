# `src/lib/` — Cross-cutting Library Code

**Phase:** P0–P5 · **Owner:** Pipes

Importable from anywhere. Contains:

- `logger.ts` — Pino logger with `req_id` propagation
- `audit.ts` — append-only event emitter
- `consent.ts` — DPDP consent record + 7-day erasure
- `bhashini.ts` — typed wrapper around the Bhashini ULCA pipeline
- `sarvam.ts` — typed wrapper around Sarvam APIs
- `meta.ts` — Meta WhatsApp Cloud API client + signature verifier
- `plivo.ts` — Plivo client
- `errors.ts` — typed error class hierarchy
- `i18n.ts` — UI string lookup with ICU plurals
