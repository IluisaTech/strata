// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { destroyAll, mk } from '../../testutil/richEngine';
import { dateWords, findDates, findTimes, recognizerContext, recognizers, runRecognizer, type Recognizer } from '../recognizers';
import type { EngineRecognizer } from './recognize';

afterEach(destroyAll);

// Wednesday 4 November 2026, mid-afternoon in London.
const ctx = recognizerContext({ now: new Date('2026-11-04T15:00:00Z'), timeZone: 'Europe/London', locale: 'en-GB' });
const values = (text: string) => findDates(text, ctx).map((m) => [text.slice(m.from, m.to), m.value]);

describe('dates', () => {
  it('resolve against now, in the viewer’s zone', () => {
    expect(values('Ship Friday, review next Tuesday, demo this Friday')).toEqual([
      ['Friday', '2026-11-06'], ['next Tuesday', '2026-11-10'], ['this Friday', '2026-11-06'],
    ]);
    expect(values('Wednesday today tomorrow yesterday')).toEqual([
      ['Wednesday', '2026-11-04'], ['today', '2026-11-04'], ['tomorrow', '2026-11-05'], ['yesterday', '2026-11-03'],
    ]);
    expect(values('7 Nov, Nov 7th, 7 November 2027, November 7, 2027 and 2026-11-07')).toEqual([
      ['7 Nov', '2026-11-07'], ['Nov 7th', '2026-11-07'], ['7 November 2027', '2027-11-07'], ['November 7, 2027', '2027-11-07'], ['2026-11-07', '2026-11-07'],
    ]);
    // A day long past with no year is next year's; one recently past stays this year's.
    expect(values('3 Jan and 20 Oct')).toEqual([['3 Jan', '2027-01-03'], ['20 Oct', '2026-10-20']]);
    // Not dates.
    expect(values('Feb 30, 2026-13-01, Mayday, fridays')).toEqual([]);
  });
  it('a recurrence is not a day: "every Monday" is left alone, a plain Monday beside it is not', () => {
    expect(values('Finance reconciles every Monday, each Friday and every other Tuesday')).toEqual([]);
    expect(values('Every Monday, then Monday the 9th')).toEqual([['Monday', '2026-11-09']]);
    expect(values('everyday Monday')).toEqual([['Monday', '2026-11-09']]);
  });
  it('"today" is the viewer’s day, not the server’s', () => {
    const auckland = recognizerContext({ now: new Date('2026-11-04T15:00:00Z'), timeZone: 'Pacific/Auckland' });
    expect(findDates('today', auckland)[0].value).toBe('2026-11-05');
  });
  it('are said in words for a screen reader', () => {
    expect(dateWords('2026-11-06', ctx)).toBe('Friday 6 November');
    expect(dateWords('2027-01-03', ctx)).toBe('Sunday, 3 January 2027');
  });
});

describe('times and patterns', () => {
  it('times read as HH:MM; a version or a ratio is not one', () => {
    expect(findTimes('at 14:30, 2:30 pm, 10am, 12 am and v1.2 or 3:2:1').map((m) => m.value)).toEqual(['14:30', '14:30', '10:00', '00:00']);
  });
  it('a pattern’s first group is its value; a global pattern is run afresh', () => {
    const inc: Recognizer = { id: 'incident', label: 'incident', match: /\bINC-(\d+)\b/g };
    expect(runRecognizer(inc, 'INC-12 and INC-7', ctx).map((m) => m.value)).toEqual(['12', '7']);
    expect(runRecognizer(inc, 'INC-12 and INC-7', ctx).map((m) => m.value)).toEqual(['12', '7']);
  });
});

const engineRecs = (list: Recognizer[]): EngineRecognizer[] => list.map((r) => ({
  id: r.id, chipKind: r.chipKind, scan: (t) => runRecognizer(r, t, ctx), speak: (v, t) => `${r.label}, ${r.describe?.({ value: v, text: t }, ctx) ?? t}, has actions`,
}));
const INC: Recognizer = { id: 'incident', label: 'incident', match: /\bINC-\d+\b/, chip: (e) => ({ label: e.text, href: `https://incidents.example/${e.text}` }) };
const mount = (md: string, list: Recognizer[] = [recognizers.date, INC], on = true) =>
  mk(md, { recognize: () => ({ recognizers: engineRecs(list), on }) });
const found = (m: ReturnType<typeof mount>) => m.e.entities().map((e) => [e.kind, e.text, e.value, e.chip]);

