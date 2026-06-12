import { describe, it, expect } from 'vitest';
import { health } from '../src/api/health.js';

describe('GET /api/health', () => {
  it('returns ok: true', async () => {
    const res = await health.request('/');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe('lastmile');
  });
});
