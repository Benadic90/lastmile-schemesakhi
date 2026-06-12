/**
 * Hono route group for the WhatsApp Cloud API webhook.
 *
 * GET  /api/whatsapp-webhook  -- Meta's subscription handshake (FR1)
 * POST /api/whatsapp-webhook  -- inbound messages
 *
 * Lifecycle of an inbound message:
 *   1. verify HMAC signature
 *   2. parse + normalise payload
 *   3. for each NormalizedInbound:
 *        a. find/create User by wa_phone_hash
 *        b. step the IntakeOrchestrator
 *        c. ship reply via sendMessage
 *        d. emit audit event
 *
 * In P1 we use in-memory User + Profile stores so the webhook works end-to-end
 * without Supabase wired. The stores are swapped in P2.
 */

import { Hono } from 'hono';
import { createHash } from 'node:crypto';
import {
  parseInbound,
  verifyHubSubscription,
  verifySignature,
  sendMessage,
  type MetaConfig,
} from '../whatsapp/gateway.js';
import { agentReplyToWa } from '../whatsapp/templates.js';
import { createIntakeOrchestrator } from '../agent/orchestrator.js';
import { createLlmClient } from '../agent/llm.js';
import { loadRegistry } from '../schemes/registry.js';
import { createSchemeMatcher } from '../schemes/matcher.js';
import { createEligibilityEngine } from '../eligibility/engine.js';
import type { IntakeContext, IntakeState } from '../agent/types.js';
import type { EligibilityProfile, User, LangCode } from '../db/types.js';
import { log, newRequestId, withRequestId } from '../lib/logger.js';
import { audit } from '../lib/audit.js';

// ---------------------------------------------------------------------------
// Tiny in-memory stores (replaced by Supabase in P2)
// ---------------------------------------------------------------------------

interface Session {
  user: User;
  state: IntakeState;
  profile: Partial<EligibilityProfile>;
  lang: LangCode;
}
const sessions = new Map<string, Session>();   // key = phone_hash

function hashPhone(raw: string, salt: string): string {
  return createHash('sha256').update(salt + raw).digest('hex');
}

function getOrCreateSession(phoneHash: string, raw: string): Session {
  const existing = sessions.get(phoneHash);
  if (existing) return existing;
  const user: User = {
    id: `u_${phoneHash.slice(0, 12)}`,
    wa_phone_hash: phoneHash,
    language: 'en',
    state: null,
    district: null,
    consent_id: null,
    created_at: new Date().toISOString(),
    deleted_at: null,
  };
  const sess: Session = { user, state: 'init', profile: {}, lang: 'en' };
  sessions.set(phoneHash, sess);
  void audit.emit({ actor: 'system', action: 'user.created', entity: 'User', entityId: user.id, after: { phoneFromRawHash: raw.slice(-4) } });
  return sess;
}

// ---------------------------------------------------------------------------
// Build the route (cached singletons)
// ---------------------------------------------------------------------------

let cachedDeps: {
  matcher: ReturnType<typeof createSchemeMatcher>;
  llm: ReturnType<typeof createLlmClient>;
} | null = null;

async function buildDeps(): Promise<NonNullable<typeof cachedDeps>> {
  if (cachedDeps) return cachedDeps;
  const registry = await loadRegistry();
  const engine = createEligibilityEngine();
  cachedDeps = {
    matcher: createSchemeMatcher(registry, engine),
    llm: createLlmClient(),
  };
  return cachedDeps;
}

export const whatsappWebhook = new Hono()
  // ---------- GET: Meta verification handshake ----------
  .get('/', (c) => {
    const token = process.env.META_WEBHOOK_VERIFY_TOKEN ?? '';
    return verifyHubSubscription(new URL(c.req.url), token);
  })
  // ---------- POST: inbound messages ----------
  .post('/', async (c) => {
    const reqId = newRequestId();
    const reqLog = withRequestId(reqId);
    const raw = await c.req.text();

    const sig = c.req.header('x-hub-signature-256') ?? null;
    const secret = process.env.META_APP_SECRET ?? '';
    const skipVerify = process.env.NODE_ENV !== 'production' && !secret;
    if (!skipVerify && !verifySignature(raw, sig, secret)) {
      reqLog.warn('webhook signature invalid');
      return c.text('forbidden', 403);
    }

    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return c.text('bad json', 400);
    }

    const inbounds = parseInbound(payload);
    if (inbounds.length === 0) return c.text('ok', 200);   // status events, etc.

    const { matcher, llm } = await buildDeps();
    const orch = createIntakeOrchestrator(llm, matcher);
    const salt = process.env.PHONE_HASH_SALT ?? 'lastmile-dev-salt';
    const cfg: MetaConfig = {
      phoneNumberId: process.env.META_PHONE_NUMBER_ID ?? '',
      accessToken: process.env.META_ACCESS_TOKEN ?? '',
    };
    const live = !!cfg.phoneNumberId && !!cfg.accessToken;

    for (const m of inbounds) {
      const phoneHash = hashPhone(m.from, salt);
      const sess = getOrCreateSession(phoneHash, m.from);
      const ctx: IntakeContext = {
        userId: sess.user.id,
        state: sess.state,
        profile: sess.profile,
        lang: sess.lang,
        channel: 'whatsapp',
      };
      const step = await orch.step(
        { text: m.text, buttonId: m.buttonId, audioTranscript: undefined },
        ctx,
      );

      sess.state = step.nextState;
      sess.profile = { ...sess.profile, ...step.profilePatch };

      if (step.audit) {
        void audit.emit({
          actor: 'user',
          actorId: sess.user.id,
          action: step.audit.action,
          entity: 'EligibilityProfile',
          entityId: sess.user.id,
          before: step.audit.before,
          after: step.audit.after,
        });
      }

      const wa = agentReplyToWa(step.reply);
      if (live) {
        try {
          await sendMessage(cfg, m.from, wa);
        } catch (err) {
          reqLog.error({ err }, 'send failed');
        }
      } else {
        reqLog.info({ to: m.from.slice(-4), reply: wa }, 'mock send (no meta creds)');
      }
    }

    return c.text('ok', 200);
  });
