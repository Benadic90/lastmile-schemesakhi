/**
 * Scheme Registry.
 *
 * Source of truth = data/schemes-seed.json on disk. In production we also
 * pull a delta from Supabase (`scheme` table) and merge by slug.
 *
 * Hot-reloadable: P1 reads from disk on every cold-start; we'll add the
 * Supabase fetcher in P2 behind a feature flag.
 *
 * Pure (no global mutable state). Each registry is created once at boot.
 */

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Scheme, StateCode } from '../db/types.js';
import type { RegistryOpts } from './types.js';

export interface SchemeRegistry {
  all(): Scheme[];
  bySlug(slug: string): Scheme | undefined;
  active(): Scheme[];
  filterByScope(stateCode: StateCode | null): Scheme[];
}

const DEFAULT_SEED = resolve(process.cwd(), 'data/schemes-seed.json');

export async function loadRegistry(opts: RegistryOpts = {}): Promise<SchemeRegistry> {
  const seedPath = opts.seedPath ?? DEFAULT_SEED;
  const seedRaw = await readFile(seedPath, 'utf8');
  const seed = JSON.parse(seedRaw) as Scheme[];

  const overrides = opts.loadOverrides ? await opts.loadOverrides() : [];
  const merged = mergeBySlug(seed, overrides);

  return makeRegistry(merged);
}

/** Synchronous variant for tests: pass schemes directly. */
export function makeRegistry(schemes: Scheme[]): SchemeRegistry {
  const bySlugMap = new Map<string, Scheme>();
  for (const s of schemes) bySlugMap.set(s.slug, s);

  return {
    all: () => Array.from(bySlugMap.values()),
    bySlug: (slug) => bySlugMap.get(slug),
    active: () => Array.from(bySlugMap.values()),
    filterByScope: (stateCode) =>
      Array.from(bySlugMap.values()).filter((s) => {
        if (s.scope === 'central') return true;
        if (!stateCode) return false;
        return s.state_code === stateCode;
      }),
  };
}

function mergeBySlug(base: Scheme[], overrides: Scheme[]): Scheme[] {
  const m = new Map<string, Scheme>();
  for (const s of base) m.set(s.slug, s);
  for (const s of overrides) m.set(s.slug, s);   // overrides win
  return Array.from(m.values());
}
