# `src/api/` — HTTP API

**Phase:** P0–P5 · **Owner:** Pipes

Hono-based HTTP routes that ship as Vercel Functions:

- `health.ts` — liveness check (P0)
- `whatsapp-webhook.ts` — Meta webhook (P1)
- `ivr-webhook.ts` — Plivo answer URL (P2)
- `admin/*.ts` — operator endpoints (P4)
- `dev-server.ts` — local-only Node server for `pnpm dev`
