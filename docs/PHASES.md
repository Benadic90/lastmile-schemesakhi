# Phased Build Plan — LastMile / SchemeSakhi

**Date:** 2026-06-10 · **Target prototype:** 2026-09-12 (~13 weeks)
**Style:** This document is **the progress tracker.** Tick boxes as you finish.

> **Three key dates anchor the plan:**
> - **Wed 1 Jul 2026 — Samsung Stage-1 deadline** (deck + 90-s video + abstract; *working prototype not required* but our English MVP gives us the edge).
> - **Jul 2026 — Stage-2 training**.
> - **Sep 2026 — Stage-3 Bootcamp** (full prototype must be working).
> - **Oct 2026 — Grand Finale**.

---

## How to use this doc

- Each phase has **entry criteria**, **deliverables**, **exit criteria**, **success metrics**, **risks**, and a **day-by-day checklist**.
- Move to the next phase **only when all exit criteria hold for ≥24 h**.
- Every checkbox below is a single task. Tick it; commit; push.
- If you slip a day, slip the day-by-day inside the phase — do NOT move the phase boundary unless you replan with the team.

---

## Phase summary

| Phase | Span | Days | Goal | Stage gate |
|---|---|---|---|---|
| **P0** Setup | 10 Jun → 14 Jun | 5 | Skeleton + keys + CI | — |
| **P1** Core text flow (EN) | 15 Jun → 28 Jun | 14 | English WhatsApp 8-Q flow + 5 schemes ranked | **Stage-1 submission 1 Jul** |
| **P2** Multilingual + voice | 1 Jul → 26 Jul | 26 | 5 languages on WhatsApp + Hindi IVR | Stage-2 training |
| **P3** Application + CSC + delivery | 27 Jul → 16 Aug | 21 | 3 schemes auto-fill PDF + nearest CSC + D+N pings | — |
| **P4** Grievance + dashboard + polish | 17 Aug → 5 Sep | 20 | RTI/CPGRAMS draft + operator dashboard + analytics | — |
| **P5** Demo + Stage-3 submission | 6 Sep → 12 Sep | 7 | Live demo run-book + backup video | Stage-3 Bootcamp |

---

## Phase P0 — Setup (10 Jun → 14 Jun, 5 days)

### Goal
Skeleton repo, Meta number application started, Bhashini key, Supabase project, CI green.

### Entry criteria
- Empty folder at `C:/Users/benad/Desktop/LastMile/`.

### Deliverables (these files must exist)
- [x] `README.md`, `LICENSE`, `.gitignore`, `package.json`, `tsconfig.json`, `.env.example`, `vercel.json`, `.github/workflows/ci.yml`
- [x] Folder skeleton: `src/{whatsapp,voice,agent,eligibility,schemes,locator,grievance,delivery,db,api,lib,analytics}/`, `apps/dashboard/`, `data/{forms,grievance-templates}/`, `policy/`, `docs/`, `test/`, `scripts/`
- [x] `docs/SRS.md`, `docs/TECH_STACK.md`, `docs/MODULES.md`, `docs/PHASES.md`
- [x] `policy/consent.md`
- [x] `data/schemes-seed.json` (5 seed schemes)
- [ ] `src/api/health.ts` — returns `{ ok: true }`
- [ ] One folder README per `src/*` module
- [ ] `pnpm install` successful; `pnpm test` green (one trivial test)

### Day-by-day

#### Day 1 — Wed 10 Jun
- [x] Create the project folder
- [x] Write the Apache-2.0 `LICENSE`
- [x] Write `README.md`, `.gitignore`
- [x] Write `package.json`, `tsconfig.json`, `vercel.json`, `.env.example`
- [x] Write `.github/workflows/ci.yml`
- [x] Write `docs/SRS.md`
- [x] Write `docs/TECH_STACK.md`
- [x] Write `docs/MODULES.md`
- [x] Write `docs/PHASES.md` (this file)
- [ ] **Start Meta WABA verification** — this takes 2-10 business days; do it FIRST.
- [ ] Initialise Git repo: `git init && git add -A && git commit -m "P0: scaffold"`
- [ ] Create private GitHub repo and push.

