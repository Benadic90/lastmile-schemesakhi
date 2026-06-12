import { z } from 'zod';

/**
 * Minimal slice of the Meta WhatsApp Cloud API webhook payload we care about.
 * We don't model the full schema — only what the orchestrator needs.
 *
 * Source: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples
 */

const MetaTextSchema = z.object({ body: z.string() });

const MetaInteractiveSchema = z.object({
  type: z.enum(['button_reply', 'list_reply']),
  button_reply: z.object({ id: z.string(), title: z.string() }).optional(),
  list_reply: z.object({ id: z.string(), title: z.string(), description: z.string().optional() }).optional(),
});

const MetaAudioSchema = z.object({
  id: z.string(),
  mime_type: z.string().optional(),
  sha256: z.string().optional(),
  voice: z.boolean().optional(),
});

const MetaInboundMessageSchema = z.object({
  from: z.string(),                  // +91 phone number (no +)
  id: z.string(),                    // wamid
  timestamp: z.string(),
  type: z.enum(['text', 'interactive', 'audio', 'image', 'document', 'location', 'unsupported']),
  text: MetaTextSchema.optional(),
  interactive: MetaInteractiveSchema.optional(),
  audio: MetaAudioSchema.optional(),
});

const MetaChangeSchema = z.object({
  field: z.literal('messages'),
  value: z.object({
    messaging_product: z.literal('whatsapp'),
    metadata: z.object({
      display_phone_number: z.string(),
      phone_number_id: z.string(),
    }),
    contacts: z
      .array(z.object({ profile: z.object({ name: z.string() }).optional(), wa_id: z.string() }))
      .optional(),
    messages: z.array(MetaInboundMessageSchema).optional(),
    statuses: z.array(z.unknown()).optional(),
  }),
});

export const MetaWebhookPayloadSchema = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(
    z.object({
      id: z.string(),
      changes: z.array(MetaChangeSchema),
    }),
  ),
});

export type MetaWebhookPayload = z.infer<typeof MetaWebhookPayloadSchema>;
export type MetaInboundMessage = z.infer<typeof MetaInboundMessageSchema>;

/** Outbound shapes — what we send back to Meta's /messages endpoint. */
export type WaOutbound =
  | { kind: 'text'; text: string }
  | {
      kind: 'list';
      header?: string;
      body: string;
      footer?: string;
      buttonText?: string;
      rows: Array<{ id: string; title: string; description?: string }>;
    }
  | {
      kind: 'buttons';
      text: string;
      buttons: Array<{ id: string; title: string }>;
    }
  | { kind: 'document'; url: string; filename: string; caption?: string }
  | { kind: 'template'; name: string; lang: string; params?: string[] };

/**
 * The simplified inbound shape the orchestrator consumes.
 * Strips Meta noise.
 */
export interface NormalizedInbound {
  from: string;                      // +91 phone (no +)
  messageId: string;
  timestamp: Date;
  text?: string;
  audioMediaId?: string;
  buttonId?: string;
  listSelectionId?: string;
}
