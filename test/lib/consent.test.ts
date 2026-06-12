import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryConsentStore, isRevocationCommand, CONSENT_TEXT } from '../../src/lib/consent.js';

const store = new InMemoryConsentStore();

beforeEach(() => store.clear());

describe('Consent', () => {
  it('records acceptance and reports has()=true', async () => {
    await store.record({
      userId: 'u1',
      lang: 'hi',
      purpose: 'scheme_matching',
      textShown: CONSENT_TEXT.hi!,
    });
    expect(await store.has('u1', 'scheme_matching')).toBe(true);
  });

  it('revoke flips has()=false', async () => {
    await store.record({ userId: 'u1', lang: 'en', purpose: 'scheme_matching', textShown: 'x' });
    await store.revoke('u1');
    expect(await store.has('u1', 'scheme_matching')).toBe(false);
  });

  it('detects STOP/ROKO/रोको across languages', () => {
    expect(isRevocationCommand('STOP')).toBe(true);
    expect(isRevocationCommand('roko')).toBe(true);
    expect(isRevocationCommand('रोको')).toBe(true);
    expect(isRevocationCommand('hello')).toBe(false);
  });
});
