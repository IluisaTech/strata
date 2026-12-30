// @vitest-environment jsdom
/**
 * Guards for the date family, each run once against a planted regression to
 * show it can fail:
 *  - the grid keeps exactly one Tab stop (roving tabindex);
 *  - an unavailable day is never picked by Enter;
 *  - the family's markup is plain CSS (`s-date*`, `s-cal*`), never a utility class;
 *  - the main barrel does not reach React Aria (the date family is a lazy entry);
 *  - a period whose end is before its start is never accepted (slice 2);
 *  - the preset that matches the period is the selected one, and presets count
 *    "today" in the field's zone (slice 2);
 *  - `TimeRangePicker`'s From field is described by the instant it resolves to,
 *    and Escape closes its panel without applying;
 *  - the TimeRangePicker trigger's name starts with the words it shows (label in name);
 *  - every date and time segment is at least a 24px target;
 *  - a 24-hour clock pads its hour (en-GB midnight is 00:00).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReactElement } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = resolve(HERE, '..');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T12:00:00'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetModules(); vi.doUnmock('@react-stately/calendar'); vi.doUnmock('./rangeRules'); vi.doUnmock('./RangeCalendar'); vi.doUnmock('./timeRange'); vi.doUnmock('../Popover'); vi.doUnmock('./segments'); });

/** The grid's Tab stops: exactly one is the contract. */
function tabStops(root: ParentNode): string[] {
  return Array.from(root.querySelectorAll('.s-cal-grid [tabindex="0"]')).map((e) => e.getAttribute('data-date') ?? '?');
}

describe('one Tab stop in the grid', () => {
  it('holds after moving', async () => {
    const { Calendar } = await import('./Calendar');
    const { container } = render(<Calendar aria-label="Due" autoFocus />);
    expect(tabStops(container)).toEqual(['2026-12-16']);
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{PageDown}');
    expect(tabStops(container)).toEqual(['2027-01-24']);
  });

  it('the check fails on a planted second stop', async () => {
    const { Calendar } = await import('./Calendar');
    const { container } = render(<Calendar aria-label="Due" autoFocus />);
    act(() => { container.querySelector('[data-date="2026-12-01"]')!.setAttribute('tabindex', '0'); });
    expect(tabStops(container)).not.toHaveLength(1);
  });
});

/** Enter on the unavailable day: the check is that nothing is picked. */
async function enterOnUnavailable(ui: (C: typeof import('./Calendar').Calendar, onChange: (iso: string) => void) => ReactElement) {
  const { Calendar } = await import('./Calendar');
  const onChange = vi.fn();
  render(ui(Calendar, onChange));
  await userEvent.keyboard('{ArrowRight}{Enter}');
  return onChange;
}

describe('an unavailable day is never picked', () => {
  const ui = (C: typeof import('./Calendar').Calendar, onChange: (iso: string) => void) => (
    <C aria-label="Due" autoFocus isDateUnavailable={(iso) => iso === '2026-12-17'} onChange={onChange} />
  );

  it('holds', async () => {
    expect(await enterOnUnavailable(ui)).not.toHaveBeenCalled();
  });

  it('the check fails on a planted calendar that drops the predicate on its way to the state', async () => {
    vi.resetModules();
    vi.doMock('@react-stately/calendar', async (orig) => {
      const real = await orig<typeof import('@react-stately/calendar')>();
      return { ...real, useCalendarState: (p: Parameters<typeof real.useCalendarState>[0]) => real.useCalendarState({ ...p, isDateUnavailable: undefined }) };
    });
    expect(await enterOnUnavailable(ui)).toHaveBeenCalledWith('2026-12-17');
  });
});

