# Tech Stack — LastMile / SchemeSakhi

**Date:** 2026-06-10
**Audience:** founding team, advisors, Samsung judging panel.

Every pick on this page is justified by a real 2026 constraint (cost, latency,
sovereignty, team velocity) and trades off against a named alternative. The
references at the bottom carry the receipts.

---

## Design principles

1. **Sovereign by default.** Indian-government-aligned components (Bhashini,
   IndicTrans2, MyScheme) wherever they match commercial quality. The judging
   panel will recognise them; Indian citizens will trust them; data stays in
   India by construction.
2. **Free tier → paid tier with one env flag.** No part of the stack requires a
   paid plan to demo. Every paid upgrade is one billing-portal click away.
3. **Stateless edges, stateful core.** Webhook handlers (WhatsApp, Plivo) carry
   zero state; durability lives in Postgres `outbox`. Lets us scale horizontally
   with zero coordination.
4. **Deterministic where it matters.** Eligibility rules are JSON-Logic, not
   prompt-engineering. We never hallucinate whether a citizen qualifies.

---

## Per-layer picks

### Language and runtime

| Pick | **TypeScript 5.6 on Node 22 LTS** |
|---|---|
| Why | Team's strongest language; Vercel and Render both first-class; strict TS lets us refactor with confidence. |
| Rejected | **Python + FastAPI** — slower team velocity for chat plumbing; weaker JSON-tooling story. |

### Web framework

| Pick | **Hono 4 on Node 22 (API) + Next.js 15 App Router (dashboard)** |
|---|---|
| Why | Hono routes deploy unchanged to Vercel Functions, Render workers, and on-prem containers. Next.js gives us a Vercel-native React 19 dashboard with server actions for free. |
| Rejected | **Express** — slow cold-starts on serverless; weaker TS ergonomics. **NestJS** — heavy for a 2-person team. |

### WhatsApp API

| Pick | **Meta WhatsApp Cloud API (direct, no BSP)** |
|---|---|
| Why | In 2026, customer-initiated conversations are free inside the 24-h service window — exactly our model. No BSP markup. Direct Meta dashboard for template approval. |
| Rejected | **Twilio WhatsApp** — 2-3× costlier per session; extra hop in latency. **Gupshup / Karix BSP** — markup + extra contract. |
| Gotchas | Outside the 24-h window we must use approved utility templates (~₹0.115 each). Pre-approve "delivery ping" template in P1. |

### Voice / IVR

| Pick | **Plivo (+91 DID + voice streaming)** |
|---|---|
| Why | Cheapest +91 DID in 2026, sub-500 ms latency, REST + WebSocket streaming compatible with Bhashini ASR. |
| Rejected | **Exotel** — slower DID provisioning (3-5 days). **Twilio** — no native +91 inbound. **Ozonetel / Knowlarity** — enterprise pricing. |

### ASR + TTS (primary)

| Pick | **Bhashini ULCA Pipeline (ASR + NMT + TTS)** |
|---|---|
| Why | Free for PoC quotas (10k convo/day cap is fine for MVP); all 22 Eighth-Schedule languages; government-of-India endorsement — Samsung judges will recognise it. |
| Rejected | **OpenAI Whisper** — poor Bengali / Tamil accuracy; not sovereign. **Google Speech** — paid + not sovereign. |
| Gotcha | Cold-start latency is high; pre-warm pipeline IDs at boot and cache per session. |

### ASR + TTS (fallback)

| Pick | **Sarvam Saarika v2 STT + Sarvam Bulbul v2 TTS** |
|---|---|
| Why | ₹100 free credits + Startup Programme; better streaming latency than Bhashini at low traffic; same 22 languages. |
| Rejected | **Azure Speech** — paid + not sovereign. **ElevenLabs** — no Indic support at quality. |

### LLM (agent brain, production)

| Pick | **Sarvam-105B Hosted (Sarvam AI APIs)** |
|---|---|
| Why | Open-weight (Apache-2.0); MoE so cheap at inference; multilingual reasoning across all 22 languages out of the box; sovereign. |
| Rejected | **GPT-4o** — not sovereign, USD pricing. **Llama-3.1 hosted on Groq** — weak on Indic languages. **Gemini Flash** — not sovereign, daily-quota-bound. |

### LLM (dev / local)

| Pick | **Sarvam-30B via Ollama (laptop dev)** |
|---|---|
| Why | Same family as production model — no prompt drift; runs on a 16GB-RAM laptop with Q4_K_M quant. |
| Rejected | **Qwen2.5-Coder** — strong on code but weaker on Indic reasoning. |

### LLM (fallback)

| Pick | **Anthropic Claude Haiku via OpenRouter** |
|---|---|
| Why | Cheap, multilingual, used only when Sarvam credits burn; behind a feature flag. |
| Rejected | **Gemini Flash** — daily quota too tight for production fallback. |

