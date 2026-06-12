import type { LangCode, EligibilityProfile } from '../db/types.js';
import type { MatchResult } from '../schemes/types.js';

/**
 * The 12 states of the intake state machine.
 * Order matters: orchestrator advances through these in sequence,
 * skipping a question only if the answer is already known.
 */
export type IntakeState =
  | 'init'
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
  | 'escalated'
  | 'done';

/** The state machine is a pure function of (input, context) → (reply, nextState, profile patch). */
export interface IntakeContext {
  userId: string;
  state: IntakeState;
  profile: Partial<EligibilityProfile>;
  lang: LangCode;
  channel: 'whatsapp' | 'ivr';
}

export interface IntakeInput {
  text?: string;
  audioTranscript?: string;
  /** From an interactive button/list reply. */
  buttonId?: string;
}

export type AgentReply =
  | { kind: 'text'; text: string }
  | {
      kind: 'list';
      header?: string;
      body: string;
      footer?: string;
      rows: Array<{ id: string; title: string; desc?: string }>;
    }
  | {
      kind: 'buttons';
      text: string;
      buttons: Array<{ id: string; title: string }>;
    }
  | { kind: 'document'; url: string; filename: string; caption?: string }
  | { kind: 'matches'; matches: MatchResult[]; lang: LangCode };

export interface IntakeStep {
  reply: AgentReply;
  nextState: IntakeState;
  profilePatch: Partial<EligibilityProfile>;
  /** Optional event for the audit log. */
  audit?: { action: string; before?: unknown; after?: unknown };
}