/** Class names the family's sources write, from `className="…"` and `className={\`…\`}` literals. */
function classTokens(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`)/g)) {
    out.push(...(m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean));
  }
  for (const m of src.matchAll(/panelClassName="([^"]*)"/g)) out.push(...m[1].split(/\s+/).filter(Boolean));
  return out;
}
const foreign = (tokens: string[]) => tokens.filter((t) => !/^s-(date|cal|evcal|freebusy|timeline|sched)(-[a-z]+)*$/.test(t));

describe('plain CSS, born without utilities', () => {
  const sources = readdirSync(HERE).filter((f) => /\.tsx$/.test(f) && !/\.test\.tsx$/.test(f));

  // The schedule views (EventCalendar, FreeBusyStrip, TimelineRows) are the same family: s-evcal, s-freebusy,
  // s-timeline, s-sched, ruled in schedule.css.
  it('every class in the markup is an s-date or s-cal class (or a schedule view\'s)', () => {
    expect(sources.length).toBeGreaterThan(1);
    for (const f of sources) expect(foreign(classTokens(readFileSync(join(HERE, f), 'utf8'))), f).toEqual([]);
  });

  it('every class the markup uses has a rule in datetime.css, and every rule is the family\'s', () => {
    const css = readFileSync(join(HERE, 'datetime.css'), 'utf8') + readFileSync(join(HERE, 'schedule.css'), 'utf8');
    const ruled = new Set(Array.from(css.matchAll(/\.(s-[a-z-]+)/g), (m) => m[1]));
    const used = new Set(sources.flatMap((f) => classTokens(readFileSync(join(HERE, f), 'utf8'))));
    expect([...used].filter((c) => !ruled.has(c))).toEqual([]);
    expect([...ruled].filter((c) => foreign([c]).length)).toEqual([]);
  });

  it('the check fails on a planted utility class', () => {
    // Assembled at run time so the stylesheet's content scan never sees a utility in this file.
    const planted = ['p', 'x-2'].join('') + ' ' + ['text', 'sm'].join('-');
    expect(foreign(classTokens(`<div className="s-date ${planted}" />`))).toEqual([planted.split(' ')[0], planted.split(' ')[1]]);
  });
});

/** Every module the main barrel reaches, by walking its relative imports. */
function barrelGraph(entry: string): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      const spec = m[1] ?? m[2];
      if (!spec.startsWith('.')) { packages.add(spec); continue; }
      const base = resolve(dirname(file), spec);
      const hit = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find((p) => { try { return readFileSync(p) && true; } catch { return false; } });
      if (hit) visit(hit);
    }
  };
  visit(entry);
  return { files, packages };
}
// The date stack. `@internationalized/number` (NumberInput's formatter, main barrel) is not part of it.
const DATE_PACKAGES = /^(@react-aria\/|@react-stately\/|@internationalized\/date|react-aria|react-stately)/;

describe('the date family is a lazy entry', () => {
  it('the main barrel reaches no React Aria package and no datetime module', () => {
    const { files, packages } = barrelGraph(join(KIT, 'index.ts'));
    expect([...packages].filter((p) => DATE_PACKAGES.test(p))).toEqual([]);
    expect([...files].filter((f) => f.includes(`${'/'}datetime${'/'}`))).toEqual([]);
  });

  it('the check fails on a planted barrel that re-exports the family', () => {
    const { packages } = barrelGraph(join(HERE, 'index.ts'));
    expect([...packages].filter((p) => DATE_PACKAGES.test(p)).length).toBeGreaterThan(0);
  });
});

/** A reversed period: the field must say so and the form must refuse it. */
async function reversedAccepted(): Promise<boolean> {
  const { DateRangeInput } = await import('./DateRangeInput');
  render(<form><DateRangeInput aria-label="Period" name="period" defaultValue={{ start: '2026-12-10', end: '2026-12-01' }} /></form>);
  const input = document.querySelector<HTMLInputElement>('input[name="period"]')!;
  return input.validationMessage === '' && !document.querySelector('[role="alert"]');
}

describe('a period that ends before it starts is never accepted', () => {
  it('holds', async () => {
    expect(await reversedAccepted()).toBe(false);
  });

  it('the check fails on planted rules that drop the order check', async () => {
    vi.resetModules();
    vi.doMock('./rangeRules', async (orig) => {
      const real = await orig<typeof import('./rangeRules')>();
      return { ...real, rangeRules: (r: Parameters<typeof real.rangeRules>[0]) => (r.end && r.end < r.start ? { message: '', when: null } : real.rangeRules(r)) };
    });
    expect(await reversedAccepted()).toBe(true);
  });
});

/** The labels of the selected presets for a period, with the popover open. */
async function selectedPresets(value: { start: string; end: string }, timeZone?: string): Promise<string[]> {
  const { DateRangeInput } = await import('./DateRangeInput');
  render(<DateRangeInput aria-label="Period" presets="past" defaultValue={value} timeZone={timeZone} />);
  await userEvent.click(document.querySelector<HTMLElement>('button[aria-label="Choose dates"]')!);
  return Array.from(document.querySelectorAll('[role="option"][aria-selected="true"]')).map((o) => o.firstChild?.textContent ?? '');
}

describe('the preset that matches the period is selected', () => {
  it('holds', async () => {
    expect(await selectedPresets({ start: '2026-12-10', end: '2026-12-16' })).toEqual(['Last 7 days']);
  });

  it('the check fails on a planted preset resolver that is a day off', async () => {
    vi.resetModules();
    vi.doMock('./rangeRules', async (orig) => {
      const real = await orig<typeof import('./rangeRules')>();
      return { ...real, resolvePreset: (p: Parameters<typeof real.resolvePreset>[0], today: string) => real.resolvePreset(p, today === '2026-12-16' ? '2026-12-15' : today) };
    });
    expect(await selectedPresets({ start: '2026-12-10', end: '2026-12-16' })).toEqual([]);
  });
});

describe('presets count today in the field\'s zone', () => {
  // 23:30 UTC on 16 December is already 17 December in Kiritimati (UTC+14).
  const late = () => vi.setSystemTime(new Date('2026-12-16T23:30:00Z'));

  it('holds', async () => {
    late();
    expect(await selectedPresets({ start: '2026-12-17', end: '2026-12-17' }, 'Pacific/Kiritimati')).toEqual(['Today']);
  });

  it('the check fails on a planted today that ignores the zone', async () => {
    late();
    vi.resetModules();
    vi.doMock('./RangeCalendar', async (orig) => {
      const real = await orig<typeof import('./RangeCalendar')>();
      return { ...real, todayIso: () => real.todayIso('UTC') };
    });
    expect(await selectedPresets({ start: '2026-12-17', end: '2026-12-17' }, 'Pacific/Kiritimati')).toEqual([]);
  });
});

/** The text From's description reads in the open panel (Last 1 hour in UTC, now 12:00). */
async function fromDescription() {
  const { TimeRangePicker } = await import('./TimeRangePicker');
  const { getByRole } = render(<TimeRangePicker value={{ from: 'now-1h', to: 'now' }} onChange={() => {}} zone="UTC" locale="en-GB" />);
  await userEvent.click(getByRole('button', { description: 'Time range' }));
  const from = getByRole('textbox', { name: 'From' });
  return (from.getAttribute('aria-describedby') ?? '').split(' ').map((i) => document.getElementById(i)?.textContent ?? '').join(' | ');
}
const RESOLVED = /From: 16 Dec 2026, 11:00 UTC/;

describe('TimeRangePicker\'s From is described by its resolved instant', () => {
  it('holds', async () => {
    vi.setSystemTime(new Date('2026-12-16T12:00:00Z'));
    expect(await fromDescription()).toMatch(RESOLVED);
  });

  it('the check fails on a planted panel that loses the instant from the description', async () => {
    vi.setSystemTime(new Date('2026-12-16T12:00:00Z'));
    vi.resetModules();
    vi.doMock('./timeRange', async (orig) => {
      const real = await orig<typeof import('./timeRange')>();
      return { ...real, formatInstant: () => '' };
    });
    expect(await fromDescription()).not.toMatch(RESOLVED);
  });
});

/** Types now-6h into From and presses Escape: what was applied. */
async function escapeAfterTyping() {
  const { TimeRangePicker } = await import('./TimeRangePicker');
  const onChange = vi.fn();
  const { getByRole } = render(<TimeRangePicker value={{ from: 'now-1h', to: 'now' }} onChange={onChange} zone="UTC" />);
  await userEvent.click(getByRole('button', { description: 'Time range' }));
  const from = getByRole('textbox', { name: 'From' });
  await userEvent.clear(from);
  await userEvent.type(from, 'now-6h{Escape}');
  return onChange;
}

describe('Escape closes TimeRangePicker\'s panel without applying', () => {
  it('holds', async () => {
    expect(await escapeAfterTyping()).not.toHaveBeenCalled();
  });

  it('the check fails on a planted popover whose Escape applies first', async () => {
    vi.resetModules();
    vi.doMock('../Popover', async (orig) => {
      const real = await orig<typeof import('../Popover')>();
      const Planted = (p: Parameters<typeof real.Popover>[0]) => real.Popover({
        ...p,
        children: (close) => (
          <div onKeyDownCapture={(e) => {
            if (e.key === 'Escape') Array.from(e.currentTarget.querySelectorAll('button')).find((b) => b.textContent === 'Apply time range')?.click();
          }}
          >
            {p.children(close)}
          </div>
        ),
      });
      return { ...real, Popover: Planted };
    });
    expect(await escapeAfterTyping()).toHaveBeenCalledWith({ from: 'now-6h', to: 'now' });
  });
});

async function triggerNameProblems(plant?: (b: HTMLElement) => void): Promise<string[]> {
  const { TimeRangePicker } = await import('./TimeRangePicker');
  const { labelInNameMismatches } = await import('../testing');
  const out: string[] = [];
  for (const zone of ['browser', 'UTC', 'Europe/Madrid'] as const) {
    const { container, getByRole } = render(<TimeRangePicker value={{ from: 'now-1h', to: 'now' }} onChange={() => {}} zone={zone} locale="en-GB" />);
    const b = getByRole('button', { description: 'Time range' });
    plant?.(b);
    out.push(...labelInNameMismatches(container, { startsWith: true }));
    // The text as written, the way axe reads it: inline spans are not separated for free.
    const said = Array.from(b.childNodes).filter((n) => !(n instanceof Element && n.getAttribute('aria-hidden') === 'true')).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!(b.getAttribute('aria-label') ?? '').toLowerCase().startsWith(said)) out.push(`"${said}" does not start the name`);
    cleanup();
  }
  return out;
}

describe('the TimeRangePicker trigger name starts with the words it shows', () => {
  it('holds', async () => {
    expect(await triggerNameProblems()).toEqual([]);
  });
  it('the check fails on a planted trigger whose words and zone run together', async () => {
    const problems = await triggerNameProblems((b) => Array.from(b.childNodes).forEach((n) => { if (n.nodeType === 3) n.remove(); }));
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/hourutc|houreurope|hour[a-z]/);
  });
  it('the check fails on a planted "Time range: …" name', async () => {
    expect(await triggerNameProblems((b) => b.setAttribute('aria-label', `Time range: ${b.getAttribute('aria-label')}`))).toHaveLength(6); // both checks, three zones
  });
});

/** The `.s-date-seg` rule's declared minimum target, in px (16px rem). */
function segTarget(css: string): { inline: number; block: number } {
  const rule = /\.s-date-seg\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  const px = (prop: string) => {
    const m = new RegExp(`(?:^|;|\\s)${prop}:\\s*([\\d.]+)(rem|px)`).exec(rule);
    return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : 0;
  };
  return { inline: px('min-inline-size'), block: px('min-block-size') };
}

describe('every date and time segment is at least a 24px target', () => {
  const css = readFileSync(join(HERE, 'datetime.css'), 'utf8');
  it('holds', () => {
    const t = segTarget(css);
    expect(t.inline).toBeGreaterThanOrEqual(24);
    expect(t.block).toBeGreaterThanOrEqual(24);
    // The field keeps its 2rem height, the kit Input's.
    expect(/\.s-date-field\s*\{[^}]*\sheight:\s*2rem/.test(css)).toBe(true);
  });
  it('the check fails on a planted rule without the minimum', () => {
    const t = segTarget(css.replace(/min-block-size:\s*1\.5rem;/, ''));
    expect(t.block).toBeLessThan(24);
  });
});

/**
 * Why a squeezed field read "16 2026": each segment shrank to its 24px floor and the year ran over the slashes and
 * the month. The contract: no segment, literal, zone or button shrinks; the segments' box scrolls instead (a
 * native input's way). Returns what breaks it.
 */
function squeezeProblems(css: string): string[] {
  const rule = (sel: string) => new RegExp(`${sel.replace(/[.-]/g, (c) => `\\${c}`)}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  const out: string[] = [];
  for (const sel of ['.s-date-seg', '.s-date-literal', '.s-date-zone', '.s-date-button']) if (!/(?:^|[;\s])flex:\s*none/.test(rule(sel))) out.push(`${sel} can shrink`);
  const box = rule('.s-date-segments');
  if (!/min-width:\s*0/.test(box) || !/overflow-x:\s*auto/.test(box)) out.push('.s-date-segments does not scroll its overflow');
  return out;
}

