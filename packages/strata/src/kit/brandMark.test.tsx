// @vitest-environment jsdom
/**
 * `BrandMark`.
 *
 * So what these assert is the resolution order and the fallback, plus the two
 * properties that are claims rather than styling: every mark is `aria-hidden`,
 * and a vendor mark is drawn in `currentColor` rather than a palette of its own.
 */
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { BrandMark, BRANDS, isBrand } from './index';
import { renderToStaticMarkup } from 'react-dom/server';
import { UploadedOrInitialMark } from './brandMarkBase';

function byAttr(container: HTMLElement): { kind: string | null; el: Element | null } {
  const el = container.querySelector('[data-brand-mark-kind]');
  return { kind: el?.getAttribute('data-brand-mark-kind') ?? null, el };
}

describe('BrandMark', () => {
  it('draws the vendor’s own artwork for a brand that ships one', () => {
    for (const brand of ['github', 'stripe', 'postgres', 'mysql'] as const) {
      const { container, unmount } = render(<BrandMark brand={brand} />);
      expect(byAttr(container).kind, brand).toBe('vendor');
      unmount();
    }
  });

  it('draws a glyph — never a likeness — for a brand with no sourced artwork', () => {
    // `slack` is here on purpose: its mark is not
    // from memory would be drawing a trademark wrong.
    for (const brand of ['slack', 'webhook', 'rest', 'database', 'generic'] as const) {
      const { container, unmount } = render(<BrandMark brand={brand} />);
      expect(byAttr(container).kind, brand).toBe('glyph');
      unmount();
    }
  });

  it('falls back to the system\'s initial, never our mark', () => {
    // The sign-in screen drew Microsoft — which has no sourced logo — with the
    // Iluisa mark, so the platform's brand read as Microsoft's.
    const { container } = render(<BrandMark brand="not-a-brand-we-ship" name="Microsoft" />);
    expect(byAttr(container).kind).toBe('initial');
    expect(container.textContent).toBe('M');
    expect(container.querySelector('[data-brand-mark]')).toBeNull();
  });

  it('draws the generic glyph with neither a brand nor a name', () => {
    const { container } = render(<BrandMark />);
    expect(byAttr(container).kind).toBe('glyph');
    expect(container.querySelector('[data-brand-mark]')).toBeNull();
  });

  it('lets an uploaded logo win over a brand', () => {
    // An operator who uploaded a logo meant it. This is the identity-provider
    // second drawing.
    const { container } = render(<BrandMark brand="github" src="/auth/providers/okta/logo" />);
    const { kind, el } = byAttr(container);
    expect(kind).toBe('image');
    expect(el?.getAttribute('src')).toBe('/auth/providers/okta/logo');
    // `alt=""` for the same reason everything here is aria-hidden: the name is
    // beside it as real text.
    expect(el?.getAttribute('alt')).toBe('');
  });

  it('is invisible to a screen reader in every form', () => {
    for (const brand of [...BRANDS, 'unknown-brand']) {
      const { container, unmount } = render(<BrandMark brand={brand} />);
      // Whichever of the three forms it took, the thing in the tree is
      // hidden: the wrapper carries `aria-hidden`, or the image carries
      // `alt=""`. A lucide glyph does not hide itself, which is why the
      // wrapper does it (found by this test).
      const el = container.firstElementChild as Element;
      expect(el.getAttribute('aria-hidden') ?? el.getAttribute('alt'), brand).toMatch(/^(true|)$/);
      unmount();
    }
  });

  it('honours the size it is given, in both axes', () => {
    const { container } = render(<BrandMark brand="stripe" size={28} />);
    const el = container.querySelector('[data-brand-mark-kind]') as HTMLElement;
    expect(el.style.width).toBe('28px');
    expect(el.style.height).toBe('28px');
  });

  it('closes the brand set, so a wire string never indexes a map', () => {
    expect(isBrand('github')).toBe(true);
    expect(isBrand('GitHub')).toBe(false);
    expect(isBrand('')).toBe(false);
    expect(isBrand(undefined)).toBe(false);
    expect(isBrand({ toString: () => 'github' })).toBe(false);
  });
});

/**
 * The vendor artwork itself, as bytes.
 *
 * These are somebody else's trademarks, and the two ways this goes wrong are
 * both invisible in a rendered test: a mark that carries its own colours
 * (so it cannot take the ink of the surface, and is a *recoloured* trademark
 * on the dark theme), and a mark that somebody edited. The first is
 * checkable; the second is why every file names the brand page it came from
 * and why nothing in this directory is drawn by hand.
 */
describe('the bundled vendor marks', () => {
  const dir = join(__dirname, 'marks');
  const files = readdirSync(dir).filter((f) => f.endsWith('.tsx'));

  it('ships one file per sourced mark', () => {
    expect(files.sort()).toEqual([
      'GithubMark.tsx', 'MysqlMark.tsx', 'PostgresMark.tsx', 'StripeMark.tsx',
    ]);
  });

  for (const file of files) {
    const body = readFileSync(join(dir, file), 'utf8');

    it(`${file} records the vendor's own brand page`, () => {
      // Provenance is the whole defence. A mark with no source is a mark
      // somebody drew.
      expect(body).toMatch(/\*\*Source:\*\* https:\/\/\S+/);
    });

    it(`${file} takes the ink of the surface rather than a palette of its own`, () => {
      expect(body).toContain('fill="currentColor"');
      // No hex, no rgb, no named fill anywhere in the artwork.
      expect(body).not.toMatch(/fill="#|fill="rgb|fill:\s*#/);
    });

    it(`${file} is one path, unmodified`, () => {
      expect([...body.matchAll(/<path /g)]).toHaveLength(1);
      expect(body).toContain('aria-hidden="true"');
    });
  }
});

// The sign-in screen draws through `UploadedOrInitialMark` so the
// vendor SVGs stay out of the first-paint bundle. It must draw exactly what
// `BrandMark` draws for the two cases it covers, or the split has drifted.

describe('UploadedOrInitialMark', () => {
  it.each([
    [{ src: '/logo.png', size: 24, testId: 'p1' }],
    [{ name: 'Okta', size: 20 }],
    [{ size: 20 }],
    [{ name: '  ', className: 'x' }],
  ])('draws what BrandMark draws for %j', (props) => {
    expect(renderToStaticMarkup(<UploadedOrInitialMark {...props} />))
      .toBe(renderToStaticMarkup(<BrandMark {...props} />));
  });
});
