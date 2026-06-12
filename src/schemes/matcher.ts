/**
 * Scheme Matcher.
 *
 * Cross-products the citizen's eligibility facts against every active scheme
 * via the EligibilityEngine, then ranks results.
 *
 * Ranking rule (deterministic; LLM never overrides):
 *   1. Eligible-true wins over eligible-false.
 *   2. Higher confidence first.
 *   3. Larger projected ₹ first.
 *   4. State-specific schemes before central if both eligible.
 *
 * No DB. No network. No LLM. This is the kernel.
 */

import type { EligibilityFacts, StateCode } from '../db/types.js';
import type { MatchResult } from './types.js';
import type { SchemeRegistry } from './registry.js';
import type { EligibilityEngine } from '../eligibility/engine.js';

export interface SchemeMatcher {
  match(
    facts: Partial<EligibilityFacts>,
    opts?: { topK?: number; stateOnly?: boolean; includeIneligible?: boolean },
  ): MatchResult[];
}

export function createSchemeMatcher(
  registry: SchemeRegistry,
  engine: EligibilityEngine,
): SchemeMatcher {
  return {
    match(facts, opts = {}) {
      const stateCode = (facts.state ?? null) as StateCode | null;
      const candidates = opts.stateOnly
        ? registry.filterByScope(stateCode).filter((s) => s.scope === 'state')
        : registry.filterByScope(stateCode);

      const results: MatchResult[] = [];
      for (const scheme of candidates) {
        const verdict = engine.evaluate(scheme, facts);
        if (!verdict.eligible && !opts.includeIneligible) continue;
        results.push({
          scheme,
          score: verdict.confidence,
          projectedInr: scheme.benefit_amount_inr,
          reasons: verdict.reasons,
          missingFields: verdict.missingFields,
        });
      }

      results.sort(compareMatches);

      return opts.topK ? results.slice(0, opts.topK) : results;
    },
  };
}

function compareMatches(a: MatchResult, b: MatchResult): number {
  // 1. confidence desc
  if (b.score !== a.score) return b.score - a.score;
  // 2. projected ₹ desc
  if (b.projectedInr !== a.projectedInr) return b.projectedInr - a.projectedInr;
  // 3. state-specific over central (deeper bond to citizen)
  const aState = a.scheme.scope === 'state' ? 0 : 1;
  const bState = b.scheme.scope === 'state' ? 0 : 1;
  if (aState !== bState) return aState - bState;
  // 4. stable: alpha by slug
  return a.scheme.slug.localeCompare(b.scheme.slug);
}
