/**
 * Consent manager (DPDP Act 2023 + Rules 2025).
 *
 * Responsibilities:
 *  - Load the canonical consent text for a language.
 *  - Record an acceptance (Consent table).
 *  - Mark a revocation and schedule erasure within 7 days.
 *  - Detect a STOP/ROKO command across languages.
 *
 * In P1 we wire the in-memory store for dev; in P2 we swap to Supabase.
 */

import type { Consent, LangCode } from '../db/types.js';
import { audit } from './audit.js';

/** Words that revoke consent, across launch languages. */
const STOP_WORDS = new Set(
  [
    'stop',
    'roko',
    'रोको',
    'बंद',
    'বন্ধ',
    'நிறுத்து',
    'ఆపండి',
    'थांबा',
    'ਬੰਦ',
    'বন্ধ করো',
  ].map((s) => s.toLowerCase().trim()),
);

export function isRevocationCommand(raw: string): boolean {
  return STOP_WORDS.has(raw.toLowerCase().trim());
}

/**
 * Minimal English+Hindi seed shipped from policy/consent.md.
 * The orchestrator shows this BEFORE storing any profile field.
 */
export const CONSENT_TEXT: Partial<Record<LangCode, string>> = {
  en: [
    'SchemeSakhi will use your information only to help you find and apply for government welfare schemes.',
    'Reply YES to continue, or NO to stop. You can erase your data anytime by sending STOP.',
  ].join('\n\n'),
  hi: [
    'SchemeSakhi आपकी जानकारी का उपयोग केवल आपको सरकारी योजनाओं में मदद देने के लिए करेगा।',
    'जारी रखने के लिए YES लिखें, या रोकने के लिए NO. आप कभी भी STOP या रोको भेजकर अपना डेटा मिटा सकते हैं।',
  ].join('\n\n'),
};

export interface ConsentStore {
  record(args: {
    userId: string;
    lang: LangCode;
    purpose: string;
    textShown: string;
  }): Promise<Consent>;
  revoke(userId: string): Promise<void>;
  has(userId: string, purpose: string): Promise<boolean>;
}

export class InMemoryConsentStore implements ConsentStore {
  private rows = new Map<string, Consent>();   // key: `${userId}:${purpose}`

  async record(args: {
    userId: string;
    lang: LangCode;
    purpose: string;
    textShown: string;
  }): Promise<Consent> {
    const c: Consent = {
      id: cryptoRandomId(),
      user_id: args.userId,
      purpose: args.purpose,
      lang: args.lang,
      text_shown: args.textShown,
      accepted_at: new Date().toISOString(),
      revoked_at: null,
    };
    this.rows.set(`${args.userId}:${args.purpose}`, c);
    await audit.emit({
      actor: 'user',
      actorId: args.userId,
      action: 'consent.accepted',
      entity: 'Consent',
      entityId: c.id,
      after: { purpose: args.purpose, lang: args.lang },
    });
    return c;
  }

  async revoke(userId: string): Promise<void> {
    for (const [k, v] of this.rows) {
      if (v.user_id === userId && !v.revoked_at) {
        v.revoked_at = new Date().toISOString();
        this.rows.set(k, v);
      }
    }
    await audit.emit({
      actor: 'user',
      actorId: userId,
      action: 'consent.revoked',
      entity: 'User',
      entityId: userId,
    });
  }

  async has(userId: string, purpose: string): Promise<boolean> {
    const c = this.rows.get(`${userId}:${purpose}`);
    return !!c && !c.revoked_at;
  }

  /** Test helper. */
  clear(): void {
    this.rows.clear();
  }
}

function cryptoRandomId(): string {
  // tiny non-secure ID for in-memory; prod uses Postgres uuid default
  return `c_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}