#### Day 2 — Thu 11 Jun
- [ ] Supabase signup; create project in **ap-south-1 (Mumbai)**
- [ ] Run first migration (`src/db/migrations/0001_init.sql`): tables for User, Conversation, Message, EligibilityProfile, Consent, AuditEvent
- [ ] Wire env vars into Vercel project
- [ ] Bhashini ULCA signup; store `BHASHINI_*` keys in Vercel
- [ ] Sarvam AI signup; store `SARVAM_API_KEY`
- [ ] Plivo signup (defer +91 DID purchase to P2)

#### Day 3 — Fri 12 Jun
- [ ] Write `src/api/health.ts` (`GET /api/health` → `{ ok: true }`)
- [ ] Wire `pnpm dev` to a Hono + Node server
- [ ] First Vitest test for `health.ts`
- [ ] CI green on push (lint + type + test + build)
- [ ] Folder READMEs (`src/whatsapp/README.md`, etc.) — 1-paragraph each

#### Day 4 — Sat 13 Jun
- [ ] Write `policy/consent.md` (English + Hindi seed)
- [ ] Write `policy/privacy.md`, `policy/retention.md` (stubs)
- [ ] Write the 5 schemes in `data/schemes-seed.json`
- [ ] Buffer / catch-up day

#### Day 5 — Sun 14 Jun
- [ ] `scripts/admin.ts` stub: `add-scheme`, `dump-user`, `simulate`
- [ ] `scripts/seed-schemes.ts` reads `data/schemes-seed.json` into Supabase
- [ ] Smoke-test: `pnpm dev` → `curl localhost:3000/api/health` returns 200
- [ ] Vercel preview deploy of `health.ts`
- [ ] **P0 exit review**: every checkbox above ticked.

### Exit criteria
- `pnpm test` green.
- `curl <vercel-url>/api/health` returns 200 from Mumbai region.
- Meta verification application submitted.
- Supabase project provisioned with 0001 migration applied.

### Success metrics
- CI green on push.
- Repo on GitHub, private, Apache-2.0 LICENSE present.

### Risks
- **R1.** Meta verification takes 2-10 days. *Mitigation:* start on Day 1; use sandbox number for P1 dev.
- **R2.** Supabase free-tier region selection — must be ap-south-1. *Mitigation:* verify region BEFORE migrating.

---

## Phase P1 — Core text flow (English) (15 Jun → 28 Jun, 14 days)

### Goal
A real WhatsApp number echoes a 5-scheme matched list in English, end-to-end, in < 3 s p95.

### Entry criteria
- P0 exit met.

### Deliverables
- [ ] `src/whatsapp/gateway.ts` — verify, parse, dispatch
- [ ] `src/whatsapp/templates.ts` — outbound templates (text, list, buttons, document)
- [ ] `src/whatsapp/types.ts` — Zod schemas for Meta payloads
- [ ] `src/agent/orchestrator.ts` — 8-question state machine
- [ ] `src/agent/llm.ts` — Sarvam tool-calling
- [ ] `src/agent/types.ts` — `AgentReply`, `IntakeState`
- [ ] `src/eligibility/engine.ts` — JSON-Logic evaluator
- [ ] `src/eligibility/jsonlogic.ts` — wrapper + custom ops
- [ ] `src/schemes/registry.ts` — load + hot-reload
- [ ] `src/schemes/matcher.ts` — score + rank
- [ ] `src/lib/audit.ts`, `src/lib/consent.ts`, `src/lib/logger.ts`
- [ ] DB tables: User, Conversation, Message, EligibilityProfile, Match, Consent, AuditEvent
- [ ] `test/fixtures/personas/` — 3 personas (landless farmer / widow / urban migrant)
- [ ] `test/fixtures/eligibility/` — 30-case eligibility test set

