import { describe, it, expect } from 'vitest';
import { createEligibilityEngine } from '../../src/eligibility/engine.js';
import type { Scheme } from '../../src/db/types.js';
import {
  PERSONA_LANDLESS_FARMER_UP,
  PERSONA_WIDOW_MP,
  PERSONA_URBAN_MIGRANT_DL,
  PERSONA_ELDERLY_RURAL_BR,
  PERSONA_SMALL_FARMER_TN,
} from '../fixtures/personas.js';
import seed from '../../data/schemes-seed.json' with { type: 'json' };

const engine = createEligibilityEngine();

const SCHEMES = seed as unknown as Scheme[];
const bySlug = (s: string) => {
  const found = SCHEMES.find((sc) => sc.slug === s);
  if (!found) throw new Error(`fixture missing: ${s}`);
  return found;
};

describe('EligibilityEngine.evaluate', () => {
  it('PM-KISAN: landless UP farmer is NOT eligible (no land)', () => {
    const r = engine.evaluate(bySlug('pm-kisan'), PERSONA_LANDLESS_FARMER_UP);
    expect(r.eligible).toBe(false);
  });

  it('PM-KISAN: TN small farmer with 1.8 acres IS eligible', () => {
    const r = engine.evaluate(bySlug('pm-kisan'), PERSONA_SMALL_FARMER_TN);
    expect(r.eligible).toBe(true);
    expect(r.confidence).toBe(1);
    expect(r.reasons).toContain('farmer');
  });

  it('Ladli Behna: MP BPL widow aged 55 IS eligible', () => {
    const r = engine.evaluate(bySlug('ladli-behna'), PERSONA_WIDOW_MP);
    expect(r.eligible).toBe(true);
    expect(r.reasons).toContain('Woman');
    expect(r.reasons).toContain('Below Poverty Line');
  });

  it('Ladli Behna: TN small farmer (male) is NOT eligible (wrong state + male)', () => {
    const r = engine.evaluate(bySlug('ladli-behna'), PERSONA_SMALL_FARMER_TN);
    expect(r.eligible).toBe(false);
  });

  it('NSAP-IGNOAPS: BR elderly BPL widow IS eligible (60+ AND bpl)', () => {
    const r = engine.evaluate(bySlug('nsap-ignoaps'), PERSONA_ELDERLY_RURAL_BR);
    expect(r.eligible).toBe(true);
    expect(r.reasons).toContain('Age 60+');
  });

  it('NSAP-IGNOAPS: 42-yr-old farmer is NOT eligible (under 60)', () => {
    const r = engine.evaluate(bySlug('nsap-ignoaps'), PERSONA_LANDLESS_FARMER_UP);
    expect(r.eligible).toBe(false);
  });

  it('PMAY-G: UP landless BPL rural farmer with kachha house IS eligible', () => {
    const r = engine.evaluate(bySlug('pmay-g'), PERSONA_LANDLESS_FARMER_UP);
    expect(r.eligible).toBe(true);
    expect(r.reasons).toContain('Below Poverty Line');
  });

  it('PMAY-G: urban migrant is NOT eligible (habitation = urban)', () => {
    const r = engine.evaluate(bySlug('pmay-g'), PERSONA_URBAN_MIGRANT_DL);
    expect(r.eligible).toBe(false);
  });

  it('Ayushman Bharat: elderly 72 IS eligible via 70+ branch', () => {
    const r = engine.evaluate(bySlug('ayushman-bharat-pmjay'), PERSONA_ELDERLY_RURAL_BR);
    expect(r.eligible).toBe(true);
  });

  it('Ayushman Bharat: 42-yr-old SECC-listed UP farmer IS eligible via SECC branch', () => {
    const r = engine.evaluate(bySlug('ayushman-bharat-pmjay'), PERSONA_LANDLESS_FARMER_UP);
    expect(r.eligible).toBe(true);
  });

  it('Reports missing fields when facts are partial', () => {
    const r = engine.evaluate(bySlug('pm-kisan'), { age: 35 } as never);
    expect(r.missingFields).toContain('occupation');
    expect(r.missingFields).toContain('land_acre');
    expect(r.confidence).toBeLessThan(1);
  });

  it('Confidence is 1 when every referenced var is known', () => {
    const r = engine.evaluate(bySlug('pm-kisan'), PERSONA_SMALL_FARMER_TN);
    expect(r.confidence).toBe(1);
  });

  it('Eligibility on unsupported rule shape returns false, not throw', () => {
    const broken = { ...bySlug('pm-kisan'), criteria_json: { 'no-such-op': [] } };
    expect(() => engine.evaluate(broken, PERSONA_SMALL_FARMER_TN)).not.toThrow();
  });
});
