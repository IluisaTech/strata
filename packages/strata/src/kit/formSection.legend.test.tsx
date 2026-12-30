// @vitest-environment jsdom
/**
 * Two `FormSection`s in a row space their legends alike. A native legend is
 * drawn inside the fieldset's top border, so the rule above a second section
 * would run through its legend; `css/strata.css` floats the legend instead.
 * jsdom has no layout, so this holds the markup the rule selects and the rule
 * itself; the browser geometry is measured by the site's settings-page proof.
 */
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Checkbox, FormSection, TextField } from './Field';

afterEach(cleanup);

const css = readFileSync(resolve(__dirname, '..', '..', 'css', 'strata.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  expect(at, `no rule for ${selector}`).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};

describe('FormSection legend', () => {
  it('renders the legend as the fieldset\'s first child, and the description right after it', () => {
    const { container } = render(
      <form>
        <FormSection title="General" description="Shown to everyone in the org" explain="inline">
          <TextField label="Name" value="" onChange={() => {}} />
        </FormSection>
        <FormSection title="Idle">
          <Checkbox label="Sleep when idle" checked={false} onChange={() => {}} />
        </FormSection>
      </form>,
    );
    const sets = container.querySelectorAll('fieldset[data-form-section]');
    expect(sets).toHaveLength(2);
    for (const set of sets) expect(set.firstElementChild?.tagName).toBe('LEGEND');
    expect(sets[0].children[1].tagName).toBe('P');
    expect(sets[0].children[1].hasAttribute('hidden')).toBe(false);
    expect(sets[1].children[1].tagName).not.toBe('P');
  });

  it('floats the legend full width, so a following section\'s rule sits above it', () => {
    expect(rule('fieldset[data-form-section] > legend')).toMatch(/float: left;.*width: 100%;.*margin-bottom: 1rem;/s);
    expect(rule('fieldset[data-form-section] > legend:has(+ p:not([hidden]))')).toMatch(/margin-bottom: \.125rem;/);
    expect(rule('fieldset[data-form-section] > :not(legend)')).toMatch(/clear: both;/);
  });
});
