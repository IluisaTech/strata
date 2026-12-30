// @vitest-environment jsdom
/**
 * `Select` is the kit's own picker, never the operating system's popup. The
 * keyboard contract is the WAI-ARIA select-only combobox; the form contract is a
 * `<select>`'s (name, submit, reset, `required`), held by a hidden real select
 * underneath.
 */
import { createRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field, Listbox, Select } from './index';
import { labelInNameMismatches } from './testing';

afterEach(cleanup);

/** A kit combobox opening a kit listbox. A plant must fail it. */
function isKitPicker(el: HTMLElement): boolean {
  return el.tagName === 'BUTTON' && el.getAttribute('role') === 'combobox' && el.getAttribute('aria-haspopup') === 'listbox';
}

const REGIONS = (
  <>
    <optgroup label="Europe">
      <option value="fra">Frankfurt</option>
      <option value="lon">London</option>
      <option value="par" disabled>Paris</option>
    </optgroup>
    <optgroup label="Americas">
      <option value="nyc">New York</option>
      <option value="sfo">San Francisco</option>
      <option value="sao">São Paulo</option>
    </optgroup>
  </>
);

function Controlled({ onChange = () => undefined, initial = 'fra' }: { onChange?: (v: string) => void; initial?: string }) {
  const [v, setV] = useState(initial);
  return (
    <Field label="Region">
      <Select value={v} onChange={(e) => { setV(e.target.value); onChange(e.target.value); }}>{REGIONS}</Select>
    </Field>
  );
}

const active = (cb: HTMLElement) => {
  const id = cb.getAttribute('aria-activedescendant');
  return id ? document.getElementById(id)?.textContent : null;
};

describe('Select is the kit picker, not the OS popup', () => {
  it('is a combobox button named by its field and then its value, with no visible native select', () => {
    render(<Controlled />);
    const cb = screen.getByRole('combobox', { name: 'Region Frankfurt' });
    expect(isKitPicker(cb)).toBe(true);
    expect(cb.textContent).toBe('Frankfurt');
    // The real select is there for the form, hidden from people and assistive technology.
    const native = document.querySelector('select')!;
    expect(native.getAttribute('aria-hidden')).toBe('true');
    expect(native.tabIndex).toBe(-1);
    expect(native.value).toBe('fra');
  });

  it('says the words it shows: its name is the label, then the value (WCAG 2.5.3), with a Field or an aria-label', () => {
    const { container } = render(<><Controlled /><Select aria-label="Rows per page" defaultValue="50"><option value="25">25 per page</option><option value="50">50 per page</option></Select></>);
    expect(screen.getByRole('combobox', { name: 'Rows per page 50 per page' })).toBeTruthy();
    expect(labelInNameMismatches(container)).toEqual([]);
    // Plant: named by the label alone, the shown value is missing from the name, and the check says so.
    const cb = screen.getByRole('combobox', { name: 'Region Frankfurt' });
    cb.setAttribute('aria-labelledby', cb.getAttribute('aria-labelledby')!.split(' ')[0]);
    expect(labelInNameMismatches(container)).toEqual(['"frankfurt" is not in the name "region"']);
  });

  it('plant: the `native` select fails the kit-picker contract (the guard above can fail)', () => {
    render(<Select aria-label="Region" native>{REGIONS}</Select>);
    const cb = screen.getByRole('combobox', { name: /^Region\b/ });
    expect(cb.tagName).toBe('SELECT');
    expect(isKitPicker(cb)).toBe(false);
  });

  it('opens a listbox with groups, a check on the chosen option and the disabled one marked', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByRole('combobox', { name: /^Region\b/ }));
    const list = screen.getByRole('listbox', { name: 'Region' });
    expect(list.getAttribute('data-motion')).toBe('pop');
    expect(list.getAttribute('data-elevation')).toBe('float');
    const groups = screen.getAllByRole('group');
    expect(groups.map((g) => g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent)).toEqual(['Europe', 'Americas']);
    const fra = screen.getByRole('option', { name: 'Frankfurt' });
    expect(fra.getAttribute('aria-selected')).toBe('true');
    expect(fra.querySelector('svg')).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Paris' }).getAttribute('aria-disabled')).toBe('true');
  });
});

