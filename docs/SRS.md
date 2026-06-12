# Software Requirements Specification — LastMile / SchemeSakhi

**Document version:** 1.0
**Date:** 2026-06-10
**Project:** LastMile (product name: SchemeSakhi)
**Target competition:** Samsung Solve for Tomorrow 2026 India · Theme: *AI Living for India*
**Style:** IEEE-830 Recommended Practice for SRS

---

## 1. Introduction

### 1.1 Purpose

This document specifies the functional and non-functional requirements for the
**SchemeSakhi MVP** — a WhatsApp + voice-call AI agent that helps any Indian
citizen discover, apply to, and actually receive welfare schemes they qualify
for, in 22 Indian languages — through the Samsung Solve for Tomorrow 2026
Grand Finale (October 2026).

It is the contract between the engineering team, advisors, judging panels, and
prospective government / NGO partners.

### 1.2 Scope

The system covers the **last mile of welfare delivery**: from a citizen sending
"hi" on WhatsApp to actually holding rupees that the State promised them.

In scope for MVP:

- Inbound WhatsApp text + voice-note conversations.
- Inbound +91 IVR voice-call conversations.
- Automatic language detection across 22 Eighth-Schedule languages.
- 8-question structured eligibility intake.
- Ranked scheme matching by ₹ annual benefit and eligibility confidence.
- Filled-PDF application generation for templatable schemes.
- Nearest-CSC (Common Service Centre) routing.
- D+7 / D+15 / D+30 delivery tracking pings.
- Auto-drafted RTI application + CPGRAMS grievance at D+30 if benefit missing.
- Operator dashboard for ASHAs, CSC VLEs, and district admins.
- DPDP-compliant consent and audit log.

Out of scope for MVP (deferred to v2):

- Automatic submission to portals that have no public API (UMANG, individual
  state portals, CPGRAMS).
- Children-specific schemes (DPDP Rules require verified guardian consent).
- Cash disbursement.
- Document collection (Aadhaar, ration card scans).

### 1.3 Definitions, acronyms, abbreviations

| Term | Meaning |
|---|---|
| ASHA | Accredited Social Health Activist; village-level health worker. |
| CPGRAMS | Centralised Public Grievance Redress and Monitoring System. |
| CSC | Common Service Centre; government-authorised VLE kiosk. |
| DBT | Direct Benefit Transfer. |
| DPDP | Digital Personal Data Protection Act 2023 + Rules 2025. |
| Eligibility Profile | The 8-field structured snapshot of a citizen used for scheme matching. |
| MyScheme | The Government of India's official scheme catalogue at myscheme.gov.in. |
| RTI | Right to Information Act 2005 application. |
| Scheme | A central- or state-government welfare entitlement. |
| ULCA | Universal Language Contribution API — Bhashini's standard API pipeline. |
| VLE | Village Level Entrepreneur — operates a CSC. |

### 1.4 References

- IEEE Std 830-1998, *Recommended Practice for Software Requirements Specifications.*
- Digital Personal Data Protection Act 2023 (Government of India).
- DPDP Rules 2025 (notified 13 Nov 2025).
- Right to Information Act 2005, §6(1).
- Samsung Solve for Tomorrow 2026 India Programme Brief.
- WhatsApp Business Platform Pricing — developers.facebook.com.
- Bhashini ULCA API documentation — bhashini.gitbook.io.
- AI4Bharat IndicTrans2 / IndicConformer model cards — huggingface.co/ai4bharat.
- Sarvam AI API documentation — docs.sarvam.ai.
- MyScheme data via API Setu — directory.apisetu.gov.in/api-collection/myscheme.

---

## 2. Overall Description

### 2.1 Product perspective

SchemeSakhi is a **new, standalone, multi-tenant SaaS** with no legacy system to
displace. It is cloud-native, designed for sovereign-data residency in
ap-south-1 (Mumbai), and integrates with external services in a strictly
read-only or message-passing manner (WhatsApp Cloud API, Bhashini, Sarvam,
MyScheme via API Setu). It does **not** maintain a long-running PII store beyond
what is required for the 7-day consent-revocation window plus an audit log of
state-changing actions.

### 2.2 Product functions

```
1. Receive citizen → 2. Detect language → 3. Get consent →
4. Elicit eligibility (8 Qs) → 5. Match schemes → 6. Help apply →
7. Locate nearest CSC → 8. Track delivery → 9. Escalate via RTI/CPGRAMS
```

### 2.3 User classes

