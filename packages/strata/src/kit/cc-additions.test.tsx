// @vitest-environment jsdom
/**
 * Additive options a console lane needed: a `Section` named by its heading, a
 * dense `DisclosureToggle` and a compact `Input`. The defaults are unchanged;
 * each check is also run against the default, so it can fail.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DisclosureToggle, Input, Section } from './index';

afterEach(cleanup);

describe('Section labelled', () => {
  it('is a region named by its heading', () => {
    render(<Section title="Preferences" labelled><p>Body</p></Section>);
    const region = screen.getByRole('region', { name: 'Preferences' });
    expect(region.tagName).toBe('SECTION');
    expect(document.getElementById(region.getAttribute('aria-labelledby')!)?.textContent).toBe('Preferences');
  });

  it('the default is not a named region', () => {
    render(<Section title="Preferences"><p>Body</p></Section>);
    expect(screen.queryByRole('region', { name: 'Preferences' })).toBeNull();
    expect(document.querySelector('section')!.hasAttribute('aria-labelledby')).toBe(false);
  });
});

describe('DisclosureToggle dense', () => {
  it('drops the 36px minimum height; the default keeps it', () => {
    render(<><DisclosureToggle open={false} dense>Dense</DisclosureToggle><DisclosureToggle open={false}>Default</DisclosureToggle></>);
    expect(screen.getByRole('button', { name: 'Dense' }).className.split(/\s+/)).not.toContain('min-h-9');
    expect(screen.getByRole('button', { name: 'Default' }).className.split(/\s+/)).toContain('min-h-9');
  });
});

describe('Input compact', () => {
  it('is 28px with small text; the default is 32px', () => {
    render(<><Input aria-label="Compact" compact /><Input aria-label="Default" /></>);
    const c = screen.getByRole('textbox', { name: 'Compact' }).className.split(/\s+/);
    const d = screen.getByRole('textbox', { name: 'Default' }).className.split(/\s+/);
    expect(c).toEqual(expect.arrayContaining(['h-7', '!text-xs', 'pl-2.5', 'pr-2.5']));
    expect(c).not.toContain('h-8');
    expect(d).toEqual(expect.arrayContaining(['h-8', 'pl-3', 'pr-3']));
    expect(d).not.toContain('h-7');
  });
});