### Day-by-day

#### Days 6-7 — Sun 15 Jun, Mon 16 Jun
- [ ] WhatsApp gateway + signature verify
- [ ] Outbox table + insert on every inbound message
- [ ] First echo bot: inbound text → outbound text within 2 s

#### Days 8-9 — Tue 17, Wed 18 Jun
- [ ] Intake state machine (8 questions, English)
- [ ] State persistence in `Conversation` table

#### Days 10-11 — Thu 19, Fri 20 Jun
- [ ] JSON-Logic eligibility evaluator
- [ ] Unit tests on 30 eligibility cases (≥ 80% coverage)

#### Days 12-13 — Sat 21, Sun 22 Jun
- [ ] Sarvam tool-calling agent
- [ ] Safety guardrails (no PII echo; no jailbreak)
- [ ] LLM fallback to template when API down

#### Days 14-15 — Mon 23, Tue 24 Jun
- [ ] Scheme matcher: filter → score → rank by ₹
- [ ] Output the top-K list as a WhatsApp List Message

#### Days 16-17 — Wed 25, Thu 26 Jun
- [ ] Consent flow + DPDP text shown before any PII capture
- [ ] STOP/ROKO erasure command

#### Days 18-19 — Fri 27, Sat 28 Jun
- [ ] End-to-end tests on 3 personas
- [ ] **Record the 90-second demo video for Samsung Stage 1**
- [ ] Buffer + bug fix

### Exit criteria
- A real tester phone WhatsApps the bot in English and receives 5 ranked schemes within 2 minutes of conversation.
- p95 reply latency < 3 s.
- 30-case eligibility test set passes ≥ 95%.

### Success metrics
- Median answer correctness ≥ 95% on the 30-case eligibility test set.
- Stage-1 submission video recorded and uploaded.

### **🚩 HARD MILESTONE — Wed 1 Jul 2026: Samsung Stage-1 submission**

### Risks
- **R3.** Meta verification not through → use sandbox number for the Samsung Stage-1 video (it works fine for a recorded demo).
- **R4.** Sarvam latency spikes → keep template-only fallback wired from day one.

---

## Phase P2 — Multilingual + voice (1 Jul → 26 Jul, 26 days)

### Goal
Hindi, Bengali, Tamil, Telugu, Marathi work on WhatsApp text + voice notes. Hindi works on IVR.

### Entry criteria
- P1 exit met + Plivo +91 DID procured.

### Deliverables
- [ ] `src/agent/lang-detect.ts`
- [ ] `src/agent/translator.ts` (Bhashini primary, IndicTrans2 fallback)
- [ ] `src/whatsapp/voice-note.ts` — download .ogg → wav → Bhashini ASR
- [ ] `src/voice/plivo.ts`, `src/voice/answer-url.ts`, `src/voice/stream.ts`
- [ ] Consent text translated to 5 languages
- [ ] UI strings JSON externalised (`src/lib/i18n.ts`)
- [ ] Latency instrumentation (`x-stage-timing` header)

### Day-by-day

#### Days 20-22 — Mon 1, Tue 2, Wed 3 Jul
- [ ] Bhashini ASR + NMT + TTS wired end-to-end on text path
- [ ] Lang detection cached per user

#### Days 23-25 — Thu 4, Fri 5, Sat 6 Jul
- [ ] WhatsApp voice-note path
- [ ] Hindi + Tamil test on real phones

#### Days 26-29 — Sun 7 → Wed 10 Jul
- [ ] Roll out templates in 5 languages (hi, bn, ta, te, mr)
- [ ] UI strings JSON; ICU plural rules

#### Days 30-33 — Thu 11 → Sun 14 Jul
- [ ] Plivo +91 DID purchase + IVR scaffolding
- [ ] DTMF + barge-in
- [ ] First IVR Hindi turn

