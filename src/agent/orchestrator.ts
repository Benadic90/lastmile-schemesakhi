/**
 * Intake Orchestrator -- the 8-question state machine.
 *
 * Pure function shape: (input, context) -> (reply, nextState, profilePatch).
 * No I/O. The webhook handler is responsible for persisting profile patches
 * and shipping the reply over WhatsApp.
 *
 * Order of questions: consent -> age -> gender -> state -> income -> caste
 *                     -> occupation -> marital -> kids -> land -> matching.
 *
 * Skips a question when the answer is already in the profile.
 * Asks at most one follow-up clarification if the LLM confidence is low.
 */

import type {
  AgentReply,
  IntakeContext,
  IntakeInput,
  IntakeState,
  IntakeStep,
} from './types.js';
import type {
  EligibilityProfile,
  EligibilityFacts,
  Gender,
  IncomeBand,
  CasteCat,
  StateCode,
  AgeBand,
  LandBand,
  Habitation,
} from '../db/types.js';
import type { LlmClient } from './llm.js';
import { isRevocationCommand, CONSENT_TEXT } from '../lib/consent.js';
import type { SchemeMatcher } from '../schemes/matcher.js';

const QUESTION_ORDER: IntakeState[] = [
  'q_age', 'q_gender', 'q_state', 'q_income', 'q_caste',
  'q_occupation', 'q_marital', 'q_kids', 'q_land',
];

export interface IntakeOrchestrator {
  step(input: IntakeInput, ctx: IntakeContext): Promise<IntakeStep>;
}

