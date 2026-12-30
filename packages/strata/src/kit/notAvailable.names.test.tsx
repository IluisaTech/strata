// @vitest-environment jsdom
/** NotAvailable lowers a need's first word mid-sentence, except proper nouns: vendors, acronyms and the product's own names. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KIT_DEFAULTS, KitProvider, NotAvailable } from './index';
import { midSentence } from './NotAvailable';

afterEach(cleanup);

const gate = (what: string) => ({ reason: null, needs: [{ what, who: 'platform admin' }] });

describe('NotAvailable proper nouns', () => {
  it('lowers a common noun and keeps vendors and acronyms', () => {
    const { container, rerender } = render(<NotAvailable compact canAct gate={gate('Artifact signing')} />);
    expect(container.textContent).toContain('set up artifact signing');
    rerender(<NotAvailable compact canAct gate={gate('GitHub app')} />);
    expect(container.textContent).toContain('set up GitHub app');
    rerender(<NotAvailable compact canAct gate={gate('SSO')} />);
    expect(container.textContent).toContain('set up SSO');
  });

  it('keeps the names the product passes in KitConfig.properNouns, and only those', () => {
    const { container, rerender } = render(<NotAvailable compact canAct gate={gate('Atlas with folder paths')} />);
    expect(container.textContent).toContain('set up atlas with folder paths');
    rerender(<KitProvider value={{ ...KIT_DEFAULTS, properNouns: ['Atlas'] }}><NotAvailable compact canAct gate={gate('Atlas with folder paths')} /></KitProvider>);
    expect(container.textContent).toContain('set up Atlas with folder paths');
  });

  it('matches a multi-word name as a whole phrase, not by its first word', () => {
    expect(midSentence('Acme Cloud', ['Acme Cloud'])).toBe('Acme Cloud');
    expect(midSentence('Acme Cloud tokens', ['Acme Cloud'])).toBe('Acme Cloud tokens');
    expect(midSentence('Hugging Face tokens')).toBe('Hugging Face tokens');
    // A name is a whole phrase: "Acme" is not "Acmes", and "Acme Cloud" does not cover "Acme".
    expect(midSentence('Acmes list', ['Acme'])).toBe('acmes list');
    expect(midSentence('Acme tokens', ['Acme Cloud'])).toBe('acme tokens');
    const { container } = render(<KitProvider value={{ ...KIT_DEFAULTS, properNouns: ['Acme Cloud'] }}><NotAvailable compact canAct gate={gate('Acme Cloud access')} /></KitProvider>);
    expect(container.textContent).toContain('set up Acme Cloud access');
  });
});