describe('in the engine', () => {
  it('finds them without changing the value, never in code, and marks only the words', () => {
    const md = 'Ship **Friday**; INC-42 is open.\n\n`Friday` and\n\n```\nnext Tuesday\n```\n\nDue [7 Nov 2026](iluisa:date/2026-11-07).';
    const m = mount(md);
    expect(m.md()).toBe(md);
    expect(m.onChange).not.toHaveBeenCalled();
    expect(found(m)).toEqual([
      ['date', 'Friday', '2026-11-06', false], ['incident', 'INC-42', 'INC-42', false], ['date', '7 Nov 2026', '2026-11-07', true],
    ]);
    const marked = Array.from(m.view.dom.querySelectorAll('.strata-md-entity'));
    expect(marked.map((n) => n.textContent)).toEqual(['Friday', 'INC-42']);
    expect(marked[0].getAttribute('aria-description')).toBe('date, Friday 6 November, has actions');
  });
  it('keeps ids through edits before, inside the block and elsewhere (as a remote change arrives)', () => {
    const m = mount('Ship Friday then INC-42.\n\nSecond line');
    const [date, inc] = m.e.entities();
    m.view.dispatch(m.view.state.tr.insertText('Plan: ', 1));
    m.view.dispatch(m.view.state.tr.insertText(' soon', m.view.state.doc.content.size - 1));
    const after = m.e.entities();
    expect(after.map((e) => e.id)).toEqual([date.id, inc.id]);
    expect(after[0].start).toBe(date.start + 6);
    // Rewriting the date's words keeps it the same find; deleting them ends it.
    const at = after[0];
    m.view.dispatch(m.view.state.tr.insertText('next Friday', at.from, at.to));
    expect(m.e.entities()[0]).toMatchObject({ id: date.id, value: '2026-11-13' });
    const now = m.e.entities()[0];
    m.view.dispatch(m.view.state.tr.delete(now.from, now.to));
    expect(m.e.entities().map((e) => e.id)).toEqual([inc.id]);
  });
  it('overlaps go to the recogniser listed first', () => {
    const word: Recognizer = { id: 'word', label: 'word', match: /\bFriday\b/ };
    expect(found(mount('Friday', [word, recognizers.date]))).toEqual([['word', 'Friday', 'Friday', false]]);
    expect(found(mount('Friday', [recognizers.date, word]))).toEqual([['date', 'Friday', '2026-11-06', false]]);
  });
  it('a chip round-trips: a date mention, or linked words', () => {
    const m = mount('Due Friday, see INC-42');
    const [date, inc] = m.e.entities();
    expect(m.e.chipEntity(date.id, recognizers.date.chip!({ ...date, from: date.start, to: date.end }, ctx)!)).toBe(true);
    expect(m.md()).toBe('Due [6 Nov 2026](iluisa:date/2026-11-06), see INC-42');
    const inc2 = m.e.entities().find((e) => e.id === inc.id)!;
    m.e.chipEntity(inc2.id, INC.chip!({ ...inc2, from: inc2.start, to: inc2.end }, ctx)!);
    expect(m.md()).toBe('Due [6 Nov 2026](iluisa:date/2026-11-06), see [INC-42](https://incidents.example/INC-42)');
    // Read back: both are chips now, the same values.
    const again = mount(m.md());
    expect(found(again)).toEqual([['date', '6 Nov 2026', '2026-11-06', true], ['incident', 'INC-42', 'INC-42', true]]);
    expect(again.md()).toBe(m.md());
  });
  it('a chip to an unsafe address is refused', () => {
    const m = mount('INC-1');
    expect(m.e.chipEntity(m.e.entities()[0].id, { label: 'x', href: 'javascript:alert(1)' })).toBe(false);
    expect(m.md()).toBe('INC-1');
  });
  it('Ignore is remembered for the span until its words change', () => {
    const m = mount('Ship Friday.');
    const [d] = m.e.entities();
    m.e.ignoreEntity(d.id);
    expect(m.e.entities()).toEqual([]);
    expect(m.onChange).not.toHaveBeenCalled();
    m.view.dispatch(m.view.state.tr.insertText('Now: ', 1));
    expect(m.e.entities()).toEqual([]);
    const f = m.view.state.doc.textContent.indexOf('Friday') + 1;
    m.view.dispatch(m.view.state.tr.insertText('Monday', f, f + 6));
    expect(found(m)).toEqual([['date', 'Monday', '2026-11-09', false]]);
  });
  it('off: nothing is found or marked', () => {
    const m = mount('Ship Friday', [recognizers.date], false);
    expect(m.e.entities()).toEqual([]);
    expect(m.view.dom.querySelector('.strata-md-entity')).toBeNull();
  });
});
