// @vitest-environment jsdom
/**
 * Planes that must read against what they sit on. A meter's or progress bar's
 * empty track is an ink wash (`.meter-track`), never `bg-sunken`, which vanishes
 * in a sunken well; a log's console body keeps an edge in dark, where its plane
 * is about the page's own colour.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CommandBlock, KeyValue, KeyValues, LogView, Meter, Progress, StatusTag } from './index';

afterEach(cleanup);
const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');

describe('meter and progress tracks', () => {
  it('the track is an ink wash, not a surface colour', () => {
    expect(css).toMatch(/\.meter-track \{ background-color: color-mix\(in srgb, var\(--fg\) 12%, transparent\); \}/);
  });
  it.each([
    ['Meter', () => <Meter label="Seats" value={8} max={16} valueText="8 of 16" />, '[role="meter"]'],
    ['Meter with a guaranteed share', () => <Meter label="GPUs" value={6} max={8} guaranteed={4} valueText="6 of 8" />, '[role="meter"]'],
    ['Progress', () => <Progress value={0.4} label="Uploading" />, '[role="progressbar"]'],
  ] as const)('%s', (_name, ui, sel) => {
    const { container } = render(ui());
    const track = container.querySelector(sel)!;
    expect(track.className.split(' ')).toContain('meter-track');
    expect(track.className).not.toMatch(/\bbg-(sunken|neutral-bg)\b/);
  });
});

describe('the log body in dark', () => {
  it('is marked, and dark draws an inset edge on it', () => {
    const { container } = render(<LogView label="Run log" lines={[{ id: '1', ts: 0, text: 'Starting' }]} />);
    expect(container.querySelector('[role="log"]')!.hasAttribute('data-log-body')).toBe(true);
    expect(css).toMatch(/\.dark \[data-log-body\] \{ box-shadow: inset 0 0 0 1px var\(--border-strong\); \}/);
  });
});

describe('a command\'s console pane in dark', () => {
  it.each([['wrapped', true], ['one scrolling line', false]] as const)('%s: the pane is marked, and dark draws an inset edge on it', (_n, wrap) => {
    const { container } = render(<CommandBlock label="Sign in" command="acme login --org acme" wrap={wrap} />);
    const pane = container.querySelector('[data-command-console]')!;
    expect(pane.className).toMatch(/\bbg-console\b/);
    expect(css).toMatch(/\.dark \[data-command-console\] \{ box-shadow: inset 0 0 0 1px var\(--border-strong\); \}/);
  });
});

describe('a search field\'s clear', () => {
  it('is drawn in the muted ink, not the browser glyph', () => {
    expect(css).toMatch(/input\[type="search"\]::-webkit-search-cancel-button \{[^}]*appearance: none;[^}]*background-color: var\(--fg-muted\);[^}]*mask:/);
  });
});

describe('a StatusTag as a KeyValue\'s value', () => {
  it('takes the value\'s type and sits on its baseline', () => {
    const { container } = render(<KeyValues variant="grid"><KeyValue label="Status"><StatusTag state="running" /></KeyValue></KeyValues>);
    const tag = container.querySelector('[data-state]')!;
    expect(tag.parentElement!.hasAttribute('data-key-value-value')).toBe(true);
    expect(tag.className).toMatch(/items-baseline/);
    expect(tag.querySelector('[aria-hidden]')!.className).toMatch(/self-center/);
    expect(css).toMatch(/\[data-key-value-value\] > \[data-state\]:not\(\[data-inline-tag\]\) \{ font-size: inherit; line-height: inherit; \}/);
  });
});
