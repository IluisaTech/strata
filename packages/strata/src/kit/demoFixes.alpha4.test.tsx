// @vitest-environment jsdom
/**
 * Defects found building and recording a demo app on the kit (0.3.0-alpha.4):
 * a form Dialog's footer scrolled away and its `error` was dropped, a click on
 * the scrim threw away typed input, a Select showed the first option for a
 * value none of its options held, the deprecated EmptyState said nothing, and
 * a GeoMap missing its worker, sheet or basemap drew a blank box in silence.
 */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field, Input, Select } from './Field';
import { DataTable } from './DataTable';
import { geoMapCssLoaded, geoMapSetupProblems, GEOMAP_CSS_PROBE } from './map/setup';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const scrimOf = (dialog: HTMLElement) => dialog.parentElement as HTMLElement;

function FormDialog({ onClose = () => undefined, error, dirty }: { onClose?: () => void; error?: string; dirty?: boolean }) {
  return (
    <Dialog
      open
      title="Create bucket"
      onClose={onClose}
      error={error}
      dirty={dirty}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary">Create bucket</Button></>}
    >
      <Field label="Name"><Input /></Field>
      {Array.from({ length: 30 }, (_, i) => <p key={i}>Line {i}</p>)}
    </Dialog>
  );
}

describe('Dialog kind="form"', () => {
  it('pins the footer outside the scrolling body', () => {
    render(<FormDialog />);
    const dialog = screen.getByRole('dialog', { name: 'Create bucket' });
    const body = dialog.querySelector('[data-dialog-body]')!;
    const footer = dialog.querySelector('[data-dialog-footer]')!;
    const create = screen.getByRole('button', { name: 'Create bucket' });
    expect(footer).not.toBeNull();
    expect(footer.contains(create)).toBe(true);
    expect(body.contains(create), 'the actions are not inside the scroller').toBe(false);
    expect(footer.parentElement).toBe(dialog);
  });

  it('renders `error` as an alert just above the buttons', () => {
    render(<FormDialog error="A bucket with this name already exists." />);
    const alert = screen.getByRole('dialog').querySelector<HTMLElement>('[data-dialog-error]')!;
    expect(alert.getAttribute('role')).toBe('alert');
    expect(alert.textContent).toContain('A bucket with this name already exists.');
    const footer = screen.getByRole('dialog').querySelector('[data-dialog-footer]')!;
    expect(footer.contains(alert)).toBe(true);
    expect(alert.compareDocumentPosition(screen.getByRole('button', { name: 'Create bucket' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders `error` with no footer too', () => {
    render(<Dialog open title="Rename" onClose={() => undefined} error="Could not rename.">x</Dialog>);
    expect(screen.getByRole('dialog').querySelector('[role="alert"]')!.textContent).toContain('Could not rename.');
  });

  it('closes on a scrim click while nothing is typed', () => {
    const onClose = vi.fn();
    render(<FormDialog onClose={onClose} />);
    fireEvent.click(scrimOf(screen.getByRole('dialog')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores a scrim click once something is typed; Escape and Cancel still close', async () => {
    const onClose = vi.fn();
    render(<FormDialog onClose={onClose} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'media');
    fireEvent.click(scrimOf(screen.getByRole('dialog')));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('`dirty` decides when the form knows better', () => {
    const onClose = vi.fn();
    const { rerender } = render(<FormDialog onClose={onClose} dirty />);
    fireEvent.click(scrimOf(screen.getByRole('dialog')));
    expect(onClose).not.toHaveBeenCalled();
    rerender(<FormDialog onClose={onClose} dirty={false} />);
    fireEvent.click(scrimOf(screen.getByRole('dialog')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('forgets typed input once closed and reopened', async () => {
    function Host() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open</button>
          <Dialog open={open} title="Rename" onClose={() => setOpen(false)}><Field label="Name"><Input /></Field></Dialog>
        </>
      );
    }
    render(<Host />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'x');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    fireEvent.click(scrimOf(screen.getByRole('dialog')));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a confirm still closes on the scrim', () => {
    const onClose = vi.fn();
    render(<Dialog open kind="confirm" title="Delete?" body="Gone." onClose={onClose} onConfirm={() => undefined} />);
    fireEvent.click(scrimOf(screen.getByRole('dialog')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Select with a value no option holds', () => {
  const OPTIONS = <><option value="open">Open</option><option value="closed">Closed</option></>;

  it('shows the value as written, not the first option, and keeps it in the form', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<form><Select aria-label="State" name="state" value="archived" onChange={() => undefined}>{OPTIONS}</Select></form>);
    const cb = screen.getByRole('combobox');
    expect(cb.textContent).toContain('archived');
    expect(cb.textContent).not.toContain('Open');
    expect((document.querySelector('select') as HTMLSelectElement).value).toBe('archived');
    expect(new FormData(document.querySelector('form')!).get('state')).toBe('archived');
  });

  it('says so in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Select aria-label="State" value="archived" onChange={() => undefined}>{OPTIONS}</Select>);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Select: the value "archived" matches none of its options'));
  });

  it('lists only the real options, none checked', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Select aria-label="State" value="archived" onChange={() => undefined}>{OPTIONS}</Select>);
    await userEvent.click(screen.getByRole('combobox'));
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Open', 'Closed']);
    expect(options.every((o) => o.getAttribute('aria-selected') !== 'true')).toBe(true);
  });

  it('an empty value with no placeholder shows nothing rather than the first option', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Select aria-label="State" value="" onChange={() => undefined}>{OPTIONS}</Select>);
    expect(screen.getByRole('combobox').textContent).not.toContain('Open');
  });

  it('a matching value and a placeholder are unchanged, with no warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<><Select aria-label="A" value="closed" onChange={() => undefined}>{OPTIONS}</Select><Select aria-label="B" value="" placeholder="Choose a state" onChange={() => undefined}>{OPTIONS}</Select></>);
    const [a, b] = screen.getAllByRole('combobox');
    expect(a.textContent).toContain('Closed');
    expect(b.textContent).toContain('Choose a state');
    expect(warn).not.toHaveBeenCalled();
  });

  it('picking a real option moves off the unlisted value', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    function C() {
      const [v, setV] = useState('archived');
      return <Select aria-label="State" value={v} onChange={(e) => setV(e.target.value)}>{OPTIONS}</Select>;
    }
    render(<C />);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(screen.getByRole('option', { name: 'Closed' }));
    expect(screen.getByRole('combobox').textContent).toContain('Closed');
  });
});

describe('EmptyState is deprecated, with a dev warning', () => {
  it('warns once per page load, pointing at StateMessage', async () => {
    vi.resetModules();
    const { EmptyState } = await import('./Surfaces');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<><EmptyState message="No buckets yet." /><EmptyState message="No users yet." /></>);
    const said = warn.mock.calls.filter(([m]) => String(m).startsWith('EmptyState is deprecated'));
    expect(said).toHaveLength(1);
    expect(String(said[0][0])).toContain('StateMessage kind="empty"');
    expect(screen.getByText('No buckets yet.')).toBeTruthy();
  });

  it('the kit\'s own empty rows (DataTable) do not trigger it', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<DataTable caption="Buckets" rows={[]} rowKey={(r: { id: string }) => r.id} columns={[{ key: 'id', header: 'Id', render: (r) => r.id }]} empty="No buckets yet." />);
    expect(warn.mock.calls.some(([m]) => String(m).startsWith('EmptyState is deprecated'))).toBe(false);
  });
});