#### Days 34-37 — Mon 15 → Thu 18 Jul
- [ ] Streaming partial transcripts; reduce TTFB
- [ ] Bargein cancel on TTS interrupt

#### Days 38-40 — Fri 19 → Sun 21 Jul
- [ ] End-to-end Hindi + Tamil voice IVR demo
- [ ] Update Stage-1 demo with Hindi voice

#### Days 41-45 — Mon 22 → Fri 26 Jul *(stretch)*
- [ ] Add 5 more languages (Bn, Te, Mr, Gu, Kn) on WhatsApp text
- [ ] 50-case Hindi eligibility test set

### Exit criteria
- 30-case eligibility set passes in Hindi WhatsApp voice-note flow with p95 < 5 s.
- IVR call in Hindi completes the 8-Q flow.
- Reply language matches user language 100% in the test set.

### Success metrics
- ASR WER < 25% on Hindi and Tamil.
- Reply lang matches user lang 100%.

### Risks
- **R5.** Bhashini latency spikes → pre-warm pipeline IDs at boot; cache per session.
- **R6.** Plivo DID provisioning slow → start procurement on Day 30 not Day 33.

---

## Phase P3 — Application + CSC + delivery (27 Jul → 16 Aug, 21 days)

### Goal
For 3 schemes (PM-KISAN, Ladli Behna, NSAP), generate a filled PDF, route to nearest CSC, ping at D+7/15/30.

### Entry criteria
- P2 exit met.

### Deliverables
- [ ] `src/agent/application-helper.ts`
- [ ] 3 PDF templates under `data/forms/`
- [ ] `src/locator/csc.ts`, `src/locator/pin.ts`
- [ ] Seed `data/csc-seed.json` with ~500 CSCs from 5 districts
- [ ] `src/delivery/cron.ts`, `src/delivery/pings.ts`
- [ ] `pg_cron` job runs every minute on Render
- [ ] DB tables: Application, Delivery, CSC

### Day-by-day

#### Days 46-48 — Sun 27 → Tue 29 Jul
- [ ] pdf-lib templates for PM-KISAN, Ladli Behna, NSAP

#### Days 49-51 — Wed 30 Jul → Fri 1 Aug
- [ ] Storage upload of filled PDF
- [ ] WhatsApp document send

#### Days 52-54 — Sat 2 → Mon 4 Aug
- [ ] PIN → lat/lng via Nominatim
- [ ] PostGIS extension on Supabase
- [ ] Seed CSC data (5 districts: Pune, Lucknow, Bhopal, Coimbatore, Patna)

#### Days 55-58 — Tue 5 → Fri 8 Aug
- [ ] D+N delivery cron
- [ ] Approved utility templates outside the 24-h window
- [ ] Fake-clock integration test

#### Days 59-63 — Sat 9 → Wed 13 Aug
- [ ] End-to-end manual test on 10 personas
- [ ] Bug-bash

#### Days 64-66 — Thu 14 → Sat 16 Aug
- [ ] Buffer

### Exit criteria
- Hindi voice-note → PM-KISAN filled PDF in WhatsApp → CSC list → D+7 ping fires on synthetic clock.

### Success metrics
- 100% template-fill accuracy on 20 synthetic profiles.
- Filled PDF ≤ 200 KB.

### Risks
- **R7.** Full CSC dataset (~5 lakh rows) too big for free tier → ship 5 districts; explicitly call out scale path in pitch.

---

## Phase P4 — Grievance + dashboard + polish (17 Aug → 5 Sep, 20 days)

### Goal
RTI + CPGRAMS auto-drafting at D+30; operator dashboard live; analytics view.

### Entry criteria
- P3 exit met.

