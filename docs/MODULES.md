# Module Map — LastMile / SchemeSakhi

**Date:** 2026-06-10
**Audience:** engineering team.

Every box in the diagram has exactly one owner module, one folder under `src/`,
and one public interface in TypeScript. Cross-module access goes only through
these interfaces.

---

## Module table

| # | Module | Path | Purpose | Depends on | Phase |
|---|---|---|---|---|---|
| 1 | `whatsapp-gateway` | `src/whatsapp/` | Verify, parse, dispatch Meta webhooks; send replies; handle voice notes. | `lib/meta`, `agent` | **P1** |
| 2 | `voice-gateway` | `src/voice/` | Plivo answer URL + audio streaming for IVR. | `lib/plivo`, `agent` | **P2** |
| 3 | `intake-orchestrator` | `src/agent/orchestrator.ts` | Drives the 8-question state machine; decides template vs LLM. | all of `agent`, `eligibility` | **P1** |
| 4 | `language-detector` | `src/agent/lang-detect.ts` | Detect ISO-639-1/3 from text or audio; cache per user. | `bhashini`, `sarvam` | **P2** |
| 5 | `translator` | `src/agent/translator.ts` | EN↔Indic via Bhashini NMT + IndicTrans2 fallback. | `bhashini` | **P2** |
| 6 | `llm-agent` | `src/agent/llm.ts` | Tool-calling agent wrapping Sarvam; system prompt; safety filters. | `sarvam`, `schemes` | **P1** |
| 7 | `eligibility-engine` | `src/eligibility/` | JSON-Logic evaluator against EligibilityProfile. | `schemes/registry` | **P1** |
| 8 | `scheme-registry` | `src/schemes/registry.ts` | Loads `data/schemes-seed.json` + Supabase overrides; hot reload. | `db` | **P1** |
| 9 | `scheme-matcher` | `src/schemes/matcher.ts` | Runs eligibility, scores, ranks by ₹. | `eligibility`, `registry` | **P1** |
| 10 | `application-helper` | `src/agent/application-helper.ts` | Fills PDF templates; uploads to Storage; produces step list. | `pdf-lib`, `db` | **P3** |
| 11 | `csc-locator` | `src/locator/` | PIN → lat/lng → nearest-K CSC query. | PostGIS, Nominatim | **P3** |
| 12 | `delivery-tracker` | `src/delivery/` | D+7 / D+15 / D+30 cron pings; status capture. | outbox, `pg_cron` | **P3** |
| 13 | `grievance-generator` | `src/grievance/` | Drafts RTI §6(1) + CPGRAMS from Application context. | `llm-agent` | **P4** |
| 14 | `operator-dashboard` | `apps/dashboard/` | Next.js admin UI; citizen queue; scheme editor; analytics. | `api`, `auth` | **P4** |
| 15 | `analytics` | `src/analytics/` | Materialised views for KPIs (rupees projected/confirmed). | `db` | **P4** |
| 16 | `audit-log` | `src/lib/audit.ts` | Append-only event emitter. | `db` | **P1** |
| 17 | `consent-manager` | `src/lib/consent.ts` | DPDP consent record + 7-day erasure; multi-language notice. | `db` | **P1** |
| 18 | `admin-cli` | `scripts/admin.ts` | Operator commands (add scheme, dump user, simulate D+30). | `db` | **P0** |

---

## Dependency graph (top-down)

```
                      ┌────────────────────────────┐
                      │   whatsapp-gateway / voice │
                      └───────────────┬────────────┘
                                      ▼
                       ┌─────────────────────────────┐
                       │     intake-orchestrator     │
                       └─┬──────────┬───────────┬────┘
                         │          │           │
            ┌────────────┘   ┌──────┘    ┌──────┘
            ▼                ▼           ▼
     lang-detector      llm-agent    consent-manager
            │                │           │
            ▼                ▼           │
        translator      scheme-matcher   │
                             │           │
                             ▼           │
                    eligibility-engine   │
                             │           │
                             ▼           │
                       scheme-registry   │
                             │           │
                             ▼           │
                            db ◄─────────┘
                             ▲
                             │
                       audit-log

  Asynchronous (cron, queue):
     delivery-tracker → application-helper → grievance-generator

  Read-only consumers:
     operator-dashboard, analytics
```

Cycles are forbidden. `lib/*` may be imported anywhere; everything else respects
the arrows above.

---

## Public interfaces (8 core modules, TypeScript)