| Class | Description | Tech literacy | Primary channel |
|---|---|---|---|
| **Citizen** | The 800M Indians outside the smartphone-app economy. | Low; voice preferred; may not read. | WhatsApp text/voice, IVR. |
| **CSC VLE / ASHA worker** | Frontline operator who assists citizens in person. | Medium; uses basic Android. | Dashboard (mobile-first). |
| **District admin** | Government / NGO district-level supervisor. | Medium-high; desktop. | Dashboard. |
| **System admin** | Engineering / partner ops. | High. | Dashboard + CLI. |

### 2.4 Operating environment

- **Server.** Vercel (BOM region) for webhooks + dashboard; Render free worker for cron; Supabase (Mumbai) for Postgres + Storage.
- **Client.** WhatsApp on Android / iOS / KaiOS / JioPhone-Lite; any voice-capable phone for IVR; modern browser for dashboard.
- **Network.** Citizens often on 2G / EDGE; payload budget ≤8 KB per turn.

### 2.5 Constraints

| # | Constraint |
|---|---|
| C1 | Cloud spend ≤ US$50 / month through Samsung Stage 3 Bootcamp. |
| C2 | Team size 1–3 student developers; primary language TypeScript. |
| C3 | All citizen PII must remain on India-resident infrastructure (Mumbai). |
| C4 | WhatsApp Cloud API service window: customer-initiated conversations are free; only utility/marketing templates outside 24 h incur cost. |
| C5 | DPDP Act 2023 + Rules 2025: explicit consent, purpose limitation, data minimisation, 7-day erasure SLA, India-resident data. |
| C6 | No CodeQL / GitHub-Advanced-Security-only dependencies (we want open-source-able). |
| C7 | LLM runtime must support all 22 Eighth-Schedule languages and prefer sovereign / open-weight models. |

### 2.6 Assumptions and dependencies

- A citizen can receive WhatsApp from an unknown +91 business number (true for 535M Indians as of 2026).
- Meta WhatsApp Business verification can be obtained within 2–10 business days using a student-team document set (Aadhaar + college-issued letter or LLP incorporation).
- Bhashini PoC API quotas cover ≤10k conversations/day during MVP.
- The MyScheme dataset is structurally stable through Sept 2026.
- Samsung judges weigh **novelty + measurable rupees-delivered impact** above raw feature count.

---

## 3. Functional Requirements