### Translation (batch / offline)

| Pick | **AI4Bharat IndicTrans2-dist-200M (self-hosted via HF Inference Endpoints free tier)** |
|---|---|
| Why | Apache-2.0; covers all 22 languages; runs on CPU; perfect for batch tasks like localising scheme titles overnight. |
| Rejected | **DeepL** — no Indic support. |

### Database

| Pick | **Supabase Postgres (Free tier, ap-south-1 Mumbai)** |
|---|---|
| Why | 500 MB DB + 50k MAU + Storage + Auth on the free tier; built-in row-level security; PostGIS available; Mumbai region = low citizen-write latency. |
| Rejected | **Neon** — no Mumbai region on free. **PlanetScale** — no Postgres on free. **Firebase** — vendor lock + USD billing. |

### Queue / outbox

| Pick | **Postgres `outbox` table + `pg_cron`** |
|---|---|
| Why | Zero new dependency. Visible to judges in the same DB. Idempotent retries for free. |
| Rejected | **Upstash Redis** — extra moving part. **BullMQ** — needs Redis. **SQS** — paid + USD. |

### Hosting

| Pick | **Vercel Hobby (webhooks + dashboard) + 1 Render Free worker for cron pings** |
|---|---|
| Why | True free tiers in 2026. Vercel for the hot chat path (sub-second cold-starts in BOM region). Render free worker for the D+7/15/30 delivery pings (acceptable cold-start). |
| Rejected | **Railway** — no permanent free tier. **Fly.io** — free tier ended Q4 2025. **Cloudflare Containers** — Node+Postgres path still rough. |
| Plan-B | If Vercel limits bite (1M edge req/mo), shift the API to Render free + Cloudflare DNS. |

### CI / CD

| Pick | **GitHub Actions free** |
|---|---|
| Why | 2000 minutes/mo on private repos easily covers our test suite. |
| Rejected | **CircleCI** — more setup. **Vercel CI** — only deploys, no tests. |

### Auth (dashboard)

| Pick | **Supabase Auth (magic-link / email OTP)** |
|---|---|
| Why | Bundled with our DB; no SMS bill; works for VLE / ASHA / admin without any extra contract. |
| Rejected | **Clerk** — paid past 10k MAU. **WorkOS** — overkill for MVP. |

### Observability

| Pick | **Pino logs → Better Stack Logtail (free) + Vercel Analytics + Supabase logs** |
|---|---|
| Why | 1 GB/month logs free; tail-friendly; pretty enough for demo. Vercel Analytics shows real user latency to judges. |
| Rejected | **Datadog** — way over budget. **Sentry** — fine for errors but doesn't cover SLO dashboards. |
| Add in P4 | **Sentry Developer (free, 5k errors/mo)** for the dashboard only. |

### Schemes data source

| Pick | **Hugging Face `shrijayan/gov_myscheme` snapshot + API Setu `myscheme` collection for incremental refresh** |
|---|---|
| Why | Legal, official, instant cold-start with no scraping. API Setu lets us refresh incrementally without breaking ToS. |
| Rejected | **Scraping myscheme.gov.in directly** — ToS risk; we want partners not warnings. |

### PDF form fill

| Pick | **pdf-lib (MIT)** |
|---|---|
| Why | Pure JS; runs in Vercel Functions; supports AcroForm fields. |
| Rejected | **LaTeX** — overkill, server install pain. **Puppeteer + HTML→PDF** — heavy Chromium binary. |

### Scheme match engine

| Pick | **JSON-Logic rules + LLM as tie-breaker only** |
|---|---|
| Why | Deterministic eligibility decisions — auditable, judge-explainable, no hallucinations. LLM never decides eligibility; it only ranks or explains. |
| Rejected | **Pure LLM** — hallucinates eligibility. **Drools** — Java toolchain. |

### Maps / CSC locator

| Pick | **Postgres + PostGIS on Supabase + OpenStreetMap Nominatim (free) for PIN → lat/lng** |
|---|---|
| Why | All free, no Google bill. Citizens share PIN code or WhatsApp location; PostGIS does the nearest-neighbour. |
| Rejected | **Google Maps API** — paid past free credits. **Mapbox** — paid past 50k loads. |

### Type-safe runtime validation

| Pick | **Zod 3** |
|---|---|
| Why | All inbound payloads (Meta webhooks, Plivo, dashboard forms) are validated at the edge; types flow through to handlers. |
| Rejected | **io-ts** — less ergonomic; smaller community. |

### Testing

| Pick | **Vitest 2 + Supertest-style HTTP via Hono test client** |
|---|---|
| Why | Same TypeScript, fast, ESM-native. |
| Rejected | **Jest** — slower; ESM friction. |

---

## Component diagram

