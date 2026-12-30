// @vitest-environment jsdom
/**
 * Planted regression, the table is for screen readers only: the guard passes
 * on the real frame and fails on a copy with the regression planted.
 * 31. A chart shows nothing on screen to open a table (no "View as table"
 *     button, no ⋯ of the kit's own), and its table is in the figure inside
 *     a visually hidden box, with the plot kept.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChartFrame, type ChartFrameProps } from './ChartFrame';

afterEach(cleanup);

const base: Omit<ChartFrameProps, 'children' | 'table'> = { title: 'Latency', summary: { sentence: 'Latency, flat.', facts: [] } };
const plot = <div role="img" aria-label="Latency, chart" />;
const table = (id: string) => <div id={id}><table aria-label="Latency"><tbody><tr><td>1</td></tr></tbody></table></div>;

/** Guard 31: violation when any button shows (a table toggle or a menu), the table is missing or visible, or the plot is gone. */
function violates(Frame: typeof ChartFrame) {
  render(<Frame {...base} table={table}>{plot}</Frame>);
  const fig = screen.getByRole('figure', { name: 'Latency' });
  const visibleControl = within(fig).queryAllByRole('button').length > 0;
  const tables = within(fig).queryAllByRole('table', { name: 'Latency' });
  const hidden = tables.length > 0 && tables.every((t) => !!t.closest('.sr-only'));
  const plotKept = !!within(fig).queryByRole('img', { name: 'Latency, chart' });
  cleanup();
  return visibleControl || !hidden || !plotKept;
}

describe('planted: the table is for screen readers only', () => {
  it('31. real passes; a visible "View as table" button fails; a visible table fails; no table fails', () => {
    expect(violates(ChartFrame)).toBe(false);
    const toggle: typeof ChartFrame = (p) => <ChartFrame {...p} description={<button type="button">View as table</button>} />;
    expect(violates(toggle)).toBe(true);
    const shown: typeof ChartFrame = (p) => <ChartFrame {...p} description={p.table('latency-shown')} />;
    expect(violates(shown)).toBe(true);
    const none: typeof ChartFrame = (p) => <ChartFrame {...p} table={() => null} />;
    expect(violates(none)).toBe(true);
  });
});
