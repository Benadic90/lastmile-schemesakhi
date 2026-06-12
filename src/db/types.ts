/**
 * Shared database types.
 *
 * These mirror the DDL in src/db/migrations/0001_init.sql. Every other module
 * imports its DB-facing types from here so we have ONE source of truth.
 *
 * Keep this file dependency-free: no Supabase client imports, no Hono, no Zod.
 * It must remain importable from anywhere, including Vercel Edge Functions.
 */

// ---------- Enumerated codes ----------

export const LANG_CODES = [
  'en', 'hi', 'bn', 'mr', 'te', 'ta', 'gu', 'ur', 'kn', 'or',
  'pa', 'ml', 'as', 'mai', 'sat', 'ks', 'ne', 'sd', 'kok', 'doi',
  'mni', 'sa',
] as const;
export type LangCode = (typeof LANG_CODES)[number];

export const STATE_CODES = [
  'AN','AP','AR','AS','BR','CG','CH','DD','DL','DN','GA','GJ','HP','HR',
  'JH','JK','KA','KL','LA','LD','MH','ML','MN','MP','MZ','NL','OR','PB',
  'PY','RJ','SK','TG','TN','TR','UK','UP','WB',
] as const;
export type StateCode = (typeof STATE_CODES)[number];

export type AgeBand = '<18' | '18-29' | '30-44' | '45-59' | '60+';
export type Gender = 'f' | 'm' | 'other' | 'na';
export type IncomeBand = 'bpl' | '<3L' | '3-8L' | '>8L' | 'na';
export type CasteCat = 'gen' | 'obc' | 'sc' | 'st' | 'na';
export type LandBand = '0' | '0-1' | '1-2' | '2-5' | '5+' | 'na';
export type Habitation = 'rural' | 'urban' | 'na';
export type Channel = 'whatsapp' | 'ivr';
export type MsgDirection = 'in' | 'out';
export type MsgModality = 'text' | 'voice' | 'button' | 'list' | 'document';
export type SchemeScope = 'central' | 'state';
export type BenefitKind = 'annual_dbt' | 'one_time' | 'in_kind' | 'insurance';
export type ApplicationStatus =
  | 'drafted' | 'submitted' | 'in_progress' | 'delivered' | 'rejected';
export type GrievanceType = 'rti' | 'cpgrams';
export type OperatorRole = 'asha' | 'vle' | 'admin';
export type AuditActor = 'user' | 'operator' | 'system';

// ---------- Entities ----------

export interface User {
  id: string;
  wa_phone_hash: string | null;     // SHA-256(salt + raw number); null after erasure
  language: LangCode;
  state: StateCode | null;
  district: string | null;
  consent_id: string | null;
  created_at: string;               // ISO timestamp
  deleted_at: string | null;        // set when consent is revoked
}

export interface Conversation {
  id: string;
  user_id: string;
  channel: Channel;
  started_at: string;
  ended_at: string | null;
  last_msg_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  direction: MsgDirection;
  modality: MsgModality;
  lang: LangCode;
  raw_text: string | null;
  raw_audio_url: string | null;
  translated_en: string | null;
  created_at: string;
}

export interface EligibilityProfile {
  id: string;
  user_id: string;
  age?: number;                     // optional precise age; we usually rely on age_band
  age_band: AgeBand;
  gender: Gender;
  state: StateCode | null;
  district: string | null;
  income_band: IncomeBand;
  caste_cat: CasteCat;
  occupation: string;               // free-text but normalised: farmer, daily_wage, ...
  marital: 'single' | 'married' | 'widowed' | 'divorced' | 'na';
  kids_count: number;
  land_acre: number;                // 0 = landless
  land_band: LandBand;
  habitation: Habitation;
  /** Set only if the user explicitly told us they are SECC-2011 listed. */
  secc_2011_listed?: boolean;
  /** Set only if the user explicitly told us they have a kachha house. */
  household_status?: 'houseless' | 'kachha_house' | 'pucca_house' | 'na';
  updated_at: string;
}

/**
 * Profile as seen by the LLM and matcher — flattened, numeric where possible.
 * EligibilityEngine evaluates JSON-Logic against this shape.
 */
export type EligibilityFacts = {
  age: number;
  age_band: AgeBand;
  gender: Gender;
  state: StateCode | null;
  income_band: IncomeBand;
  caste_cat: CasteCat;
  occupation: string;
  marital: EligibilityProfile['marital'];
  kids_count: number;
  land_acre: number;
  habitation: Habitation;
  secc_2011_listed: boolean;
  household_status: 'houseless' | 'kachha_house' | 'pucca_house' | 'na';
};

export interface Scheme {
  id?: string;                      // optional in seed file; populated by DB
  slug: string;
  scope: SchemeScope;
  state_code: StateCode | null;
  title_en: string;
  title_local: Partial<Record<LangCode, string>>;
  ministry: string;
  benefit_amount_inr: number;
  benefit_kind: BenefitKind;
  benefit_description_en?: string;
  /** JSON-Logic rule. */
  criteria_json: unknown;
  docs_required: string[];
  application_url: string;
  form_template_url: string | null;
  source_url: string;
  last_verified_at: string;
  next_action_en?: string;
}

export interface Match {
  id: string;
  user_id: string;
  scheme_id: string;
  score: number;                    // 0..1 eligibility confidence
  projected_inr: number;
  reasons: string[];
  ranked_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  scheme_id: string;
  status: ApplicationStatus;
  filled_pdf_url: string | null;
  csc_id: string | null;
  created_at: string;
}

export interface Delivery {
  id: string;
  application_id: string;
  status: string;
  evidence_url: string | null;
  confirmed_at: string | null;
}

export interface Grievance {
  id: string;
  application_id: string;
  type: GrievanceType;
  draft_text: string;
  filed_at: string | null;
  reference_no: string | null;
}

export interface CSC {
  id: string;
  csc_code: string;
  name: string;
  lat: number;
  lng: number;
  district: string;
  state: StateCode;
  pincode: string;
  vle_phone: string | null;
}

export interface Operator {
  id: string;
  name: string;
  role: OperatorRole;
  state: StateCode | null;
  district: string | null;
  email: string;
  auth_uid: string;
}

export interface Consent {
  id: string;
  user_id: string;
  purpose: string;
  lang: LangCode;
  text_shown: string;
  accepted_at: string;
  revoked_at: string | null;
}

export interface AuditEvent {
  id?: number;
  actor: AuditActor;
  actor_id: string | null;
  action: string;                   // e.g. 'scheme.matched', 'application.drafted'
  entity: string;                   // e.g. 'User', 'Application'
  entity_id: string | null;
  before_json: unknown;
  after_json: unknown;
  created_at: string;
}
