#!/usr/bin/env tsx
/**
 * scripts/admin.ts — operator CLI for one-off tasks.
 *
 * Usage:
 *   pnpm admin add-scheme  data/new-scheme.json
 *   pnpm admin dump-user   <user-id>
 *   pnpm admin simulate    --persona landless-widow --lang hi
 *   pnpm admin simulate-30day --user <user-id>
 */

const [cmd, ...rest] = process.argv.slice(2);

const commands: Record<string, (args: string[]) => Promise<void>> = {
  'add-scheme': async () => {
    console.log('TODO P1: implement add-scheme');
  },
  'dump-user': async () => {
    console.log('TODO P1: implement dump-user');
  },
  simulate: async () => {
    console.log('TODO P1: implement simulate');
  },
  'simulate-30day': async () => {
    console.log('TODO P3: implement simulate-30day');
  },
};

if (!cmd || !(cmd in commands)) {
  console.error('Usage: pnpm admin <command> [args...]');
  console.error('Commands:', Object.keys(commands).join(', '));
  process.exit(1);
}

await commands[cmd](rest);

export {};