```
                   ┌────────────┐         ┌────────────┐
   Citizen ─────►  │  WhatsApp  │ ──────► │   Plivo    │  ◄── Citizen IVR call
                   │ Cloud API  │         │  +91 DID   │
                   └─────┬──────┘         └──────┬─────┘
                         │  signed webhook       │  webhook + WSS
                         ▼                       ▼
                ┌────────────────────────────────────┐
                │   Hono webhook router (Vercel)     │
                │   ─ verify signature               │
                │   ─ enqueue to Postgres outbox     │
                └─────────────────┬──────────────────┘
                                  │
                                  ▼
                ┌────────────────────────────────────┐
                │      Intake Orchestrator            │
                │  ┌──────────────┐ ┌─────────────┐  │
                │  │ language     │ │ consent     │  │
                │  │ detector     │ │ manager     │  │
                │  └──────┬───────┘ └──────┬──────┘  │
                │         ▼                ▼          │
                │  ┌──────────────────────────────┐   │
                │  │ 8-question state machine     │   │
                │  └──────────┬───────────────────┘   │
                │             ▼                       │
                │  ┌──────────────────────────────┐   │
                │  │ scheme matcher (JSON-Logic)  │   │
                │  └──────────┬───────────────────┘   │
                │             ▼                       │
                │  ┌──────────────────────────────┐   │
                │  │ LLM agent (Sarvam → fallback)│   │
                │  └──────────┬───────────────────┘   │
                └─────────────┼───────────────────────┘
                              ▼
        ┌─────────────────────────────────────────────┐
        │  Bhashini (ASR/NMT/TTS) │  Sarvam APIs       │
        └─────────────────────────────────────────────┘
                              │
                              ▼
                ┌──────────────────────────────────┐
                │  Supabase Postgres + Storage     │
                │  ─ User, Scheme, Match, ...      │
                │  ─ outbox table + pg_cron        │
                │  ─ filled-PDF uploads            │
                └─────────────┬────────────────────┘
                              │
                              ▼
                ┌──────────────────────────────────┐
                │  Render worker — D+7/15/30 cron  │
                │  ─ delivery pings                │
                │  ─ RTI/CPGRAMS auto-draft        │
                └──────────────────────────────────┘

         ┌────────────────────────────────────────────┐
         │  Next.js 15 Dashboard (Vercel)             │
         │  ─ operator queue, search, audit log       │
         │  ─ analytics (rupees projected/confirmed)  │
         └────────────────────────────────────────────┘
```

---

## Cost ceiling (June 2026 prices)

| Service | Free-tier ceiling | Expected MVP usage | $/mo |
|---|---|---|---|
| Vercel Hobby | 1M edge invocations / 100 GB egress | < 100k invocations | $0 |
| Supabase | 500 MB DB / 50k MAU / 5 GB storage | < 50 MB DB | $0 |
| Render free worker | 750 instance-hours | 1 always-on worker (mostly sleeping) | $0 |
| Meta WhatsApp Cloud | Customer-initiated conversations free in 24 h window; utility template ₹0.115 | ≤ 1000 templates/mo | ≈ $1.50 |
| Bhashini ULCA | PoC quota | ≤ 10k convo/day | $0 |
| Sarvam APIs | ₹100 free + Startup Programme | LLM + STT/TTS fallback | ≈ $5 |
| OpenRouter (Haiku fallback) | Pay-per-token | Capped at $20/mo by env var | ≤ $20 |
| Logtail | 1 GB logs / 3-day retention | ≤ 200 MB | $0 |
| **Total** |  |  | **≈ $26 / mo** worst-case |

Well inside our $50/month ceiling (NFR11).

---

## References

- Meta WhatsApp Business Platform Pricing 2026 — developers.facebook.com/documentation/business-messaging/whatsapp/pricing
- Bhashini ULCA APIs — bhashini.gitbook.io/bhashini-apis
- Sarvam AI APIs — docs.sarvam.ai/api-reference-docs/getting-started/pricing
- AI4Bharat IndicTrans2 / IndicConformer — huggingface.co/ai4bharat
- AI4Bharat IndicTrans2-dist-200M — huggingface.co/ai4bharat/indictrans2-en-indic-dist-200M
- MyScheme via API Setu — directory.apisetu.gov.in/api-collection/myscheme
- Hugging Face `shrijayan/gov_myscheme` — huggingface.co/datasets/shrijayan/gov_myscheme
- Supabase Pricing — supabase.com/pricing
- Vercel Hobby — vercel.com/pricing
- Render Free Web Services 2026 — render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026
- Plivo Voice Pricing — plivo.com/voice/pricing/
- DPDP Act 2023 — meity.gov.in
- DPDP Rules 2025 — notified 13 Nov 2025
- WCAG 2.2 — w3.org/TR/WCAG22/
