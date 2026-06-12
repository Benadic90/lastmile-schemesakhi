/**
 * LLM client wrapper.
 *
 * In MOCK_MODE (env LLM_MODE=mock or no SARVAM_API_KEY set), we return
 * deterministic stubs so tests + CI run with zero network.
 *
 * In production, calls Sarvam-105B with a tool-calling schema. The schema
 * forces the model into JSON shapes the orchestrator can validate.
 *
 * The LLM is NEVER allowed to make eligibility decisions -- it can only:
 *   - classify the user's free-text answer into a structured field
 *   - propose a translation or rephrase
 *   - write a friendly explanation of why a match was returned
 */

import { log } from '../lib/logger.js';

export type LlmMode = 'mock' | 'sarvam';

export interface LlmClient {
  /**
   * Convert a free-text answer to a structured value for a known field.
   * Falls back deterministically in MOCK_MODE.
   */
  classifyField(args: { field: ClassifiableField; userText: string }): Promise<{ value: string | number | null; confidence: number }>;

  /** Generate a one-paragraph reply in the user's language. */
  rephrase(args: { textEn: string; targetLang: string }): Promise<string>;

  mode: LlmMode;
}

export type ClassifiableField =
  | 'age'
  | 'gender'
  | 'state'
  | 'income_band'
  | 'caste_cat'
  | 'occupation'
  | 'marital'
  | 'kids_count'
  | 'land_acre'
  | 'habitation';

export function createLlmClient(env: NodeJS.ProcessEnv = process.env): LlmClient {
  const mode: LlmMode = !env.SARVAM_API_KEY || env.LLM_MODE === 'mock' ? 'mock' : 'sarvam';
  log.info({ mode }, 'llm client created');
  return mode === 'mock' ? createMockClient() : createSarvamClient(env);
}

// ----------------------------------------------------------------------------
// Mock client -- deterministic regex+keyword classifier. Good enough for tests
// and the Stage-1 demo until Sarvam keys are wired.
// ----------------------------------------------------------------------------

