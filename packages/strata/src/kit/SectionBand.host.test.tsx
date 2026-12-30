// @vitest-environment jsdom
/**
 * `SectionBandHost`: an app's own sidebar adopts an `adoptable` band through
 * context, so the band draws no second column and the sidebar gets its rows.
 */
import { useMemo, useState } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SectionBand, SectionBandHost, type AdoptedSectionBand } from './index';

afterEach(cleanup);

const ITEMS = [{ id: 'general', label: 'General' }, { id: 'members', label: 'Members' }];

function App({ adoptable, show = true }: { adoptable: boolean; show?: boolean }) {
  const [band, setBand] = useState<AdoptedSectionBand | null>(null);
  const host = useMemo(() => ({
    adopt: (b: AdoptedSectionBand) => { setBand(b); return () => setBand((cur) => (cur === b ? null : cur)); },
  }), []);
  return (
    <SectionBandHost.Provider value={host}>
      <aside data-testid="sidebar">{band ? band.items.map((i) => <a key={i.id} href={band.hrefFor(i.id)}>{i.label}</a>) : 'none'}</aside>
      {show && (
        <SectionBand title="Settings" navLabel="Settings" basePath="/settings" items={ITEMS} active="general" onSectionChange={() => {}} adoptable={adoptable}>
          <p>Body</p>
        </SectionBand>
      )}
    </SectionBandHost.Provider>
  );
}

describe('SectionBandHost', () => {
  it('hands an adoptable band to the sidebar, which draws its rows instead of the band', () => {
    const { rerender } = render(<App adoptable />);
    const sidebar = screen.getByTestId('sidebar');
    expect(Array.from(sidebar.querySelectorAll('a'), (a) => a.getAttribute('href'))).toEqual(['/settings/general', '/settings/members']);
    expect(screen.queryByRole('navigation', { name: 'Settings sections' })).toBeNull();
    expect(screen.getByText('Body')).toBeTruthy();
    act(() => { rerender(<App adoptable show={false} />); });
    expect(sidebar.textContent).toBe('none');
  });

  it('leaves a band that is not adoptable in its own column', () => {
    render(<App adoptable={false} />);
    expect(screen.getByTestId('sidebar').textContent).toBe('none');
    expect(screen.getAllByRole('navigation', { name: 'Settings sections' }).length).toBeGreaterThan(0);
  });
});

describe('the deprecated window bridge', () => {
  afterEach(() => { delete (window as unknown as Record<string, unknown>).__iluisaNav; vi.restoreAllMocks(); });

  it('is read at use time: a bridge installed after the band mounted adopts it at once, with one deprecation warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <SectionBand title="Settings" navLabel="Settings" basePath="/settings" items={ITEMS} active="general" onSectionChange={() => {}} adoptable>
        <p>Body</p>
      </SectionBand>,
    );
    expect(screen.getAllByRole('navigation', { name: 'Settings sections' }).length).toBeGreaterThan(0);
    const b = { adopt: 1, band: null as unknown, version: 0, listeners: new Set<() => void>() };
    act(() => { (window as unknown as Record<string, unknown>).__iluisaNav = b; });
    expect((window as unknown as Record<string, unknown>).__iluisaNav).toBe(b);
    expect(screen.queryByRole('navigation', { name: 'Settings sections' })).toBeNull();
    expect((b.band as { items: { id: string }[] }).items.map((i) => i.id)).toEqual(['general', 'members']);
    expect(warn.mock.calls.filter((c) => /deprecated/.test(String(c[0])))).toHaveLength(1);
  });
});