describe('Select keyboard contract (APG select-only combobox)', () => {
  it('opens on Enter, Space, Down and Up at the chosen option; Escape closes and keeps focus', async () => {
    render(<Controlled initial="lon" />);
    const cb = screen.getByRole('combobox', { name: /^Region\b/ });
    cb.focus();
    for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}']) {
      await userEvent.keyboard(key);
      expect(cb.getAttribute('aria-expanded')).toBe('true');
      expect(active(cb)).toBe('London');
      await userEvent.keyboard('{Escape}');
      expect(cb.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(cb);
    }
  });

  it('moves over enabled options only, Home/End jump, PageUp/PageDown stop at the ends', async () => {
    render(<Controlled />);
    const cb = screen.getByRole('combobox', { name: /^Region\b/ });
    cb.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(active(cb)).toBe('Frankfurt');
    await userEvent.keyboard('{ArrowDown}');
    expect(active(cb)).toBe('London');
    await userEvent.keyboard('{ArrowDown}');
    expect(active(cb)).toBe('New York'); // Paris is disabled
    await userEvent.keyboard('{End}');
    expect(active(cb)).toBe('São Paulo');
    await userEvent.keyboard('{Home}');
    expect(active(cb)).toBe('Frankfurt');
    await userEvent.keyboard('{PageDown}');
    expect(active(cb)).toBe('São Paulo');
    await userEvent.keyboard('{PageUp}');
    expect(active(cb)).toBe('Frankfurt');
  });

  it('type-ahead: a letter opens at the match, a word is matched, a repeated letter cycles', async () => {
    render(<Controlled />);
    const cb = screen.getByRole('combobox', { name: /^Region\b/ });
    cb.focus();
    await userEvent.keyboard('n');
    expect(cb.getAttribute('aria-expanded')).toBe('true');
    expect(active(cb)).toBe('New York');
    await userEvent.keyboard('{Escape}');
    await new Promise((r) => setTimeout(r, 600));
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('sa');
    expect(active(cb)).toBe('San Francisco');
    await new Promise((r) => setTimeout(r, 600));
    await userEvent.keyboard('s');
    expect(active(cb)).toBe('São Paulo');
  });

  it('Enter picks and fires a real change event; Tab picks and moves on', async () => {
    const onChange = vi.fn();
    render(<><Controlled onChange={onChange} /><button type="button">Next</button></>);
    const cb = screen.getByRole('combobox', { name: /^Region\b/ });
    cb.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('lon');
    expect(cb.textContent).toBe('London');
    expect(cb.getAttribute('aria-expanded')).toBe('false');
    await userEvent.keyboard('{ArrowDown}{End}{Tab}');
    expect(onChange).toHaveBeenLastCalledWith('sao');
    expect(document.activeElement?.textContent).toBe('Next');
  });

  it('a disabled Select does not open', async () => {
    render(<Select aria-label="Plan" disabled><option>Free</option></Select>);
    const cb = screen.getByRole('combobox', { name: /^Plan\b/ });
    await userEvent.click(cb);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('a press on the field label focuses the trigger and does not open it', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByText('Region'));
    const cb = screen.getByRole('combobox', { name: /^Region\b/ });
    expect(document.activeElement).toBe(cb);
    expect(cb.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Select form contract', () => {
  it('submits its name and value, and form.reset() puts the default back on the trigger', async () => {
    let sent: FormData | null = null;
    render(
      <form onSubmit={(e) => { e.preventDefault(); sent = new FormData(e.currentTarget); }}>
        <Select aria-label="Size" name="size" defaultValue="m">
          <option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option>
        </Select>
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>,
    );
    const cb = screen.getByRole('combobox', { name: /^Size\b/ });
    expect(cb.textContent).toBe('Medium');
    await userEvent.click(cb);
    await userEvent.click(screen.getByRole('option', { name: 'Large' }));
    expect(cb.textContent).toBe('Large');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(sent!.get('size')).toBe('l');
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(cb.textContent).toBe('Medium');
  });

  it('shows the placeholder until a choice, and `required` fails as the Field error, not a native bubble', async () => {
    const submitted = vi.fn();
    render(
      <form onSubmit={(e) => { e.preventDefault(); submitted(); }}>
        <Field label="Team" required>
          <Select name="team" placeholder="Choose a team">
            <option value="core">Core</option><option value="web">Web</option>
          </Select>
        </Field>
        <button type="submit">Create</button>
      </form>,
    );
    const cb = screen.getByRole('combobox', { name: /^Team\b/ });
    expect(cb.textContent).toBe('Choose a team');
    expect(cb.getAttribute('aria-required')).toBe('true');
    const invalid = new Event('invalid', { cancelable: true });
    act(() => { document.querySelector('select')!.dispatchEvent(invalid); });
    expect(invalid.defaultPrevented).toBe(true);
    expect(submitted).not.toHaveBeenCalled();
    expect(cb.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(cb);
    const msg = document.getElementById(cb.getAttribute('aria-describedby')!)!;
    expect(msg.getAttribute('role')).toBe('alert');
    expect(msg.textContent).not.toBe('');
    await userEvent.click(cb);
    await userEvent.click(screen.getByRole('option', { name: 'Web' }));
    expect(cb.getAttribute('aria-invalid')).toBeNull();
    expect(cb.textContent).toBe('Web');
  });

  it('forwards its ref to the real select, and focusing that lands on the trigger', () => {
    const ref = createRef<HTMLSelectElement>();
    render(<Select ref={ref} aria-label="Zone" defaultValue="b"><option value="a">A</option><option value="b">B</option></Select>);
    expect(ref.current?.tagName).toBe('SELECT');
    expect(ref.current?.value).toBe('b');
    act(() => ref.current!.focus());
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: /^Zone\b/ }));
  });

  it('a controlled Select whose owner refuses the change keeps showing the owner\'s value', async () => {
    render(<Select aria-label="Locked" value="a" onChange={() => undefined}><option value="a">A</option><option value="b">B</option></Select>);
    const cb = screen.getByRole('combobox', { name: /^Locked\b/ });
    await userEvent.click(cb);
    await userEvent.click(screen.getByRole('option', { name: 'B' }));
    await act(() => Promise.resolve());
    expect(cb.textContent).toBe('A');
    expect(document.querySelector('select')!.value).toBe('a');
  });

  it('`native` keeps the platform control for an app that wants it', () => {
    render(<Select aria-label="OS" native defaultValue="b"><option value="a">A</option><option value="b">B</option></Select>);
    const el = screen.getByRole('combobox', { name: /^OS\b/ }) as HTMLSelectElement;
    expect(el.tagName).toBe('SELECT');
    expect(el.value).toBe('b');
  });
});

describe('Listbox shares the engine', () => {
  it('draws `group` headers and pages with PageDown', async () => {
    const opts = Array.from({ length: 30 }, (_, i) => ({ value: `v${i}`, label: `Item ${i}`, group: i < 15 ? 'First' : 'Second' }));
    render(<Listbox ariaLabel="Items" value="v0" onChange={() => undefined} options={opts} />);
    const cb = screen.getByRole('combobox');
    cb.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('group')).toHaveLength(2);
    await userEvent.keyboard('{PageDown}');
    expect(active(cb)).toBe('Item 10');
    fireEvent.keyDown(cb, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