### Deliverables
- [ ] `src/grievance/rti.ts`, `src/grievance/cpgrams.ts`
- [ ] `data/grievance-templates/{rti,cpgrams}-template.md`
- [ ] `apps/dashboard/` — citizen queue, scheme registry editor, RBAC, analytics
- [ ] `src/analytics/views.sql` — `daily_kpis`, `language_funnel`, `rupees_projected_vs_confirmed`
- [ ] WCAG 2.2 AA pass on dashboard; Lighthouse mobile ≥ 90

### Day-by-day

#### Days 67-70 — Sun 17 → Wed 20 Aug
- [ ] RTI §6(1) draft generator
- [ ] CPGRAMS draft generator + deep-link
- [ ] Trigger on application D+30 with status ≠ delivered

#### Days 71-75 — Thu 21 → Mon 25 Aug
- [ ] Dashboard skeleton (Next.js 15)
- [ ] Supabase Auth magic-link
- [ ] Citizen queue table
- [ ] RBAC: VLE sees own district; admin sees all

#### Days 76-79 — Tue 26 → Fri 29 Aug
- [ ] Analytics SQL views
- [ ] Chart cards on dashboard (rupees projected/confirmed, scheme funnel)

#### Days 80-83 — Sat 30 → Tue 2 Sep
- [ ] Accessibility audit (WCAG 2.2 AA)
- [ ] i18n on dashboard

#### Days 84-86 — Wed 3 → Fri 5 Sep
- [ ] End-to-end polish
- [ ] Pen-test on dashboard (OWASP Top 10 self-scan)

### Exit criteria
- Synthetic D+30 trigger produces a ready-to-file RTI PDF.
- Dashboard shows 3 sample operators with live citizen lists.
- Lighthouse a11y ≥ 90.

### Success metrics
- Time-to-draft ≤ 2 s.
- Dashboard p95 TTI ≤ 2.5 s on a 3G profile.

### Risks
- **R8.** RTI/CPGRAMS have no submission API → we ship a PDF + deep-link, not autosubmit. *Clarify in pitch.*

---

## Phase P5 — Demo + Stage-3 submission (6 Sep → 12 Sep, 7 days)

### Goal
A 7-minute live demo run-book, uptime pinger keeping Render warm, pre-recorded backup video.

### Entry criteria
- P4 exit met.

### Deliverables
- [ ] `docs/DEMO_SCRIPT.md` — the 7-minute live run-book
- [ ] Screen-recording of the full happy path (Hindi WhatsApp + voice + dashboard)
- [ ] Loom walkthrough for judges
- [ ] Refreshed Samsung deck (v2)
- [ ] Public GitHub mirror (Apache-2.0)
- [ ] Uptime pinger (UptimeRobot free) keeping Render worker warm

### Day-by-day

#### Day 87 — Sun 6 Sep
- [ ] Final deck refresh
- [ ] Demo run-book draft

#### Days 88-89 — Mon 7, Tue 8 Sep
- [ ] Dry-run demo three times; record timing
- [ ] Record backup demo video

#### Days 90-91 — Wed 9, Thu 10 Sep
- [ ] Final QA + bug-bash
- [ ] Public GitHub mirror

#### Days 92-93 — Fri 11, Sat 12 Sep
- [ ] **Stage-3 Bootcamp submission**
- [ ] Live URL on Vercel, +91 IVR number live, citizen WhatsApp number live, dashboard URL live, deck v2 frozen

### Exit criteria
- Live demo URL handled by Vercel.
- +91 IVR number answers.
- Dashboard URL responds.
- Deck v2 PDF frozen.

---

## Cross-cutting concerns (checked every phase)

- [ ] Every commit passes CI.
- [ ] Coverage stays ≥ 80% on `eligibility/` and `schemes/`.
- [ ] No PII in logs.
- [ ] All secrets in Vercel env (never committed).
- [ ] Audit-log entry for every state-changing action.

---

## Progress glossary

- `[x]` complete
- `[ ]` pending
- `[~]` in progress (rare; usually move to `[x]` same day)
- `🚩` hard milestone — slipping kills a Samsung gate
