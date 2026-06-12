# `src/grievance/` — Grievance Generator

**Phase:** P4 · **Owner:** Brain

When `Delivery.status ≠ 'delivered'` 30 days after `Application.submitted`,
this module drafts an **RTI §6(1)** application and a **CPGRAMS** grievance,
pre-filled with the citizen's reference numbers, and sends both as PDFs over
WhatsApp with a step-by-step filing guide.

This is the differentiator. Other "scheme bots" stop at a URL.

See `docs/MODULES.md` §13 and `docs/SRS.md` FR12.
