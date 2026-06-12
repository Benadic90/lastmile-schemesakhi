/**
 * WhatsApp Gateway.
 *
 * Three jobs:
 *  1. verifyHubSubscription -- handle the GET /webhook handshake from Meta.
 *  2. verifySignature       -- HMAC-SHA256 verify the X-Hub-Signature-256 header.
 *  3. parseInbound          -- normalise the payload into NormalizedInbound[].
 *
 * Send-side (outbound) lives in this file too: buildPayload() converts a
 * WaOutbound into the JSON Meta's /messages endpoint expects. Actually
 * shipping it is a single fetch() in the webhook handler.
 *
 * No I/O at module scope -- the env reads happen inside the functions so we
 * can swap them in tests.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  MetaWebhookPayloadSchema,
  type MetaWebhookPayload,
  type NormalizedInbound,
  type WaOutbound,
} from './types.js';

// ---------------------------------------------------------------------------
// Hub subscription handshake
// ---------------------------------------------------------------------------

export function verifyHubSubscription(url: URL, verifyToken: string): Response {
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');
  if (mode === 'subscribe' && token === verifyToken && challenge) {
    return new Response(challenge, { status: 200 });
  }
  return new Response('forbidden', { status: 403 });
}

// ---------------------------------------------------------------------------
// Signature verification (NFR6)
// ---------------------------------------------------------------------------

export function verifySignature(rawBody: string, headerSig: string | null, appSecret: string): boolean {
  if (!headerSig) return false;
  // Header looks like: "sha256=<hex>"
  const [scheme, hex] = headerSig.split('=');
  if (scheme !== 'sha256' || !hex) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');
  if (expected.length !== hex.length) return false;
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(hex, 'hex'));
}

// ---------------------------------------------------------------------------
// Inbound parsing
// ---------------------------------------------------------------------------

export function parseInbound(payload: unknown): NormalizedInbound[] {
  const parsed = MetaWebhookPayloadSchema.safeParse(payload);
  if (!parsed.success) return [];
  return normalize(parsed.data);
}

function normalize(p: MetaWebhookPayload): NormalizedInbound[] {
  const out: NormalizedInbound[] = [];
  for (const entry of p.entry) {
    for (const change of entry.changes) {
      for (const m of change.value.messages ?? []) {
        const base = {
          from: m.from,
          messageId: m.id,
          timestamp: new Date(Number(m.timestamp) * 1000),
        };
        if (m.type === 'text' && m.text) {
          out.push({ ...base, text: m.text.body });
        } else if (m.type === 'interactive' && m.interactive) {
          if (m.interactive.type === 'button_reply' && m.interactive.button_reply) {
            out.push({ ...base, buttonId: m.interactive.button_reply.id });
          } else if (m.interactive.type === 'list_reply' && m.interactive.list_reply) {
            out.push({ ...base, listSelectionId: m.interactive.list_reply.id });
          }
        } else if (m.type === 'audio' && m.audio) {
          out.push({ ...base, audioMediaId: m.audio.id });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Outbound payload builder
// ---------------------------------------------------------------------------

export function buildPayload(to: string, msg: WaOutbound): Record<string, unknown> {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  switch (msg.kind) {
    case 'text':
      return { ...base, type: 'text', text: { body: msg.text, preview_url: false } };
    case 'buttons':
      return {
        ...base,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: msg.text },
          action: {
            buttons: msg.buttons.map((b) => ({
              type: 'reply',
              reply: { id: b.id, title: b.title.slice(0, 20) },
            })),
          },
        },
      };
    case 'list':
      return {
        ...base,
        type: 'interactive',
        interactive: {
          type: 'list',
          header: msg.header ? { type: 'text', text: msg.header } : undefined,
          body: { text: msg.body },
          footer: msg.footer ? { text: msg.footer } : undefined,
          action: {
            button: msg.buttonText ?? 'View',
            sections: [
              {
                title: 'Schemes',
                rows: msg.rows.map((r) => ({ id: r.id, title: r.title.slice(0, 24), description: r.description?.slice(0, 72) })),
              },
            ],
          },
        },
      };
    case 'document':
      return {
        ...base,
        type: 'document',
        document: { link: msg.url, filename: msg.filename, caption: msg.caption },
      };
    case 'template':
      return {
        ...base,
        type: 'template',
        template: {
          name: msg.name,
          language: { code: msg.lang },
          components: msg.params?.length
            ? [{ type: 'body', parameters: msg.params.map((p) => ({ type: 'text', text: p })) }]
            : undefined,
        },
      };
  }
}

// ---------------------------------------------------------------------------
// Send wrapper (skeleton -- real fetch is wired by the webhook handler)
// ---------------------------------------------------------------------------

export interface MetaConfig {
  phoneNumberId: string;
  accessToken: string;
  apiVersion?: string;
}

export async function sendMessage(
  cfg: MetaConfig,
  to: string,
  msg: WaOutbound,
): Promise<{ msgId?: string }> {
  const v = cfg.apiVersion ?? 'v21.0';
  const url = `https://graph.facebook.com/${v}/${cfg.phoneNumberId}/messages`;
  const body = JSON.stringify(buildPayload(to, msg));
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.accessToken}`,
      'Content-Type': 'application/json',
    },
    body,
  });
  if (!res.ok) throw new Error(`meta send failed: ${res.status}`);
  const json = (await res.json()) as { messages?: Array<{ id: string }> };
  return { msgId: json.messages?.[0]?.id };
}
