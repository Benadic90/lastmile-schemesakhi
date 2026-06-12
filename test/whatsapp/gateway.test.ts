import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  verifyHubSubscription,
  verifySignature,
  parseInbound,
  buildPayload,
} from '../../src/whatsapp/gateway.js';

const APP_SECRET = 'unit-test-secret';

describe('verifyHubSubscription', () => {
  it('echoes the challenge when token matches', () => {
    const url = new URL('https://x/?hub.mode=subscribe&hub.verify_token=tok&hub.challenge=42');
    const res = verifyHubSubscription(url, 'tok');
    expect(res.status).toBe(200);
  });

  it('forbids when token mismatches', () => {
    const url = new URL('https://x/?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=42');
    const res = verifyHubSubscription(url, 'tok');
    expect(res.status).toBe(403);
  });
});

describe('verifySignature', () => {
  it('accepts a correct HMAC', () => {
    const body = '{"hi":1}';
    const hex = createHmac('sha256', APP_SECRET).update(body).digest('hex');
    expect(verifySignature(body, `sha256=${hex}`, APP_SECRET)).toBe(true);
  });

  it('rejects a wrong HMAC', () => {
    expect(verifySignature('{"hi":1}', 'sha256=aaaa', APP_SECRET)).toBe(false);
  });

  it('rejects when header missing', () => {
    expect(verifySignature('x', null, APP_SECRET)).toBe(false);
  });
});

describe('parseInbound', () => {
  const SAMPLE = {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'waba',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '91999', phone_number_id: 'pid' },
              contacts: [{ wa_id: '919000000000' }],
              messages: [
                {
                  from: '919000000000',
                  id: 'wamid.abc',
                  timestamp: '1718000000',
                  type: 'text',
                  text: { body: 'hello' },
                },
              ],
            },
          },
        ],
      },
    ],
  };

  it('normalises a text message', () => {
    const out = parseInbound(SAMPLE);
    expect(out).toHaveLength(1);
    expect(out[0].from).toBe('919000000000');
    expect(out[0].text).toBe('hello');
  });

  it('returns [] for an unparseable payload', () => {
    expect(parseInbound({ junk: true })).toEqual([]);
  });

  it('handles a button_reply', () => {
    const payload = JSON.parse(JSON.stringify(SAMPLE));
    payload.entry[0].changes[0].value.messages[0] = {
      from: '919000000000', id: 'm1', timestamp: '1718000001', type: 'interactive',
      interactive: { type: 'button_reply', button_reply: { id: 'consent_yes', title: 'YES' } },
    };
    const out = parseInbound(payload);
    expect(out[0].buttonId).toBe('consent_yes');
  });
});

describe('buildPayload', () => {
  it('formats a text message', () => {
    const out = buildPayload('919000000000', { kind: 'text', text: 'hi' });
    expect(out).toMatchObject({ to: '919000000000', type: 'text', text: { body: 'hi' } });
  });

  it('formats buttons with title trimmed to 20 chars', () => {
    const out = buildPayload('9', {
      kind: 'buttons',
      text: 'choose',
      buttons: [{ id: 'a', title: 'this title is longer than twenty chars indeed' }],
    });
    const json = JSON.stringify(out);
    expect(json).toContain('"reply":{"id":"a","title":"this title is longer');
    expect(json).not.toContain('indeed');
  });

  it('formats a list with rows', () => {
    const out = buildPayload('9', {
      kind: 'list',
      body: 'pick one',
      rows: [
        { id: 'a', title: 'first', description: 'detail' },
        { id: 'b', title: 'second' },
      ],
    });
    const json = JSON.stringify(out);
    expect(json).toContain('"id":"a"');
    expect(json).toContain('"id":"b"');
  });
});
