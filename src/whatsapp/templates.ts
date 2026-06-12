/**
 * Outbound template builders -- turn an AgentReply (from the orchestrator)
 * into a WaOutbound (the gateway knows how to ship).
 *
 * Match-list rendering deserves special care: WhatsApp list rows are tight
 * (title <= 24 chars, description <= 72), so we compress + format ₹.
 */

import type { AgentReply } from '../agent/types.js';
import type { MatchResult } from '../schemes/types.js';
import type { WaOutbound } from './types.js';
import type { LangCode } from '../db/types.js';

export function agentReplyToWa(reply: AgentReply): WaOutbound {
  switch (reply.kind) {
    case 'text':
      return { kind: 'text', text: reply.text };
    case 'buttons':
      return { kind: 'buttons', text: reply.text, buttons: reply.buttons };
    case 'list':
      return {
        kind: 'list',
        header: reply.header,
        body: reply.body,
        footer: reply.footer,
        rows: reply.rows.map((r) => ({ id: r.id, title: r.title, description: r.desc })),
      };
    case 'document':
      return { kind: 'document', url: reply.url, filename: reply.filename, caption: reply.caption };
    case 'matches':
      return matchesToList(reply.matches, reply.lang);
  }
}

export function matchesToList(matches: MatchResult[], lang: LangCode): WaOutbound {
  const rows = matches.slice(0, 10).map((m, i) => {
    const title = (m.scheme.title_local[lang] ?? m.scheme.title_en).slice(0, 24);
    const inr = formatInr(m.projectedInr);
    const desc = `${inr} • ${m.reasons.slice(0, 2).join(', ')}`.slice(0, 72);
    return { id: `scheme_${m.scheme.slug}`, title: title || `Scheme ${i + 1}`, description: desc };
  });
  return {
    kind: 'list',
    header: 'Top matches for you',
    body: 'These are the schemes you qualify for. Tap one to start your application.',
    footer: 'SchemeSakhi',
    buttonText: 'Show',
    rows,
  };
}

function formatInr(n: number): string {
  if (n >= 100000) return `₹${(n / 100000).toFixed(n % 100000 ? 1 : 0)}L/yr`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}k/yr`;
  return `₹${n}/yr`;
}
