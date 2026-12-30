#!/usr/bin/env node
/**
 * The React matrix: the kit's typecheck and suite on each React major it
 * supports as a peer (`^18.2.0 || ^19.0.0`).
 *
 *   React 18  the workspace install (`tsconfig.test.json`, `vitest.config.ts`)
 *   React 19  `test/react19`, an install of its own (react, react-dom and both
 *             `@types` at 19, RTL 16) that `tsconfig.react19.json` and
 *             `vitest.react19.config.ts` point the same sources at
 *
 *   node scripts/react-matrix.mjs            both majors
 *   node scripts/react-matrix.mjs --only 19  one major
 *
 * The React 19 install is made on first use (`npm ci`, from its lockfile).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG = join(dirname(fileURLToPath(import.meta.url)), '..');
const R19 = join(PKG, 'test', 'react19');
const i = process.argv.indexOf('--only');
const only = i > 0 ? process.argv[i + 1] : null;

const MAJORS = {
  18: [['npx', ['tsc', '-p', 'tsconfig.test.json']], ['npx', ['vitest', 'run']]],
  19: [['npx', ['tsc', '-p', 'tsconfig.react19.json']], ['npx', ['vitest', 'run', '--config', 'vitest.react19.config.ts']]],
};
if (only && !MAJORS[only]) { console.error(`react-matrix: no React ${only} in the matrix (18, 19)`); process.exit(2); }

function run(cmd, args, cwd = PKG) {
  console.log(`react-matrix: ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  return r.status ?? 1;
}

let failed = [];
for (const major of only ? [only] : Object.keys(MAJORS)) {
  if (major === '19' && !existsSync(join(R19, 'node_modules', 'react'))) {
    if (run('npm', ['ci', '--no-workspaces', '--no-audit', '--no-fund'], R19)) { failed.push('19 (install)'); continue; }
  }
  for (const [cmd, args] of MAJORS[major]) if (run(cmd, args)) { failed.push(`${major}: ${args.slice(0, 2).join(' ')}`); break; }
}
if (failed.length) { console.error(`react-matrix: failed on ${failed.join(', ')}`); process.exit(1); }
console.log(`react-matrix: green on React ${only ?? Object.keys(MAJORS).join(' and ')}`);