describe('GeoMap setup problems', () => {
  it('names each missing part with the fix', () => {
    const all = geoMapSetupProblems({ basemapGiven: false, cssLoaded: false });
    expect(all.map((p) => p.level)).toEqual(['error', 'error', 'warn']);
    expect(all[0].message).toContain("maplibre-gl/dist/maplibre-gl-worker.mjs?url");
    expect(all[1].message).toContain("import '@iluisa/strata/css/geomap.css'");
    expect(all[2].message).toContain('worldBasemap(worldUrl)');
    expect(all[2].message).toContain('basemap="none"');
  });

  it('says nothing when all three are there, or when the sheet cannot be told', () => {
    expect(geoMapSetupProblems({ basemapGiven: true, workerUrl: '/w.mjs', cssLoaded: true })).toEqual([]);
    expect(geoMapSetupProblems({ basemapGiven: true, workerUrl: '/w.mjs', cssLoaded: null })).toEqual([]);
  });

  it('reads the sheet from its probe property, and does not guess without layout', () => {
    const el = document.createElement('figure');
    document.body.append(el);
    expect(geoMapCssLoaded(el), 'no layout: unknown').toBeNull();
    vi.spyOn(el, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    expect(geoMapCssLoaded(el)).toBe(false);
    el.style.setProperty(GEOMAP_CSS_PROBE, '1');
    expect(geoMapCssLoaded(el)).toBe(true);
    el.remove();
  });

  it('geomap.css sets the probe on the map root', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(`${process.cwd()}/src/kit/map/geomap.css`, 'utf8');
    expect(css).toMatch(/\[data-geomap="root"\] \{[^}]*--strata-geomap-css: 1;/);
  });
});
