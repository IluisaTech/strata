// @vitest-environment jsdom
/**
 * A `FormSection` names the radios inside it that name no group, one name per
 * section. Two copies of the same group on one page (a preview and an example,
 * a form rendered twice) stay two groups: picking in one never unchecks the other.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormSection, Radio } from './Field';

afterEach(() => { cleanup(); });

function Visibility({ title }: { title: string }) {
  const [v, setV] = useState('private');
  return (
    <FormSection title={title}>
      <Radio checked={v === 'private'} onChange={() => setV('private')} label={`${title} private`} />
      <Radio checked={v === 'public'} onChange={() => setV('public')} label={`${title} public`} />
    </FormSection>
  );
}

const radio = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

describe('Radio group name', () => {
  it('a FormSection gives its radios one name, unique per section', () => {
    render(<><Visibility title="A" /><Visibility title="B" /></>);
    expect(radio('A private').name).toBeTruthy();
    expect(radio('A private').name).toBe(radio('A public').name);
    expect(radio('B private').name).toBe(radio('B public').name);
    expect(radio('A private').name).not.toBe(radio('B private').name);
  });

  it('two copies on one page keep their own selection', () => {
    render(<><Visibility title="A" /><Visibility title="B" /></>);
    expect(radio('A private').checked).toBe(true);
    expect(radio('B private').checked).toBe(true);
    fireEvent.click(radio('B public'));
    expect(radio('B public').checked).toBe(true);
    expect(radio('A private').checked).toBe(true);
  });

  it('an explicit name wins over the section', () => {
    render(
      <FormSection title="Two groups">
        <Radio name="when" checked onChange={() => {}} label="Now" />
        <Radio name="where" checked onChange={() => {}} label="Here" />
      </FormSection>,
    );
    expect(radio('Now').name).toBe('when');
    expect(radio('Here').name).toBe('where');
  });

  it('warns once for a radio with no group, not on every render', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Stray() {
      const [on, setOn] = useState(false);
      return <Radio checked={on} onChange={() => setOn(true)} label="Stray" />;
    }
    render(<StrictMode><Stray /></StrictMode>);
    fireEvent.click(radio('Stray'));
    const said = warn.mock.calls.filter(([m]) => String(m).startsWith('Radio: no name'));
    warn.mockRestore();
    expect(said).toHaveLength(1);
  });
});