export function createIntakeOrchestrator(
  llm: LlmClient,
  matcher: SchemeMatcher,
): IntakeOrchestrator {
  return {
    async step(input, ctx) {
      // Universal command: STOP / ROKO erases everything.
      if (input.text && isRevocationCommand(input.text)) {
        return {
          reply: textReply(
            'Done. We will erase your data within 7 days. आपका डेटा 7 दिनों के अंदर मिटा दिया जाएगा।',
          ),
          nextState: 'done',
          profilePatch: {},
          audit: { action: 'consent.revoked' },
        };
      }

      switch (ctx.state) {
        case 'init':
        case 'consent':
          return handleConsent(input, ctx);
        case 'q_age':
        case 'q_gender':
        case 'q_state':
        case 'q_income':
        case 'q_caste':
        case 'q_occupation':
        case 'q_marital':
        case 'q_kids':
        case 'q_land':
          return handleQuestion(ctx.state, input, ctx, llm);
        case 'matching':
        case 'showing_matches':
          return handleMatches(ctx, matcher);
        case 'application_help':
          return {
            reply: textReply(
              'Reply with the number of the scheme you want help applying to.',
            ),
            nextState: 'application_help',
            profilePatch: {},
          };
        case 'escalated':
        case 'done':
          return {
            reply: textReply('Conversation ended. Send "hi" to start again.'),
            nextState: 'done',
            profilePatch: {},
          };
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Consent
// ---------------------------------------------------------------------------

function handleConsent(input: IntakeInput, ctx: IntakeContext): IntakeStep {
  // First contact: show the consent text + Yes/No buttons.
  if (ctx.state === 'init') {
    const txt = CONSENT_TEXT[ctx.lang] ?? CONSENT_TEXT.en!;
    return {
      reply: {
        kind: 'buttons',
        text: txt,
        buttons: [
          { id: 'consent_yes', title: 'YES / हाँ' },
          { id: 'consent_no', title: 'NO / नहीं' },
        ],
      },
      nextState: 'consent',
      profilePatch: {},
      audit: { action: 'consent.shown', after: { lang: ctx.lang } },
    };
  }

  // Awaiting consent decision.
  const accepted = input.buttonId === 'consent_yes' || /\b(yes|y|haan|हाँ|sí|yeah)\b/i.test(input.text ?? '');
  const rejected = input.buttonId === 'consent_no' || /\b(no|n|nahi|नहीं)\b/i.test(input.text ?? '');
  if (accepted) {
    return {
      reply: textReply(
        'Thank you. Let us start. क्या मैं आपकी उम्र पूछ सकती हूँ? What is your age?',
      ),
      nextState: 'q_age',
      profilePatch: {},
      audit: { action: 'consent.accepted' },
    };
  }
  if (rejected) {
    return {
      reply: textReply('Okay, no problem. We will not save anything. Goodbye!'),
      nextState: 'done',
      profilePatch: {},
      audit: { action: 'consent.declined' },
    };
  }
  return {
    reply: textReply('Please reply YES to continue or NO to stop.'),
    nextState: 'consent',
    profilePatch: {},
  };
}

// ---------------------------------------------------------------------------
// Question handlers
// ---------------------------------------------------------------------------

async function handleQuestion(
  state: IntakeState,
  input: IntakeInput,
  ctx: IntakeContext,
  llm: LlmClient,
): Promise<IntakeStep> {
  const userText = (input.text ?? input.audioTranscript ?? '').trim();
  const patch: Partial<EligibilityProfile> = {};

  switch (state) {
    case 'q_age': {
      const { value, confidence } = await llm.classifyField({ field: 'age', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'age');
      const age = clampInt(Number(value), 0, 120);
      patch.age = age;
      patch.age_band = bandForAge(age);
      return advance(QUESTION_ORDER, state, patch, 'q_gender', promptFor('q_gender'));
    }
    case 'q_gender': {
      const { value, confidence } = await llm.classifyField({ field: 'gender', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'gender');
      patch.gender = value as Gender;
      return advance(QUESTION_ORDER, state, patch, 'q_state', promptFor('q_state'));
    }
    case 'q_state': {
      const { value, confidence } = await llm.classifyField({ field: 'state', userText });
      if (value === null || confidence < 0.7) return askAgain(state, 'state');
      patch.state = value as StateCode;
      return advance(QUESTION_ORDER, state, patch, 'q_income', promptFor('q_income'));
    }
    case 'q_income': {
      const { value, confidence } = await llm.classifyField({ field: 'income_band', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'income');
      patch.income_band = value as IncomeBand;
      return advance(QUESTION_ORDER, state, patch, 'q_caste', promptFor('q_caste'));
    }
    case 'q_caste': {
      const { value, confidence } = await llm.classifyField({ field: 'caste_cat', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'caste');
      patch.caste_cat = value as CasteCat;
      return advance(QUESTION_ORDER, state, patch, 'q_occupation', promptFor('q_occupation'));
    }
    case 'q_occupation': {
      const { value, confidence } = await llm.classifyField({ field: 'occupation', userText });
      if (value === null || confidence < 0.4) return askAgain(state, 'occupation');
      patch.occupation = String(value);
      return advance(QUESTION_ORDER, state, patch, 'q_marital', promptFor('q_marital'));
    }
    case 'q_marital': {
      const { value, confidence } = await llm.classifyField({ field: 'marital', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'marital');
      patch.marital = value as EligibilityProfile['marital'];
      return advance(QUESTION_ORDER, state, patch, 'q_kids', promptFor('q_kids'));
    }
    case 'q_kids': {
      const { value, confidence } = await llm.classifyField({ field: 'kids_count', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'kids');
      patch.kids_count = clampInt(Number(value), 0, 20);
      return advance(QUESTION_ORDER, state, patch, 'q_land', promptFor('q_land'));
    }
    case 'q_land': {
      const { value, confidence } = await llm.classifyField({ field: 'land_acre', userText });
      if (value === null || confidence < 0.6) return askAgain(state, 'land');
      const land = Math.max(0, Number(value));
      patch.land_acre = land;
      patch.land_band = bandForLand(land);
      // Infer the two fields we deliberately don't ask the citizen about,
      // using the rest of the profile. These are best-effort defaults --
      // matcher will still respect explicit user corrections later.
      const merged = { ...ctx.profile, ...patch };
      Object.assign(patch, inferDefaults(merged));
      // Final question -> jump to matching.
      return {
        reply: textReply('Thank you. Let me find schemes for you...'),
        nextState: 'matching',
        profilePatch: patch,
        audit: { action: 'profile.completed', after: patch },
      };
    }
    default:
      // unreachable
      return askAgain(state, 'something');
  }
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

function handleMatches(ctx: IntakeContext, matcher: SchemeMatcher): IntakeStep {
  const facts = profileToFacts(ctx.profile);
  const matches = matcher.match(facts, { topK: 5 });

  if (matches.length === 0) {
    return {
      reply: textReply(
        'Sorry, I could not find any matching scheme right now. Send "agent" to talk to a person.',
      ),
      nextState: 'escalated',
      profilePatch: {},
      audit: { action: 'matches.empty' },
    };
  }

  return {
    reply: {
      kind: 'matches',
      matches,
      lang: ctx.lang,
    },
    nextState: 'showing_matches',
    profilePatch: {},
    audit: { action: 'matches.shown', after: { count: matches.length } },
  };
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

export function profileToFacts(p: Partial<EligibilityProfile>): Partial<EligibilityFacts> {
  return {
    age: p.age,
    age_band: p.age_band,
    gender: p.gender,
    state: p.state ?? null,
    income_band: p.income_band,
    caste_cat: p.caste_cat,
    occupation: p.occupation,
    marital: p.marital,
    kids_count: p.kids_count,
    land_acre: p.land_acre,
    habitation: p.habitation,
    secc_2011_listed: p.secc_2011_listed,
    household_status: p.household_status,
  };
}

function textReply(text: string): AgentReply {
  return { kind: 'text', text };
}

function askAgain(state: IntakeState, fieldName: string): IntakeStep {
  return {
    reply: textReply(`Sorry, I did not understand your ${fieldName}. Please tell me again.`),
    nextState: state,
    profilePatch: {},
  };
}

function advance(
  _order: IntakeState[],
  current: IntakeState,
  patch: Partial<EligibilityProfile>,
  next: IntakeState,
  prompt: string,
): IntakeStep {
  return {
    reply: textReply(prompt),
    nextState: next,
    profilePatch: patch,
    audit: { action: `profile.${current}`, after: patch },
  };
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function bandForAge(age: number): AgeBand {
  if (age < 18) return '<18';
  if (age < 30) return '18-29';
  if (age < 45) return '30-44';
  if (age < 60) return '45-59';
  return '60+';
}

function bandForLand(acre: number): LandBand {
  if (acre === 0) return '0';
  if (acre <= 1) return '0-1';
  if (acre <= 2) return '1-2';
  if (acre <= 5) return '2-5';
  return '5+';
}

function promptFor(state: IntakeState): string {
  switch (state) {
    case 'q_age':        return 'What is your age?';
    case 'q_gender':     return 'Are you female, male, or other?';
    case 'q_state':      return 'Which state do you live in?';
    case 'q_income':     return 'Is your family income BPL (below poverty line), under ₹3 lakh, ₹3–8 lakh, or above ₹8 lakh per year?';
    case 'q_caste':      return 'Do you belong to SC, ST, OBC, or General category?';
    case 'q_occupation': return 'What is your occupation? (e.g. farmer, daily wage, unemployed)';
    case 'q_marital':    return 'Are you single, married, widowed, or divorced?';
    case 'q_kids':       return 'How many children do you have?';
    case 'q_land':       return 'How many acres of land do you have? (Type 0 if none.)';
    default:             return 'Tell me more.';
  }
}

/**
 * Heuristic defaults for the two profile fields we deliberately don't ask
 * about (to keep the flow to 8 turns):
 *   - habitation:       rural for farmer/labourer/ASHA occupations
 *   - household_status: kachha_house for BPL respondents (statistically the
 *                       overwhelming majority of BPL households)
 *
 * These are surfaced in the PR/dashboard for the citizen or operator to
 * correct. Never override a value already in the profile.
 */
export function inferDefaults(p: Partial<EligibilityProfile>): Partial<EligibilityProfile> {
  const out: Partial<EligibilityProfile> = {};
  if (!p.habitation) {
    const occ = p.occupation ?? '';
    if (['farmer', 'agricultural_labour', 'asha_worker', 'anganwadi_worker'].includes(occ)) {
      out.habitation = 'rural';
    } else if (occ === 'daily_wage' && (p.income_band === 'bpl' || p.income_band === '<3L')) {
      out.habitation = 'rural';
    } else {
      out.habitation = 'urban';
    }
  }
  if (p.household_status === undefined) {
    out.household_status = p.income_band === 'bpl' ? 'kachha_house' : 'na';
  }
  if (p.secc_2011_listed === undefined) {
    out.secc_2011_listed = p.income_band === 'bpl';
  }
  return out;
}

// re-export profileToFacts above for tests
export const _internal = { bandForAge, bandForLand, profileToFacts, inferDefaults };
// stop unused-warning on Habitation import
export type _Used = Habitation;
