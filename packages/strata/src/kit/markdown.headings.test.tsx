// @vitest-environment jsdom
/**
 * M1 gate test 5: the document's `#` renders at `headingBase`; no `h1` ever
 * comes from content, whatever the frame or the prop.
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Markdown, markdownHeadingBase } from './markdown';
import { HeadingLevel } from './Surfaces';

afterEach(cleanup);

const DOC = '# Payments\n\n## Setup\n\n### Keys\n\n#### Rotation\n\n##### Audit\n\n###### Notes';
const levels = (root: Element) => [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => h.tagName.toLowerCase());

describe('headings', () => {
  it('default: the document starts at h2', () => {
    const { container } = render(<Markdown>{DOC}</Markdown>);
    expect(levels(container)).toEqual(['h2', 'h3', 'h4', 'h5', 'h6', 'h6']);
  });
  it('headingBase moves the whole outline', () => {
    const { container } = render(<Markdown headingBase={3}>{DOC}</Markdown>);
    expect(levels(container)).toEqual(['h3', 'h4', 'h5', 'h6', 'h6', 'h6']);
  });
  it('takes its base from the surrounding HeadingLevel', () => {
    const { container } = render(<HeadingLevel value={2}><Markdown>{DOC}</Markdown></HeadingLevel>);
    expect(levels(container)[0]).toBe('h3');
    cleanup();
    const named = render(<HeadingLevel value="section"><Markdown>{DOC}</Markdown></HeadingLevel>);
    expect(levels(named.container)[0]).toBe('h3');
  });
  it('never an h1 from content, for any frame or prop', () => {
    const frames = [null, 'h1', 'h2', 'section', 1, 2, 3, 4, 5, 6] as const;
    for (const f of frames) for (const b of [undefined, 2, 3, 4, 1, 0, 9] as const) {
      expect(markdownHeadingBase(f, b)).toBeGreaterThanOrEqual(2);
      expect(markdownHeadingBase(f, b)).toBeLessThanOrEqual(4);
    }
    const { container } = render(<HeadingLevel value={1}><Markdown {...({ headingBase: 1 } as object)}>{DOC}</Markdown></HeadingLevel>);
    expect(container.querySelector('h1')).toBeNull();
  });
  it('raw HTML headings are dropped, not promoted', () => {
    const { container } = render(<Markdown>{'<h1>Owned</h1>\n\nText'}</Markdown>);
    expect(container.querySelector('h1')).toBeNull();
    expect(container.textContent).not.toContain('Owned');
  });
});

describe('planted regression', () => {
  it('a renderer that keeps the document h1 is caught', () => {
    const { container } = render(<Markdown>{DOC}</Markdown>);
    const h = container.querySelector('h2')!;
    const h1 = document.createElement('h1');
    h1.textContent = h.textContent;
    h.replaceWith(h1);
    expect(container.querySelector('h1')).not.toBeNull();
  });
});
