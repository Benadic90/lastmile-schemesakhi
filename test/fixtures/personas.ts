/**
 * Personas used across eligibility, matcher, and orchestrator tests.
 * Names match docs/PHASES.md P1 deliverables.
 */

import type { EligibilityFacts } from '../../src/db/types.js';

export const PERSONA_LANDLESS_FARMER_UP: EligibilityFacts = {
  age: 42,
  age_band: '30-44',
  gender: 'm',
  state: 'UP',
  income_band: 'bpl',
  caste_cat: 'obc',
  occupation: 'farmer',
  marital: 'married',
  kids_count: 3,
  land_acre: 0,
  habitation: 'rural',
  secc_2011_listed: true,
  household_status: 'kachha_house',
};

export const PERSONA_WIDOW_MP: EligibilityFacts = {
  age: 55,
  age_band: '45-59',
  gender: 'f',
  state: 'MP',
  income_band: 'bpl',
  caste_cat: 'sc',
  occupation: 'agricultural_labour',
  marital: 'widowed',
  kids_count: 2,
  land_acre: 0,
  habitation: 'rural',
  secc_2011_listed: true,
  household_status: 'kachha_house',
};

export const PERSONA_URBAN_MIGRANT_DL: EligibilityFacts = {
  age: 28,
  age_band: '18-29',
  gender: 'm',
  state: 'DL',
  income_band: '<3L',
  caste_cat: 'gen',
  occupation: 'daily_wage',
  marital: 'single',
  kids_count: 0,
  land_acre: 0,
  habitation: 'urban',
  secc_2011_listed: false,
  household_status: 'na',
};

export const PERSONA_ELDERLY_RURAL_BR: EligibilityFacts = {
  age: 72,
  age_band: '60+',
  gender: 'f',
  state: 'BR',
  income_band: 'bpl',
  caste_cat: 'sc',
  occupation: 'na',
  marital: 'widowed',
  kids_count: 4,
  land_acre: 0.5,
  habitation: 'rural',
  secc_2011_listed: true,
  household_status: 'kachha_house',
};

export const PERSONA_SMALL_FARMER_TN: EligibilityFacts = {
  age: 38,
  age_band: '30-44',
  gender: 'm',
  state: 'TN',
  income_band: '<3L',
  caste_cat: 'obc',
  occupation: 'farmer',
  marital: 'married',
  kids_count: 2,
  land_acre: 1.8,
  habitation: 'rural',
  secc_2011_listed: false,
  household_status: 'pucca_house',
};

export const ALL_PERSONAS = {
  landless_farmer_up: PERSONA_LANDLESS_FARMER_UP,
  widow_mp: PERSONA_WIDOW_MP,
  urban_migrant_dl: PERSONA_URBAN_MIGRANT_DL,
  elderly_rural_br: PERSONA_ELDERLY_RURAL_BR,
  small_farmer_tn: PERSONA_SMALL_FARMER_TN,
} as const;

export type PersonaKey = keyof typeof ALL_PERSONAS;
