# `src/schemes/` — Scheme Registry and Matcher

**Phase:** P1 · **Owner:** Brain

`registry.ts` loads `data/schemes-seed.json` and Supabase overrides.
`matcher.ts` cross-products the citizen's profile against every active scheme,
calls the eligibility engine, scores, and ranks by projected ₹ benefit.

See `docs/MODULES.md` §8, §9 and `docs/SRS.md` FR7, FR16.