```ts
// =====================================================================
// 1. WhatsAppGateway — src/whatsapp/gateway.ts
// =====================================================================
export interface WhatsAppGateway {
  verifyWebhook(req: Request): Response;
  handleEvent(payload: MetaWebhookPayload): Promise<void>;
  send(opts: {
    to: string;
    body: WaOutbound;
    lang: LangCode;
  }): Promise<{ msgId: string }>;
}

export type WaOutbound =
  | { kind: 'text'; text: string }
  | { kind: 'list'; header?: string; rows: Array<{ id: string; title: string; desc?: string }> }
  | { kind: 'buttons'; text: string; buttons: Array<{ id: string; title: string }> }
  | { kind: 'document'; url: string; filename: string; caption?: string };

// =====================================================================
// 2. IntakeOrchestrator — src/agent/orchestrator.ts
// =====================================================================
export interface IntakeOrchestrator {
  step(input: {
    userId: string;
    text?: string;
    audioUrl?: string;
    channel: 'whatsapp' | 'ivr';
  }): Promise<{
    reply: AgentReply;
    nextState: IntakeState;
    profile: Partial<EligibilityProfile>;
  }>;
}

export type IntakeState =
  | 'consent'
  | 'q_age'
  | 'q_gender'
  | 'q_state'
  | 'q_income'
  | 'q_caste'
  | 'q_occupation'
  | 'q_marital'
  | 'q_kids'
  | 'q_land'
  | 'matching'
  | 'showing_matches'
  | 'application_help'
  | 'done';

// =====================================================================
// 3. LanguageDetector — src/agent/lang-detect.ts
// =====================================================================
export interface LanguageDetector {
  detectText(s: string): Promise<LangCode>;
  detectAudio(url: string): Promise<{ lang: LangCode; transcript: string }>;
}

export type LangCode =
  | 'en' | 'hi' | 'bn' | 'mr' | 'te' | 'ta' | 'gu' | 'ur' | 'kn' | 'or'
  | 'pa' | 'ml' | 'as' | 'mai' | 'sat' | 'ks' | 'ne' | 'sd' | 'kok' | 'doi'
  | 'mni' | 'sa';

// =====================================================================
// 4. SchemeMatcher — src/schemes/matcher.ts
// =====================================================================
export interface SchemeMatcher {
  match(
    profile: EligibilityProfile,
    opts?: { topK?: number; stateOnly?: boolean },
  ): Promise<MatchResult[]>;
}

export interface MatchResult {
  scheme: Scheme;
  score: number;            // 0..1 eligibility confidence
  projectedInr: number;     // annual projected benefit
  reasons: string[];        // human-readable hits ("under 2 acres", "OBC")
}

// =====================================================================
// 5. EligibilityEngine — src/eligibility/engine.ts
// =====================================================================
export interface EligibilityEngine {
  evaluate(
    scheme: Scheme,
    profile: EligibilityProfile,
  ): {
    eligible: boolean;
    missingFields: string[];
    confidence: number;
  };
}

// =====================================================================
// 6. ApplicationHelper — src/agent/application-helper.ts
// =====================================================================
export interface ApplicationHelper {
  fillForm(args: {
    schemeId: string;
    userId: string;
    profile: EligibilityProfile;
  }): Promise<{
    pdfUrl: string;
    checklist: string[];
    cscRecommended: CSC[];
  }>;
}

// =====================================================================
// 7. CSCLocator — src/locator/csc.ts
// =====================================================================
export interface CSCLocator {
  nearestByPin(pincode: string, k?: number): Promise<CSC[]>;
  nearestByLatLng(lat: number, lng: number, k?: number): Promise<CSC[]>;
}

// =====================================================================
// 8. GrievanceGenerator — src/grievance/index.ts
// =====================================================================
export interface GrievanceGenerator {
  draftRTI(application: Application): Promise<{
    text: string;
    pioEmail?: string;
    pdfUrl: string;
  }>;
  draftCPGRAMS(application: Application): Promise<{
    text: string;
    deepLink: string;
  }>;
}
```

---

## Shared types (where they live)

| Type | Path |
|---|---|
| `EligibilityProfile`, `Scheme`, `Application`, `CSC`, `User` | `src/db/types.ts` |
| `LangCode` | `src/agent/lang-detect.ts` |
| `WaOutbound`, `MetaWebhookPayload` | `src/whatsapp/types.ts` |
| `AgentReply`, `IntakeState`, `IntakeContext` | `src/agent/types.ts` |
| `MatchResult` | `src/schemes/types.ts` |

---

## Module ownership (a 3-person team)

| Owner | Modules |
|---|---|
| **Pipes** (gateways + infra) | `whatsapp-gateway`, `voice-gateway`, `lib/*`, `db/*`, hosting, CI |
| **Brain** (intelligence) | `intake-orchestrator`, `llm-agent`, `language-detector`, `translator`, `eligibility-engine`, `scheme-matcher`, `scheme-registry`, `grievance-generator` |
| **Surface** (UX + analytics) | `operator-dashboard`, `application-helper`, `analytics`, `csc-locator`, demo script, deck |

For a 2-person team, **Surface** folds into **Brain**; voice slips to P3.
For a solo, defer the IVR (`voice-gateway`) entirely and submit on WhatsApp only.

---

## Testing strategy per module

| Module | Test style |
|---|---|
| `whatsapp-gateway`, `voice-gateway` | Snapshot tests against canned Meta / Plivo payloads. |
| `intake-orchestrator` | Persona-driven scenario tests (`test/fixtures/personas/`). |
| `language-detector`, `translator` | Golden-set evaluation (`test/fixtures/i18n/`). |
| `eligibility-engine`, `scheme-matcher`, `scheme-registry` | Unit tests with JSON-Logic fixtures; **≥80% coverage gate**. |
| `application-helper` | Snapshot of filled PDF byte hash. |
| `csc-locator` | Geometry tests on a synthetic district. |
| `delivery-tracker` | Fake-clock integration test. |
| `grievance-generator` | LLM-output golden-set (cosine-sim ≥ 0.85). |
| `operator-dashboard` | Playwright smoke on the citizen-queue view. |
| `analytics` | SQL-view regression test against a seed dataset. |
