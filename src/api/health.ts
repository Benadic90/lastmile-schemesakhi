import { Hono } from 'hono';

/**
 * GET /api/health
 * Lightweight liveness check used by Vercel, UptimeRobot, and CI smoke tests.
 * Must respond fast and without any external dependencies.
 */
export const health = new Hono().get('/', (c) =>
  c.json({
    ok: true,
    service: 'lastmile',
    version: '0.0.1',
    timestamp: new Date().toISOString(),
  }),
);
