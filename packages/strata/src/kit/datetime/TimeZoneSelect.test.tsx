// @vitest-environment jsdom
/** TimeZoneSelect: IANA ids at the API, the viewer's zone and UTC first, searchable by city, id or offset. */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { Field } from '../Field';
import { TimeZoneSelect, allTimeZones, zoneCity as zoneCityOf, zoneMatches, zoneOffset } from './TimeZoneSelect';
import { canonicalZoneId, viewerZone } from './iso';

afterEach(cleanup);
const trigger = () => screen.getAllByRole('button', { name: /time zone/i })[0];
const open = async () => userEvent.click(trigger());
const optionTexts = () => within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent ?? '');

describe('TimeZoneSelect', () => {
  it('lists the viewer zone, then UTC, then zones by offset', async () => {
    render(<Field label="Time zone"><TimeZoneSelect value="" onChange={() => {}} /></Field>);
    await open();
    const opts = optionTexts();
    const mine = viewerZone();
    if (mine !== 'UTC') {
      expect(opts[0]).toContain(mine);
      expect(opts[0]).toContain('your zone');
      expect(opts[1]).toMatch(/^UTC/);
    } else expect(opts[0]).toMatch(/^UTC/);
    expect(opts.length).toBeGreaterThan(100);
  });

  it('labels are city and offset; search matches city, id and offset', async () => {
    render(<Field label="Time zone"><TimeZoneSelect value="" onChange={() => {}} /></Field>);
    await open();
    const box = screen.getByRole('combobox');
    await userEvent.type(box, 'madrid');
    expect(optionTexts()[0]).toMatch(/^Madrid \(GMT[+-]\d/);
    expect(optionTexts()[0]).toContain('Europe/Madrid');
    await userEvent.clear(box);
    await userEvent.type(box, 'Asia/Kol');
    expect(optionTexts().some((t) => t.startsWith('Kolkata (GMT+5:30)'))).toBe(true);
    await userEvent.clear(box);
    await userEvent.type(box, '+5:30');
    expect(optionTexts().every((t) => t.includes('GMT+5:30'))).toBe(true);
  });

  it('picks an IANA id', async () => {
    const onChange = vi.fn();
    render(<Field label="Time zone"><TimeZoneSelect value="" onChange={onChange} /></Field>);
    await open();
    await userEvent.type(screen.getByRole('combobox'), 'madrid');
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('Europe/Madrid');
  });

  it('a legacy alias shows as its current name; an unknown zone says so', () => {
    const { unmount } = render(<Field label="Time zone"><TimeZoneSelect value="Asia/Calcutta" onChange={() => {}} /></Field>);
    expect(trigger().textContent).toContain('Kolkata (GMT+5:30)');
    expect(screen.queryByRole('alert')).toBeNull();
    unmount();
    render(<Field label="Time zone"><TimeZoneSelect value="Mars/Olympus" onChange={() => {}} /></Field>);
    expect(screen.getByRole('alert').textContent).toBe('Mars/Olympus is not a time zone this browser knows; pick one from the list');
  });

  it('closed, says only the city and offset, so a form column shows it whole; the list keeps the id and "your zone"', async () => {
    const mine = viewerZone();
    render(<Field label="Time zone"><TimeZoneSelect value={mine} onChange={() => {}} /></Field>);
    const closed = trigger().textContent ?? '';
    expect(closed).toBe(`${zoneCityOf(mine)} (${zoneOffset(mine)})`);
    expect(trigger().getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')).toBe(`Time zone ${closed}`);
    await open();
    expect(optionTexts()[0]).toContain(mine);
    if (mine !== 'UTC') expect(optionTexts()[0]).toContain('your zone');
  });

  it('helpers: canonical ids, offsets, matching', () => {
    expect(canonicalZoneId('Europe/Kiev')).toBe('Europe/Kyiv');
    expect(canonicalZoneId('Etc/UTC')).toBe('UTC');
    expect(allTimeZones()).toContain('UTC');
    expect(allTimeZones()).not.toContain('Asia/Calcutta');
    expect(zoneOffset('Europe/Madrid', new Date('2026-07-01T00:00:00Z'))).toBe('GMT+2');
    expect(zoneOffset('Europe/Madrid', new Date('2026-12-01T00:00:00Z'))).toBe('GMT+1');
    expect(zoneOffset('UTC')).toBe('GMT');
    expect(zoneMatches('Asia/Kolkata', 'GMT+5:30', '+5:30')).toBe(true);
    expect(zoneMatches('America/Sao_Paulo', 'GMT-3', 'utc-3')).toBe(true);
    expect(zoneMatches('America/Sao_Paulo', 'GMT-3', '+3')).toBe(false);
    expect(zoneMatches('America/Sao_Paulo', 'GMT-3', 'sao paulo')).toBe(true);
  });

  it('axe: closed and open', async () => {
    const { container } = render(<main><Field label="Time zone"><TimeZoneSelect value="Europe/Madrid" onChange={() => {}} /></Field></main>);
    expect(await axeCheck(container)).toEqual([]);
    await open();
    expect(await axeCheck(document.body)).toEqual([]);
  });
});
