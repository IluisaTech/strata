// @vitest-environment jsdom
/**
 * HeatOverlay and EffectInterval: the words carry the result, the table is
 * one press away, and neither fails an accessibility check.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HeatOverlay, regionName } from './HeatOverlay';
import { EffectInterval, intervalVerdict, signedPercent } from './EffectInterval';
import { axeCheck } from './testing';

afterEach(cleanup);

const GRID = [
  [2, 0, 1],
  [0, 40, 3],
  [0, 4, 0],
];

describe('HeatOverlay', () => {
  it('says the total and the busiest region, and draws only counted cells', () => {
    const { container } = render(<HeatOverlay label="Clicks on the hero" grid={GRID}><div style={{ height: 120 }}>Hero</div></HeatOverlay>);
    expect(screen.getByText('Clicks on the hero: 50 in all; the busiest region is the middle, with 40.')).toBeTruthy();
    expect(container.querySelectorAll('[data-heat-overlay] rect')).toHaveLength(5);
    expect(container.querySelector('[data-heat-overlay]')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('names a finer grid’s busiest cell by row and column in the sentence', () => {
    const fine = Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => (r === 1 && c === 2 ? 9 : 0)));
    render(<HeatOverlay label="Clicks" grid={fine}><div>Hero</div></HeatOverlay>);
    expect(screen.getByText('Clicks: 9 in all; the busiest region is row 2, column 3, with 9.')).toBeTruthy();
  });

  it('switches to a table of regions, busiest first, with shares', () => {
    render(<HeatOverlay label="Clicks" grid={GRID}><div>Hero</div></HeatOverlay>);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    const rows = screen.getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(rows).toEqual(['Middle4080%', 'Bottom centre48%', 'Middle right36%', 'Top left24%', 'Top right12%']);
    expect(screen.getByRole('button', { name: 'Table' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('names cells on a finer grid by row and column, and handles no clicks', () => {
    expect(regionName(4, 6, 8, 8)).toBe('Row 5, column 7');
    render(<HeatOverlay label="Clicks" grid={[[0, 0]]} defaultView="table"><div>x</div></HeatOverlay>);
    expect(screen.getByText('Clicks: none yet.')).toBeTruthy();
    expect(screen.getByText('None yet.')).toBeTruthy();
  });

  it('passes the accessibility check in both views', async () => {
    const { container } = render(<HeatOverlay label="Clicks" grid={GRID}><div>Hero</div></HeatOverlay>);
    expect(await axeCheck(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('EffectInterval', () => {
  it('writes the estimate, the interval and where it sits against no change', () => {
    const { container } = render(<EffectInterval label="B vs A, start rate" estimate={0.032} low={-0.005} high={0.069} />);
    expect(screen.getByText('+3.2%, 95% interval −0.5% to +6.9%; the interval includes no change.')).toBeTruthy();
    expect(container.querySelector('figure')!.getAttribute('data-verdict')).toBe('includes');
    expect(container.querySelector('[data-zero]')).toBeTruthy();
  });

  it('classifies an interval clear of zero either way', () => {
    expect(intervalVerdict(0.01, 0.05)).toBe('above');
    expect(intervalVerdict(-0.05, -0.01)).toBe('below');
    expect(signedPercent(-0.0123)).toBe('−1.2%');
    expect(signedPercent(0)).toBe('0%');
  });

  it('passes the accessibility check', async () => {
    const { container } = render(<EffectInterval label="B vs A" estimate={0.04} low={0.01} high={0.07} level={0.9} />);
    expect(screen.getByRole('figure', { name: 'B vs A' })).toBeTruthy();
    expect(await axeCheck(container)).toEqual([]);
  });
});