Numbered FR1…FR20. Priority uses MoSCoW (Must / Should / Could / Won't-now).
Each requirement is **independently testable** and traces to an acceptance test
fixture under `test/`.

| ID | Requirement | Pri | Test fixture |
|---|---|---|---|
| **FR1** | The system **shall** accept inbound WhatsApp text messages on a Meta-verified +91 business number. | Must | `test/whatsapp/inbound-text.test.ts` |
| **FR2** | The system **shall** accept inbound WhatsApp voice-note attachments and transcribe them via Bhashini ASR. | Should | `test/whatsapp/voice-note.test.ts` |
| **FR3** | The system **shall** accept inbound IVR phone calls via Plivo and stream caller audio to ASR in real time. | Should | `test/voice/ivr-inbound.test.ts` |
| **FR4** | The system **shall** auto-detect the language of any text or voice input across all 22 Eighth-Schedule languages with ≥90% top-1 accuracy on a 200-utterance evaluation set. | Must | `test/agent/lang-detect.test.ts` |
| **FR5** | The system **shall** present a DPDP-compliant consent notice in the citizen's chosen language and record explicit acceptance before storing any personal data. | Must | `test/lib/consent.test.ts` |
| **FR6** | The system **shall** elicit a complete 8-field Eligibility Profile (age band, gender, state, district, income band, caste category, occupation, marital status, kids count, land-acre band) within at most 10 conversational turns. | Must | `test/agent/intake.test.ts` |
| **FR7** | The system **shall** evaluate every active scheme in the registry against the citizen's profile using JSON-Logic and return a ranked list of qualifying schemes ordered by projected annual ₹ benefit. | Must | `test/schemes/matcher.test.ts` |
| **FR8** | For each matched scheme, the system **shall** surface the next concrete action: (a) "auto-fill PDF available", (b) "visit CSC at X", or (c) "you need document Y". | Must | `test/schemes/next-action.test.ts` |
| **FR9** | For each scheme with a templatable form (≥3 in MVP), the system **shall** generate a filled PDF whose fields are pre-populated from the Eligibility Profile and Storage-upload it for WhatsApp document delivery. | Should | `test/agent/application-helper.test.ts` |
| **FR10** | The system **shall** return the nearest 3 CSCs ranked by Haversine distance, given either a 6-digit PIN code or a WhatsApp location share. | Must | `test/locator/csc.test.ts` |
| **FR11** | The system **shall** schedule and send delivery-tracking pings to the citizen at D+7, D+15, and D+30 after application submission, using approved WhatsApp utility templates if outside the 24-h service window. | Should | `test/delivery/cron.test.ts` |
| **FR12** | If a citizen reports the benefit has not arrived by D+30, the system **shall** auto-draft an RTI §6(1) application and a CPGRAMS grievance pre-filled with their reference numbers, formatted as a PDF and a step-by-step filing guide. | Must | `test/grievance/rti.test.ts` |
| **FR13** | The system **shall** provide an operator dashboard with: citizen queue, free-text search, status filters, scheme-coverage analytics, and a per-citizen audit-log view. | Should | `test/dashboard/queue.spec.ts` |
| **FR14** | The system **shall** emit anonymous analytics: daily schemes-matched, rupees-projected, rupees-confirmed, language distribution, and conversation-funnel drop-off rates. | Should | `test/analytics/views.test.ts` |
| **FR15** | The system **shall** allow a citizen to revoke consent by sending "STOP" / "ROKO" / "रोको" in any language, and **shall** erase their personal data within 7 days. | Must | `test/lib/erasure.test.ts` |
| **FR16** | An admin **shall** be able to add, update, or deactivate a scheme via either the dashboard or a Git PR against `data/schemes-seed.json`, with the registry hot-reloading on save. | Could | `test/schemes/registry.test.ts` |
| **FR17** | The system **shall** fall back to deterministic template-based replies when the LLM is unreachable or exceeds a 5-second timeout. | Should | `test/agent/llm-fallback.test.ts` |
| **FR18** | The system **shall** respect WhatsApp's 24-h customer-service window and use only pre-approved utility templates for outbound messages outside the window. | Must | `test/whatsapp/templates.test.ts` |
| **FR19** | The system **shall** refuse to process data for users self-identifying as under 18 until verifiable guardian consent is recorded, per DPDP Rules on children. | Must | `test/lib/children.test.ts` |
| **FR20** | A citizen **shall** be able to escalate to a human operator by sending any of `agent`, `sahaayata`, `मदद`, `உதவி` (and equivalents in all 22 languages), which routes the conversation to the next available operator on the dashboard. | Should | `test/agent/escalate.test.ts` |

---

## 4. Non-Functional Requirements

| ID | Category | Requirement | Acceptance metric |
|---|---|---|---|
| **NFR1** | Performance | p95 text-reply latency ≤ 3 s; p95 voice-reply latency ≤ 5 s end-to-end. | Measured at the WhatsApp/Plivo edge over 1,000 conversations. |
| **NFR2** | Availability | 99.0% uptime during MVP; 99.5% post-MVP. | Computed from Logtail uptime checks excluding planned maintenance. |
| **NFR3** | Scalability | Architecture supports 10k → 1M citizens/month with no code rewrites; horizontal scale via stateless webhook workers + partitioned Supabase tables. | Demonstrated by simulated load test of 100 RPS sustained. |
| **NFR4** | Accessibility | WCAG 2.2 AA on dashboard; voice-first on citizen side; functional on 2G/EDGE; per-turn payload ≤ 8 KB. | Lighthouse a11y ≥ 90; webpack bundle ≤ 200 KB. |
| **NFR5** | Privacy | DPDP Act 2023 / Rules 2025 compliant: explicit consent, purpose limitation, data minimisation (never store Aadhaar number — only salted hash for dedup), 1-year audit-log retention, 7-day erasure SLA, India-resident data. | Privacy audit pass + automated DPDP checklist. |
| **NFR6** | Security | TLS 1.3 in transit; AES-256 at rest (Supabase default); Meta webhook signature verification on every request; secrets via Vercel env; SQL injection blocked by parameterised queries only. | OWASP Top 10 scan green; pen-test in P4. |
| **NFR7** | Reliability | Webhook layer queues every inbound message durably (Supabase `outbox` table) so downstream LLM/Bhashini outages do not lose citizen replies. | Synthetic LLM-outage drill replays 100% of messages. |
| **NFR8** | I18n | All 22 Eighth-Schedule languages supported at parity for ASR + NMT + reply; UI strings externalised; ICU plural rules respected. | Eligibility-set test passes in 5 launch languages, with stubs ready for the other 17. |
| **NFR9** | Maintainability | TypeScript `strict`; ESLint + Prettier zero-warning policy; ≥ 80% unit-test coverage on `eligibility/` and `schemes/`. | `pnpm test --coverage` enforced in CI. |
| **NFR10** | Observability | Structured JSON logs (Pino) → Logtail; request-IDs propagated; per-stage latency histograms; daily "rupees delivered" KPI dashboard. | All requests have a `req_id`; SLO dashboard live by end of P4. |
| **NFR11** | Cost ceiling | ≤ US$50 / month through Samsung Stage 3; entirely free-tier feasible at < 500 DAU. | Monthly cloud invoice review. |
| **NFR12** | Licensing | Apache-2.0 codebase; every dependency must be permissive-licence (MIT / Apache-2.0 / BSD / ISC). | `pnpm licenses ls` audit in CI. |

---

## 5. External Interface Requirements

### 5.1 User interfaces

- **Citizen — WhatsApp.** Free-text + voice-note + interactive list/button replies; emoji-light; never assumes literacy beyond name + numerals.
- **Citizen — IVR.** DTMF + open-mic with barge-in; bilingual fallback ("press 1 for English"); per-language prompts pre-recorded plus dynamic TTS for variable fields.
- **Operator — Dashboard.** Next.js 15 App Router; mobile-first; RTL-aware (for Urdu, Kashmiri); WCAG 2.2 AA.

### 5.2 Software interfaces

| Service | Used for | Protocol | Failure mode |
|---|---|---|---|
| Meta WhatsApp Cloud API | Inbound text/voice + outbound messages and templates | HTTPS REST + signed webhooks | Retry-with-backoff; queue to outbox |
| Bhashini ULCA Pipeline | ASR + NMT + TTS for 22 languages | HTTPS REST | Fall back to Sarvam Saarika / Bulbul |
| Sarvam AI APIs | LLM (Sarvam-105B), STT, TTS, fallback for ASR/TTS | HTTPS REST | Fall back to Claude Haiku via OpenRouter |
| OpenRouter (Claude Haiku) | LLM fallback when Sarvam quota burns | HTTPS REST | Template-only reply |
| Hugging Face Inference / self-host IndicTrans2-dist-200M | Batch translation for scheme-title localisation | HTTPS REST | Manual translation pack |
| MyScheme via API Setu | Scheme metadata refresh | HTTPS REST | Stale snapshot |
| Plivo | IVR DID + voice streaming | HTTPS REST + WSS | Drop call gracefully with templated SMS |
| Supabase | Postgres + Storage + Auth | HTTPS REST + PgBouncer | Read-replica; manual write-queue |
| Nominatim (OSM) | PIN-code → lat/lng for CSC locator | HTTPS REST | Cached lookup table |

### 5.3 Hardware interfaces

None. Cloud-only system.

### 5.4 Communication interfaces

- HTTPS / TLS 1.3 only.
- WhatsApp webhook signature verification (HMAC-SHA256 with `META_APP_SECRET`).
- Bhashini bearer-token auth.
- Dashboard authenticated via Supabase Auth magic-link (email OTP).

---

## 6. Data Model

Tables, primary fields, and relations. Full DDL lives in `src/db/migrations/`.

```text
User
  id              uuid PK
  wa_phone_hash   text  UNIQUE   -- salted SHA-256 of +91 number (we never store raw)
  language        text  CHECK (lang IN [22 codes])
  state           text
  district        text
  consent_id      uuid FK Consent
  created_at      timestamptz
  deleted_at      timestamptz NULL   -- soft-delete on consent revocation

Conversation
  id              uuid PK
  user_id         uuid FK User
  channel         text  CHECK ('whatsapp' | 'ivr')
  started_at      timestamptz
  ended_at        timestamptz NULL
  last_msg_at     timestamptz

Message
  id              uuid PK
  conversation_id uuid FK Conversation
  direction       text  CHECK ('in' | 'out')
  modality        text  CHECK ('text' | 'voice' | 'button' | 'list')
  lang            text
  raw_text        text NULL
  raw_audio_url   text NULL
  translated_en   text NULL
  created_at      timestamptz

EligibilityProfile
  id              uuid PK
  user_id         uuid FK User UNIQUE
  age_band        text  CHECK ('<18' | '18-29' | '30-44' | '45-59' | '60+')
  gender          text  CHECK ('f' | 'm' | 'other' | 'na')
  income_band     text  CHECK ('bpl' | '<3L' | '3-8L' | '>8L' | 'na')
  caste_cat       text  CHECK ('gen' | 'obc' | 'sc' | 'st' | 'na')
  occupation      text
  marital         text
  kids_count      int
  land_acre_band  text
  updated_at      timestamptz

Scheme
  id                 uuid PK
  slug               text UNIQUE
  scope              text  CHECK ('central' | 'state')
  state_code         text NULL
  title_en           text
  title_local        jsonb        -- { "hi": "...", "ta": "...", ... }
  ministry           text
  benefit_amount_inr int          -- annual projected benefit
  benefit_kind       text         -- 'annual_dbt' | 'one_time' | 'in_kind' | 'insurance'
  criteria_json      jsonb        -- JSON-Logic rule
  docs_required      text[]
  application_url    text
  form_template_url  text NULL
  source_url         text
  last_verified_at   date

Match
  id              uuid PK
  user_id         uuid FK User
  scheme_id       uuid FK Scheme
  score           numeric          -- 0..1 eligibility confidence
  projected_inr   int
  reasons         text[]
  ranked_at       timestamptz

Application
  id              uuid PK
  user_id         uuid FK User
  scheme_id       uuid FK Scheme
  status          text  CHECK ('drafted' | 'submitted' | 'in_progress' | 'delivered' | 'rejected')
  filled_pdf_url  text NULL
  csc_id          uuid FK CSC NULL
  created_at      timestamptz

Delivery
  id              uuid PK
  application_id  uuid FK Application
  status          text
  evidence_url    text NULL
  confirmed_at    timestamptz NULL

Grievance
  id              uuid PK
  application_id  uuid FK Application
  type            text  CHECK ('rti' | 'cpgrams')
  draft_text      text
  filed_at        timestamptz NULL
  reference_no    text NULL

CSC
  id              uuid PK
  csc_code        text UNIQUE
  name            text
  lat             double precision
  lng             double precision
  district        text
  state           text
  pincode         text
  vle_phone       text NULL

Operator
  id              uuid PK
  name            text
  role            text  CHECK ('asha' | 'vle' | 'admin')
  state           text
  district        text NULL
  email           text UNIQUE
  auth_uid        uuid           -- Supabase Auth user id

Consent
  id              uuid PK
  user_id         uuid FK User
  purpose         text
  lang            text
  text_shown      text
  accepted_at     timestamptz
  revoked_at      timestamptz NULL

AuditEvent
  id              bigserial PK
  actor           text          -- 'user' | 'operator' | 'system'
  actor_id        uuid NULL
  action          text          -- 'scheme.matched', 'application.drafted', ...
  entity          text
  entity_id       uuid NULL
  before_json     jsonb NULL
  after_json      jsonb NULL
  created_at      timestamptz
```

**Indexes.**
- `Match (user_id, ranked_at DESC)`
- `Scheme (state_code, scope)`
- `CSC USING GIST (ll_to_earth(lat, lng))` for nearest-neighbour
- `Message (conversation_id, created_at)`
- `AuditEvent (entity, entity_id, created_at)`

**RLS (Supabase row-level security).**
- `Operator` can `SELECT` only rows whose `user.state = operator.state` and (if `role = 'vle'`) `user.district = operator.district`.
- Citizens never see the dashboard; they interact only via WhatsApp/IVR.

---

## 7. Acceptance Strategy

Each FR has a fixture path under `test/`. CI must:

1. Pass `pnpm lint` (ESLint zero warnings).
2. Pass `pnpm exec tsc --noEmit` (TypeScript strict).
3. Pass `pnpm test` (Vitest) with ≥ 80% coverage on `src/eligibility/` and `src/schemes/`.
4. Pass `pnpm build` (no broken bundles).

Phase exits in [PHASES.md](PHASES.md) hold for ≥ 24 h before the next phase begins.

---

## 8. Glossary of priorities

- **Must** — Without this, the prototype is not viable.
- **Should** — Strongly desired for Stage-3 Bootcamp judging.
- **Could** — Nice to have if budget allows.
- **Won't-now** — Explicitly deferred to v2.

---

*This SRS is a living document. Bump the version + date at the top whenever a
substantive requirement changes; record the change in a "Revision History"
appendix at the bottom of this file.*

## Revision History

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0 | 2026-06-10 | Initial spec (P0). | LastMile team |
