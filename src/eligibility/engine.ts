/**
 * Eligibility Engine -- pure, deterministic.
 *
 * Given a Scheme (with a JSON-Logic criteria_json) and an EligibilityFacts
 * dictionary, return:
 *   - eligible:      true if the rule evaluates to true on the supplied facts
 *   - missingFields: vars referenced by the rule that are not yet known
 *   - confidence:    proportion of referenced vars that ARE known and matched
 *
 * No DB, no network, no LLM. Fully unit-testable, and the only place in the
 * codebase that decides whether a citizen qualifies for a scheme. The LLM is
 * never allowed to override this output -- it can only translate the reasons
 * into the citizen's language.
 */

import type { Scheme, EligibilityFacts } from '../db/types.js';
import { evaluate, missingVars, collectVars } from './jsonlogic.js';

export interface EligibilityResult {
  eligible: boolean;
  missingFields: string[];
  confidence: number;            // 0..1
  reasons: string[];             // human-readable hits like "60+", "OBC"
}

export interface EligibilityEngine {
  evaluate(scheme: Scheme, facts: Partial<EligibilityFacts>): EligibilityResult;
}

export function createEligibilityEngine(): EligibilityEngine {
  return {
    evaluate(scheme, facts) {
      const factDict = facts as Record<string, unknown>;
      const referenced = collectVars(scheme.criteria_json);
      const missing = missingVars(scheme.criteria_json, factDict);

      // If anything is missing we still evaluate -- json-logic-js treats
      // undefined as falsy for ranges, so we may get eligible=false. That's
      // expected: we report `missingFields` so the orchestrator can ask.
      let raw: unknown;
      try {
        raw = evaluate(scheme.criteria_json, factDict);
      } catch {
        raw = false;
      }
      const eligible = raw === true;

      const known = Math.max(referenced.size - missing.length, 0);
      const confidence = referenced.size === 0 ? 1 : known / referenced.size;

      return {
        eligible,
        missingFields: missing,
        confidence: Number(confidence.toFixed(3)),
        reasons: humanReasons(scheme, factDict),
      };
    },
  };
}

/**
 * Best-effort human-readable reasons. We don't try to inspect the JSON-Logic
 * tree -- we just inspect known facts and synthesize friendly phrases when
 * they match common patterns the seed schemes use.
 */
function humanReasons(scheme: Scheme, facts: Record<string, unknown>): string[] {
  const reasons: string[] = [];

  const age = facts.age;
  if (typeof age === 'number') {
    if (age >= 60) reasons.push('Age 60+');
    else if (age >= 21 && age <= 60) reasons.push(`Age ${age}`);
  }

  const gender = facts.gender;
  if (gender === 'f') reasons.push('Woman');

  const income = facts.income_band;
  if (income === 'bpl') reasons.push('Below Poverty Line');
  else if (income === '<3L') reasons.push('Income under ₹3L');

  const caste = facts.caste_cat;
  if (caste === 'sc') reasons.push('SC');
  else if (caste === 'st') reasons.push('ST');
  else if (caste === 'obc') reasons.push('OBC');

  const land = facts.land_acre;
  if (typeof land === 'number') {
    if (land === 0) reasons.push('Landless');
    else if (land <= 2) reasons.push(`Marginal farmer (≤2 acres)`);
    else if (land <= 5) reasons.push(`Small farmer (≤5 acres)`);
  }

  const occ = facts.occupation;
  if (typeof occ === 'string' && occ.length > 0 && occ !== 'na') {
    reasons.push(occ.replace(/_/g, ' '));
  }

  if (facts.secc_2011_listed === true) reasons.push('SECC-2011 listed');
  if (facts.household_status === 'kachha_house') reasons.push('Kachha house');
  if (facts.household_status === 'houseless') reasons.push('Houseless');

  // State-specific schemes -- include the state code in reasons.
  if (scheme.state_code && facts.state === scheme.state_code) {
    reasons.push(`Resident of ${scheme.state_code}`);
  }

  return reasons;
}
