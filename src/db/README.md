# `src/db/` — Database

**Phase:** P0–P5 · **Owner:** Pipes

Supabase Postgres client (`client.ts`), shared TypeScript types (`types.ts`),
and numbered migrations (`migrations/*.sql`).

Migrations are forward-only. Never edit an applied migration — add a new one.

See `docs/SRS.md` §6 (Data Model).
