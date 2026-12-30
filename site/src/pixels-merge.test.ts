/**
 * verify:pixels forces each state on both builds' merged targets. The merge pairs previews by heading, as their
 * differences are reported: an example added in the middle of a page must not hand its targets to the preview
 * after it (alpha.3's parity-data-table "density, rules, stripes and header" did, and the "states" preview then
 * reported baseline-only targets that were never in it).
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error: site-walk.mjs is a plain script module with no declaration file
import { mergeTargets, previewKeys } from '../scripts/site-walk.mjs';

const ORDER = ['hover', 'focus-visible', 'active', 'disabled', 'open'];
const t = (path: string, ...states: string[]) => ({ path, states });

describe('verify:pixels target merge', () => {
  it('keys previews by heading, numbering repeats', () => {
    expect(previewKeys(['States', 'Try it', 'try it', 'a/b c'])).toEqual(['states', 'try-it', 'try-it#2', 'a-b-c']);
  });

  it('pairs by heading when an example is inserted mid-page', () => {
    const a = [
      { head: 'frames and heights', targets: [t('div0>div0', 'focus-visible')] },
      { head: 'states', targets: [t('div0>div1>table0', 'hover')] },
    ];
    const b = [
      { head: 'frames and heights', targets: [t('div0>div0', 'focus-visible')] },
      { head: 'density', targets: [t('div0>div0>table0>tbody3>tr0>td5>button0', 'hover', 'active')] },
      { head: 'states', targets: [t('div0>div1>table0', 'active')] },
    ];
    const [ma, mb] = mergeTargets(a, b, ORDER);
    expect(ma).toEqual([[t('div0>div0', 'focus-visible')], [t('div0>div1>table0', 'hover', 'active')]]);
    expect(mb[1]).toEqual(b[1].targets);
    expect(mb[2]).toEqual([t('div0>div1>table0', 'hover', 'active')]);
  });

  it('keeps a removed preview on its own targets and merges in state order', () => {
    const a = [{ head: 'gone', targets: [t('x0', 'open')] }, { head: 'kept', targets: [t('p0', 'active'), t('q0', 'hover')] }];
    const b = [{ head: 'kept', targets: [t('p0', 'hover'), t('r0', 'disabled')] }];
    const [ma, mb] = mergeTargets(a, b, ORDER);
    expect(ma[0]).toEqual([t('x0', 'open')]);
    expect(ma[1]).toEqual([t('p0', 'hover', 'active'), t('q0', 'hover'), t('r0', 'disabled')]);
    expect(mb[0]).toEqual(ma[1]);
  });
});
