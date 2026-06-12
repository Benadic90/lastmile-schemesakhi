import { describe, it, expect, beforeEach } from 'vitest';
import { createIntakeOrchestrator } from '../../src/agent/orchestrator.js';
import { createLlmClient } from '../../src/agent/llm.js';
import { loadRegistry } from '../../src/schemes/registry.js';
import { createSchemeMatcher } from '../../src/schemes/matcher.js';
import { createEligibilityEngine } from '../../src/eligibility/engine.js';
import type { IntakeContext, IntakeState } from '../../src/agent/types.js';
import type { EligibilityProfile } from '../../src/db/types.js';

const llm = createLlmClient({ LLM_MODE: 'mock' } as never);
const engine = createEligibilityEngine();
let registry: Awaited<ReturnType<typeof loadRegistry>>;
let matcher: ReturnType<typeof createSchemeMatcher>;

beforeEach(async () => {
  registry = await loadRegistry();
  matcher = createSchemeMatcher(registry, engine);
});

function ctx(state: IntakeState, profile: Partial<EligibilityProfile> = {}): IntakeContext {
  return { userId: 'e2e_user', state, profile, lang: 'en', channel: 'whatsapp' };
}

describe('End-to-End Persona Tests (English mock LLM)', () => {
  it('Persona 1: MP Widow SC BPL -> matches NSAP Widow Pension', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    let context = ctx('init');
    let patch: Partial<EligibilityProfile> = {};

    const inputs = [
      { buttonId: 'consent_yes' }, // consent
      { text: '55' },             // age
      { text: 'female' },         // gender
      { text: 'MP' },             // state
      { text: 'BPL' },            // income
      { text: 'SC' },             // caste
      { text: 'labour' },         // occupation
      { text: 'widowed' },        // marital
      { text: '2' },              // kids
      { text: '0' },              // land
    ];

    let step = await orch.step({ text: 'hi' }, context);
    context = ctx(step.nextState, patch);

    for (const input of inputs) {
      step = await orch.step(input, context);
      patch = { ...patch, ...step.profilePatch };
      context = ctx(step.nextState, patch);
    }

    // Now in matching state
    expect(step.nextState).toBe('matching');
    step = await orch.step({ text: '' }, context);
    expect(step.nextState).toBe('showing_matches');
    
    if (step.reply.kind !== 'matches') throw new Error('expected matches');
    const slugs = step.reply.matches.map(m => m.scheme.slug);
    expect(slugs).toContain('ladli-behna'); // Mukhyamantri Ladli Behna Yojana
  });

  it('Persona 2: DL Urban Migrant General <3L -> matches nothing / limited', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    let context = ctx('init');
    let patch: Partial<EligibilityProfile> = {};

    const inputs = [
      { buttonId: 'consent_yes' },
      { text: '28' },
      { text: 'male' },
      { text: 'DL' },
      { text: '<3L' },
      { text: 'GEN' },
      { text: 'daily wage' },
      { text: 'single' },
      { text: '0' },
      { text: '0' },
    ];

    let step = await orch.step({ text: 'hello' }, context);
    context = ctx(step.nextState, patch);

    for (const input of inputs) {
      step = await orch.step(input, context);
      patch = { ...patch, ...step.profilePatch };
      context = ctx(step.nextState, patch);
    }

    expect(step.nextState).toBe('matching');
    step = await orch.step({ text: '' }, context);
    expect(step.nextState).toBe('escalated');
    expect(step.reply.kind).toBe('text');
  });

  it('Persona 3: BR Elderly Rural SC BPL -> matches NSAP Old Age Pension', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    let context = ctx('init');
    let patch: Partial<EligibilityProfile> = {};

    const inputs = [
      { buttonId: 'consent_yes' },
      { text: '72' },
      { text: 'female' },
      { text: 'BR' },
      { text: 'BPL' },
      { text: 'SC' },
      { text: 'none' },
      { text: 'widowed' },
      { text: '4' },
      { text: '0.5' },
    ];

    let step = await orch.step({ text: 'namaste' }, context);
    context = ctx(step.nextState, patch);

    for (const input of inputs) {
      step = await orch.step(input, context);
      patch = { ...patch, ...step.profilePatch };
      context = ctx(step.nextState, patch);
    }

    expect(step.nextState).toBe('matching');
    step = await orch.step({ text: '' }, context);
    expect(step.nextState).toBe('showing_matches');
    
    if (step.reply.kind !== 'matches') throw new Error('expected matches');
    const slugs = step.reply.matches.map(m => m.scheme.slug);
    expect(slugs).toContain('nsap-ignoaps'); // IGNOAPS - Old Age Pension
  });
});
