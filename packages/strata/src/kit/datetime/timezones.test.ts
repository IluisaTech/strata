/**
 * Runs `timezones.child.test.tsx` once per zone, each in its own process with
 * `TZ` set (a worker thread cannot change its zone, and React Aria caches the
 * zone at first use), and fails with the child's output when a zone fails.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = resolve(HERE, '../../..');
const ZONES = ['UTC', 'America/Los_Angeles', 'Asia/Kolkata', 'Australia/Lord_Howe', 'Europe/Madrid'];

describe('a day is the same day, and a time the same instant, in every zone', () => {
  it.each(ZONES)('%s', (zone) => {
    const vitest = join(dirname(createRequire(import.meta.url).resolve('vitest/package.json')), 'vitest.mjs');
    const child = spawnSync(process.execPath, [vitest, 'run', relative(PKG, join(HERE, 'timezones.child.test.tsx')), '--reporter=dot'], {
      cwd: PKG,
      env: { ...process.env, TZ: zone, STRATA_TZ_CHILD: zone },
      encoding: 'utf8',
      timeout: 120_000,
    });
    const out = `${child.stdout}\n${child.stderr}`;
    expect(child.status, out).toBe(0);
    expect(out).toMatch(/3 passed/);
  }, 150_000);
});