function createMockClient(): LlmClient {
  return {
    mode: 'mock',
    async classifyField({ field, userText }) {
      const t = userText.toLowerCase().trim();
      switch (field) {
        case 'age': {
          const m = t.match(/\b(\d{1,3})\b/);
          if (m) return { value: Number(m[1]), confidence: 0.95 };
          if (/(elder|senior|old|बूढ़|बुजुर्ग)/i.test(t)) return { value: 65, confidence: 0.6 };
          return { value: null, confidence: 0 };
        }
        case 'gender':
          if (/\b(female|woman|f|girl|महिला|औरत|stree|stri)\b/.test(t)) return { value: 'f', confidence: 0.95 };
          if (/\b(male|man|m|boy|पुरुष|आदमी)\b/.test(t)) return { value: 'm', confidence: 0.95 };
          if (/\b(trans|other|अन्य)\b/.test(t)) return { value: 'other', confidence: 0.9 };
          return { value: 'na', confidence: 0.2 };
        case 'state': {
          const states: Record<string, string> = {
            up: 'UP', 'uttar pradesh': 'UP', mp: 'MP', 'madhya pradesh': 'MP',
            mh: 'MH', maharashtra: 'MH', tn: 'TN', 'tamil nadu': 'TN', tamilnadu: 'TN',
            br: 'BR', bihar: 'BR', wb: 'WB', 'west bengal': 'WB', bengal: 'WB',
            ka: 'KA', karnataka: 'KA', kl: 'KL', kerala: 'KL', dl: 'DL', delhi: 'DL',
            ap: 'AP', 'andhra pradesh': 'AP', tg: 'TG', telangana: 'TG',
            gj: 'GJ', gujarat: 'GJ', rj: 'RJ', rajasthan: 'RJ', or: 'OR', odisha: 'OR',
            pb: 'PB', punjab: 'PB', hr: 'HR', haryana: 'HR',
          };
          for (const k of Object.keys(states)) {
            if (t.includes(k)) return { value: states[k], confidence: 0.95 };
          }
          return { value: null, confidence: 0 };
        }
        case 'income_band':
          if (/(bpl|below poverty|गरीबी रेखा|antyodaya|एएवाई)/i.test(t)) return { value: 'bpl', confidence: 0.95 };
          if (/(low|under 3|< ?3|less than 3)/i.test(t)) return { value: '<3L', confidence: 0.85 };
          if (/(middle|3 ?- ?8|3 to 8)/i.test(t)) return { value: '3-8L', confidence: 0.85 };
          if (/(high|above 8|> ?8)/i.test(t)) return { value: '>8L', confidence: 0.85 };
          return { value: 'na', confidence: 0.2 };
        case 'caste_cat':
          if (/\b(sc|scheduled caste|दलित|अनुसूचित जाति)\b/.test(t)) return { value: 'sc', confidence: 0.95 };
          if (/\b(st|scheduled tribe|आदिवासी|अनुसूचित जनजाति)\b/.test(t)) return { value: 'st', confidence: 0.95 };
          if (/\b(obc|backward|पिछड़|बीसी)\b/.test(t)) return { value: 'obc', confidence: 0.95 };
          if (/\b(general|gen|सामान्य|जनरल)\b/.test(t)) return { value: 'gen', confidence: 0.95 };
          return { value: 'na', confidence: 0.2 };
        case 'occupation':
          if (/(farm|kisan|किसान|खेती)/i.test(t)) return { value: 'farmer', confidence: 0.95 };
          if (/(daily.?wage|labour|laborer|labor|मजदूर|दिहाड़ी|agricultural)/i.test(t)) return { value: 'daily_wage', confidence: 0.9 };
          if (/(asha|anganwadi|आशा|आंगनवाड़ी)/i.test(t)) return { value: 'asha_worker', confidence: 0.95 };
          if (/(unemployed|no.?work|बेरोजगार)/i.test(t)) return { value: 'unemployed', confidence: 0.9 };
          if (/(govt|government|सरकारी)/i.test(t)) return { value: 'government_employee', confidence: 0.9 };
          if (t.length === 0) return { value: null, confidence: 0 };
          return { value: t.split(/\s+/)[0] ?? 'na', confidence: 0.5 };
        case 'marital':
          if (/(widow|widowed|विधवा)/i.test(t)) return { value: 'widowed', confidence: 0.95 };
          if (/(married|शादीशुदा|विवाहित)/i.test(t)) return { value: 'married', confidence: 0.95 };
          if (/(single|unmarried|अविवाहित|कुंवारा)/i.test(t)) return { value: 'single', confidence: 0.95 };
          if (/(divorce|divorced|तलाक)/i.test(t)) return { value: 'divorced', confidence: 0.95 };
          return { value: 'na', confidence: 0.2 };
        case 'kids_count': {
          const m = t.match(/\b(\d{1,2})\b/);
          if (m) return { value: Number(m[1]), confidence: 0.9 };
          if (/\b(none|no kids|no children|0)\b/.test(t)) return { value: 0, confidence: 0.95 };
          return { value: 0, confidence: 0.3 };
        }
        case 'land_acre': {
          const m = t.match(/\b(\d+(?:\.\d+)?)\b/);
          if (m) return { value: Number(m[1]), confidence: 0.9 };
          if (/\b(landless|no land|भूमिहीन)\b/.test(t)) return { value: 0, confidence: 0.95 };
          return { value: 0, confidence: 0.3 };
        }
        case 'habitation':
          if (/\b(rural|village|गाँव|गांव)\b/.test(t)) return { value: 'rural', confidence: 0.95 };
          if (/\b(urban|city|शहर)\b/.test(t)) return { value: 'urban', confidence: 0.95 };
          return { value: 'na', confidence: 0.2 };
      }
    },

    async rephrase({ textEn }) {
      // mock simply returns the English text -- prod path returns translated text
      return textEn;
    },
  };
}

// ----------------------------------------------------------------------------
// Sarvam client (real). Skeleton -- live wiring lands in P2 alongside Bhashini.
// ----------------------------------------------------------------------------

function createSarvamClient(_env: NodeJS.ProcessEnv): LlmClient {
  return {
    mode: 'sarvam',
    async classifyField({ field, userText }) {
      // TODO P2: call Sarvam with a tool-calling schema for `field`.
      // For now, delegate to the mock so the system runs end-to-end.
      log.warn({ field, userText }, 'sarvam path not yet wired, falling back to mock');
      return createMockClient().classifyField({ field, userText });
    },
    async rephrase({ textEn }) {
      // TODO P2: call Sarvam to translate textEn -> targetLang via Bhashini NMT.
      return textEn;
    },
  };
}
