/**
 * Append-only audit emitter.
 *
 * In dev: writes to console + an in-memory ring buffer (testable).
 * In prod: writes to the Supabase `audit_event` table.
 *
 * Every state-changing action MUST emit an event with (actor, action, entity, before, after).
 */

import type { AuditActor, AuditEvent } from '../db/types.js';
import { log } from './logger.js';

export interface AuditSink {
  emit(event: AuditEventInput): Promise<void>;
}

export interface AuditEventInput {
  actor: AuditActor;
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}

/** In-memory sink used in tests and as the dev default. */
export class InMemoryAuditSink implements AuditSink {
  private buf: AuditEvent[] = [];

  async emit(e: AuditEventInput): Promise<void> {
    const event: AuditEvent = {
      actor: e.actor,
      actor_id: e.actorId ?? null,
      action: e.action,
      entity: e.entity,
      entity_id: e.entityId ?? null,
      before_json: e.before ?? null,
      after_json: e.after ?? null,
      created_at: new Date().toISOString(),
    };
    this.buf.push(event);
    log.info({ audit: { action: e.action, entity: e.entity } }, 'audit');
  }

  /** Test helper. */
  events(): AuditEvent[] {
    return [...this.buf];
  }

  /** Test helper. */
  clear(): void {
    this.buf.length = 0;
  }
}

/** Singleton default sink used by `audit.emit(...)`. */
let defaultSink: AuditSink = new InMemoryAuditSink();

export function setAuditSink(sink: AuditSink): void {
  defaultSink = sink;
}

export const audit = {
  emit(e: AuditEventInput): Promise<void> {
    return defaultSink.emit(e);
  },
};
