// @vitest-environment jsdom
/**
 * Small contracts carried over from earlier reviews:
 *  - SliderField marks a typed number it does not allow, and says what it was set to on commit;
 *  - Tabs point `aria-controls` only at a panel that is in the page;
 *  - clearing a SearchSelect is said;
 *  - CopyButton's name has no stray space;
 *  - a Dialog's or a Drawer's fixed layer ignores a spaced parent's margin, so the scrim covers the window.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ANNOUNCER, announcerText } from './announce';
import { CopyButton } from './CopyButton';
import { Dialog } from './Dialog';
import { Drawer } from './Drawer';
import { Field } from './Field';
import { SearchSelect } from './SearchSelect';
import { SliderField } from './Slider';
import { TabPanel, Tabs } from './Tabs';

afterEach(() => {
  cleanup();
  document.body.querySelector(`[${ANNOUNCER}]`)?.remove();
});
const later = () => act(async () => { await new Promise((r) => setTimeout(r, 80)); });

describe('SliderField with a typed number it does not allow', () => {
  function Gpus() {
    const [v, setV] = useState(2);
    return <SliderField label="GPUs per node" value={v} onChange={setV} min={1} max={8} steps={[1, 2, 4, 8]} />;
  }
  it('is marked invalid with what it allows while typed, and says the value it was set to on Enter', async () => {
    render(<Gpus />);
    const input = document.querySelector<HTMLInputElement>('input[inputmode="numeric"]')!;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '999' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const err = document.getElementById(input.getAttribute('aria-describedby')!.split(' ')[0])!;
    expect(err.textContent).toBe('One of 1, 2, 4, 8');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input.value).toBe('8');
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    await later();
    expect(announcerText('polite')).toBe('GPUs per node set to 8. One of 1, 2, 4, 8.');
  });
  it('says nothing for an allowed number', async () => {
    render(<Gpus />);
    const input = document.querySelector<HTMLInputElement>('input[inputmode="numeric"]')!;
    fireEvent.change(input, { target: { value: '4' } });
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    fireEvent.keyDown(input, { key: 'Enter' });
    await later();
    expect(announcerText('polite')).toBe('');
  });
});

describe('Tabs', () => {
  it('point aria-controls only at the panel that is mounted', () => {
    render(
      <>
        <Tabs label="Views" idPrefix="t" value="a" onChange={() => {}} tabs={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />
        <TabPanel value="a" active="a" idPrefix="t">one</TabPanel>
        <TabPanel value="b" active="a" idPrefix="t">two</TabPanel>
      </>,
    );
    for (const tab of document.querySelectorAll('[role="tab"]')) {
      const c = tab.getAttribute('aria-controls');
      if (c) expect(document.getElementById(c), `${tab.textContent} controls #${c}`).not.toBeNull();
    }
    expect(document.querySelector('[role="tab"][aria-selected="true"]')!.getAttribute('aria-controls')).toBe('t-panel-a');
  });
});

describe('SearchSelect clear', () => {
  it('says "<label> cleared" from the button and from Delete', async () => {
    function Repo() {
      const [v, setV] = useState('a');
      return <Field label="Repository"><SearchSelect value={v} onChange={setV} options={[{ value: 'a', label: 'api' }]} /></Field>;
    }
    const { unmount } = render(<Repo />);
    fireEvent.click(document.querySelector('[data-search-select-clear]')!);
    await later();
    expect(announcerText('polite')).toBe('Repository cleared');
    unmount();
    render(<Repo />);
    fireEvent.keyDown(document.querySelector('[data-search-select-trigger]')!, { key: 'Delete' });
    await later();
    expect(announcerText('polite')).toBe('Repository cleared');
  });
});

describe('CopyButton', () => {
  it('has no leading or trailing space in its name', () => {
    render(<><CopyButton value="x" what="the cluster id" /><CopyButton value="x" variant="text" what="the link" /></>);
    for (const b of document.querySelectorAll('button')) {
      const name = b.getAttribute('aria-label') ?? b.textContent ?? '';
      expect(name).toBe(name.trim());
    }
  });
});

describe('the fixed layer of a Dialog or a Drawer rendered in a spaced parent', () => {
  it('keeps margin 0, so the scrim starts at the top of the window', () => {
    render(
      <div className="space-y-3">
        <p>Above</p>
        <Dialog open title="Rename" onClose={() => {}}>Body</Dialog>
        <Drawer open title="Delivery" onClose={() => {}}>Body</Drawer>
      </div>,
    );
    const layers = [...document.querySelectorAll<HTMLElement>('.fixed.inset-0')];
    expect(layers.length).toBe(2);
    for (const l of layers) expect(l.style.margin, l.className).toBe('0px');
  });
});