describe('a field narrower than its value never overlaps its segments', () => {
  const css = readFileSync(join(HERE, 'datetime.css'), 'utf8');
  it('holds', () => {
    expect(squeezeProblems(css)).toEqual([]);
  });
  it('the check fails on a planted shrinking segment and a clipped box', () => {
    expect(squeezeProblems(css.replace(/(\.s-date-seg\s*\{[^}]*?)flex:\s*none;/, '$1').replace(/overflow-x:\s*auto;/, ''))).toEqual([
      '.s-date-seg can shrink', '.s-date-segments does not scroll its overflow',
    ]);
  });
  it('a date-time field draws every segment in order, the month first', async () => {
    const { DateInput } = await import('./DateInput');
    const { container } = render(<DateInput aria-label="Starts" locale="en-US" granularity="minute" timeZone="America/New_York" value="2026-11-16T10:00:00-05:00[America/New_York]" onChange={() => {}} />);
    expect([...container.querySelectorAll('[data-segment]')].map((e) => `${e.getAttribute('data-segment')}=${e.textContent}`))
      .toEqual(['month=11', 'day=16', 'year=2026', 'hour=10', 'minute=00', 'dayPeriod=AM']);
    expect(container.querySelector('.s-date-segments')?.contains(container.querySelector('.s-date-zone'))).toBe(false);
  });
});

async function midnightHour(): Promise<string> {
  const { TimeInput } = await import('./TimeInput');
  const { container } = render(<TimeInput aria-label="Opens" locale="en-GB" value="00:00" onChange={() => {}} />);
  return container.querySelector('[data-segment="hour"]')?.textContent ?? '';
}

describe('a 24-hour clock pads its hour', () => {
  it('holds', async () => {
    expect(await midnightHour()).toBe('00');
  });
  it('the check fails on a planted segment that shows the raw hour', async () => {
    vi.resetModules();
    vi.doMock('./segments', async (orig) => {
      const real = await orig<typeof import('./segments')>();
      const Planted = (p: Parameters<typeof real.Segment>[0]) => real.Segment({ ...p, segment: { ...p.segment, isPlaceholder: p.segment.isPlaceholder || p.segment.type === 'hour' } });
      return { ...real, Segment: Planted };
    });
    expect(await midnightHour()).toBe('0');
  });
});
