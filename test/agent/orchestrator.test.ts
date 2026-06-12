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
  return { userId: 'u1', state, profile, lang: 'en', channel: 'whatsapp' };
}

describe('IntakeOrchestrator full flow (English mock LLM)', () => {
  it('drives a UP landless BPL farmer through 8 questions to matches', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    let context = ctx('init');
    let patch: Partial<EligibilityProfile> = {};

    // init -> consent shown
    let step = await orch.step({ text: 'hi' }, context);
    expect(step.nextState).toBe('consent');
    context = ctx(step.nextState, patch);

    // accept consent
    step = await orch.step({ buttonId: 'consent_yes' }, context);
    expect(step.nextState).toBe('q_age');
    context = ctx(step.nextState, patch);

    // q_age
    step = await orch.step({ text: 'I am 42 years old' }, context);
    expect(step.nextState).toBe('q_gender');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_gender
    step = await orch.step({ text: 'male' }, context);
    expect(step.nextState).toBe('q_state');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_state
    step = await orch.step({ text: 'UP' }, context);
    expect(step.nextState).toBe('q_income');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_income
    step = await orch.step({ text: 'BPL' }, context);
    expect(step.nextState).toBe('q_caste');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_caste
    step = await orch.step({ text: 'OBC' }, context);
    expect(step.nextState).toBe('q_occupation');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_occupation
    step = await orch.step({ text: 'farmer' }, context);
    expect(step.nextState).toBe('q_marital');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_marital
    step = await orch.step({ text: 'married' }, context);
    expect(step.nextState).toBe('q_kids');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_kids
    step = await orch.step({ text: '3' }, context);
    expect(step.nextState).toBe('q_land');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // q_land  -> 0 acres (landless) -> jumps to matching
    step = await orch.step({ text: '0' }, context);
    expect(step.nextState).toBe('matching');
    patch = { ...patch, ...step.profilePatch };
    context = ctx(step.nextState, patch);

    // matching -> showing matches
    step = await orch.step({ text: '' }, context);
    expect(step.nextState).toBe('showing_matches');
    expect(step.reply.kind).toBe('matches');
    if (step.reply.kind !== 'matches') throw new Error('expected matches');
    const slugs = step.reply.matches.map((r) => r.scheme.slug);
    expect(slugs.length).toBeGreaterThan(0);
    expect(slugs).not.toContain('pm-kisan');           // no land
  });

  it('STOP at any point erases', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    const step = await orch.step({ text: 'STOP' }, ctx('q_state', { age: 30 }));
    expect(step.nextState).toBe('done');
    expect(step.audit?.action).toBe('consent.revoked');
  });

  it('Rejects consent gracefully', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    const step = await orch.step({ buttonId: 'consent_no' }, ctx('consent'));
    expect(step.nextState).toBe('done');
    expect(step.audit?.action).toBe('consent.declined');
  });

  it('Asks again when confidence is low', async () => {
    const orch = createIntakeOrchestrator(llm, matcher);
    const step = await orch.step({ text: 'xyzzy' }, ctx('q_state'));
    expect(step.nextState).toBe('q_state');
  });
});
