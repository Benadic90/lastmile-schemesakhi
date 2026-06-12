/**
 * Pino-based structured logger with request-id propagation.
 *
 * Use `log.child({ req_id })` per inbound request so every line for that
 * request can be grep'd. NEVER log raw text or PII -- only metadata.
 *
 * Sink: stdout in dev; Logtail in prod (set LOGTAIL_SOURCE_TOKEN).
 */

import pino, { type Logger } from 'pino';

const LEVEL = process.env.LOG_LEVEL ?? 'info';

export const log: Logger = pino({
  level: LEVEL,
  base: { service: 'lastmile' },
  redact: {
    paths: ['req.headers.authorization', 'req.headers["x-hub-signature-256"]', '*.token', '*.api_key'],
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => ({ level: label }),
  },
});

export function withRequestId(reqId: string): Logger {
  return log.child({ req_id: reqId });
}

let counter = 0;
export function newRequestId(): string {
  counter = (counter + 1) % 0xffffffff;
  return `${Date.now().toString(36)}-${counter.toString(36)}`;
}
