# `src/delivery/` — Delivery Tracker

**Phase:** P3 · **Owner:** Pipes

A cron worker (`pg_cron` + a Render worker) that fires WhatsApp template pings
at D+7, D+15, and D+30 after an application is submitted, asks the citizen
whether the benefit arrived, and updates the `Delivery` table.

See `docs/MODULES.md` §12 and `docs/SRS.md` FR11.
