/**
 * Thin wrapper around json-logic-js.
 *
 * Why we don't import json-logic-js directly: we want one place to register
 * custom ops (e.g. `pct_of`) and one place to swap the implementation
 * (e.g. for an audit-friendly tracer) without rewriting every call site.
 *
 * The library is small (~3 KB) and battle-tested. It evaluates a JSON tree
 * like { "and": [{ ">=": [{ "var": "age" }, 60] }, ... ] } against a data
 * dictionary and returns a boolean (or scalar). Pure function -- safe to call
 * from anywhere.
 */

import jsonLogic from 'json-logic-js';

type JsonLogicRule = unknown;

/**
 * Evaluate a JSON-Logic rule against the data dictionary.
 * Returns whatever the rule resolves to -- normally boolean, possibly number/string.
 */
export function evaluate(rule: JsonLogicRule, data: Record<string, unknown>): unknown {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return jsonLogic.apply(rule as any, data);
}

/**
 * Walk the rule tree and collect every `var` reference. Used to compute
 * "which inputs is this rule sensitive to?" so the orchestrator can ask
 * follow-up questions for missing facts.
 */
export function collectVars(rule: JsonLogicRule): Set<string> {
  const out = new Set<string>();
  walk(rule, out);
  return out;
}

function walk(node: unknown, out: Set<string>): void {
  if (node === null || node === undefined) return;
  if (typeof node !== 'object') return;

  if (Array.isArray(node)) {
    for (const child of node) walk(child, out);
    return;
  }

  const obj = node as Record<string, unknown>;
  for (const op of Object.keys(obj)) {
    if (op === 'var') {
      const arg = obj.var;
      if (typeof arg === 'string') out.add(arg);
      else if (Array.isArray(arg) && typeof arg[0] === 'string') out.add(arg[0] as string);
    } else {
      walk(obj[op], out);
    }
  }
}

/**
 * Are all the required vars present (not undefined) in the facts dictionary?
 */
export function missingVars(rule: JsonLogicRule, facts: Record<string, unknown>): string[] {
  const needed = collectVars(rule);
  const missing: string[] = [];
  for (const v of needed) {
    const path = v.split('.');
    let cursor: unknown = facts;
    for (const seg of path) {
      if (cursor && typeof cursor === 'object' && seg in (cursor as Record<string, unknown>)) {
        cursor = (cursor as Record<string, unknown>)[seg];
      } else {
        cursor = undefined;
        break;
      }
    }
    if (cursor === undefined || cursor === null) missing.push(v);
  }
  return missing;
}
