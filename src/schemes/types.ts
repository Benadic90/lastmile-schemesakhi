import type { Scheme } from '../db/types.js';

export interface MatchResult {
  scheme: Scheme;
  /** Eligibility confidence 0..1. 1 = every criterion satisfied with hard evidence. */
  score: number;
  /** Projected annual ₹ benefit for ranking. */
  projectedInr: number;
  /** Human-readable hits ("under 2 acres", "OBC", "60+"). Shown to the citizen. */
  reasons: string[];
  /** Reasons we couldn't fully confirm — drives follow-up questions. */
  missingFields: string[];
}

export interface RegistryOpts {
  /** Optional Supabase override loader. */
  loadOverrides?: () => Promise<Scheme[]>;
  /** Default to data/schemes-seed.json. */
  seedPath?: string;
}
