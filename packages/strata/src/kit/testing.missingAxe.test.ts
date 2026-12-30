// @vitest-environment jsdom
/**
 * `axeCheck` without its optional peer: the error names the package and the
 * command that installs it, not a bare module-resolution failure.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('axe-core', () => { throw new Error("Cannot find package 'axe-core'"); });

describe('axeCheck without axe-core installed', () => {
  it('throws an error that names the install command', async () => {
    const { axeCheck } = await import('./testing');
    await expect(axeCheck(document.body)).rejects.toThrow('npm i -D axe-core');
  });
});
