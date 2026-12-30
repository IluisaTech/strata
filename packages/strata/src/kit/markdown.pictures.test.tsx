// @vitest-environment jsdom
/**
 * Where pictures may come from (`imageVerdict`, `imageOrigins`) and how the renderer draws them: nothing from a
 * place not allowed is requested (no `<img>`), a blocked picture says so quietly, sizes and captions read back.
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Markdown, type MarkdownImageResolver } from './markdown';
import { pictureSource } from './markdownPicture';
import { imageVerdict, pictureSizeOf, withPictureSize } from './markdownSafe';
import { axeCheck } from './testing';

afterEach(cleanup);

const here = window.location.origin;
const CDN = ['https://cdn.example.com', /^https:\/\/img\d\.example\.net$/];

describe('imageVerdict', () => {
  it('allows this site, listed origins and patterns', () => {
    for (const src of ['/a.png', 'a.png', './x/a.png', `${here}/a.png`, 'https://cdn.example.com/a.png', 'https://img2.example.net/a.png']) {
      expect(imageVerdict(src, CDN).ok, src).toBe(true);
    }
  });
  it('refuses everything else, naming why (planted addresses)', () => {
    const cases: [string, string][] = [
      ['javascript:alert(1)', 'scheme'], ['JaVa\tscript:alert(1)', 'scheme'], ['vbscript:x', 'scheme'],
      ['data:image/png;base64,AAAA', 'scheme'], ['data:image/svg+xml,<svg/>', 'scheme'], ['blob:https://x/1', 'scheme'],
      ['file:///etc/passwd', 'scheme'], ['//evil.example/a.png', 'protocol-relative'], ['\\\\evil.example/a.png', 'protocol-relative'],
      ['https://user:pw@cdn.example.com/a.png', 'credentials'], ['https://evil.example/a.png', 'origin'],
      ['http://cdn.example.com/a.png', 'origin'], ['https://cdn.example.com.evil.example/a.png', 'origin'],
      ['https://img2.example.net.evil/a.png', 'origin'], ['', 'empty'], ['x:/a.png', 'scheme'],
    ];
    for (const [src, reason] of cases) expect(imageVerdict(src, CDN), src).toMatchObject({ ok: false, reason });
  });
  it('a global RegExp is tested afresh each time', () => {
    const g = /^https:\/\/cdn\.example\.com$/g;
    expect(imageVerdict('https://cdn.example.com/a.png', [g]).ok).toBe(true);
    expect(imageVerdict('https://cdn.example.com/b.png', [g]).ok).toBe(true);
  });
  it('a picture this person just uploaded may be shown from memory; nobody else’s data may', () => {
    expect(imageVerdict('blob:http://localhost/1', [], { own: true }).ok).toBe(true);
    expect(imageVerdict('data:image/png;base64,AAAA', [], { own: true }).ok).toBe(true);
    expect(imageVerdict('data:image/svg+xml;base64,AAAA', [], { own: true }).ok).toBe(false);
    expect(imageVerdict('data:text/html,<b>', [], { own: true }).ok).toBe(false);
  });
});

describe('sizes in the address', () => {
  it('read back and write only what is not the default', () => {
    expect(pictureSizeOf('/a.png#size=small')).toEqual({ src: '/a.png', size: 'small' });
    expect(pictureSizeOf('/a.png')).toEqual({ src: '/a.png', size: 'full' });
    expect(withPictureSize('/a.png#size=small', 'medium')).toBe('/a.png#size=medium');
    expect(withPictureSize('/a.png#size=small', 'full')).toBe('/a.png');
  });
});

const proxy: MarkdownImageResolver = ({ src }) => ({ src: src.startsWith('/') ? src : `/media/proxy?u=${encodeURIComponent(src)}`, ratio: '4:3' });
const direct: MarkdownImageResolver = ({ src }) => ({ src, ratio: 'auto' });

describe('the renderer', () => {
  it('draws only what may be requested; a blocked picture names its host and is not an <img>', async () => {
    const { container } = render(
      <Markdown resolveImage={direct} imageOrigins={['https://cdn.example.com']}>
        {'![Ok](https://cdn.example.com/a.png) ![Logo](https://evil.example/l.png) ![](https://evil.example/d.png "decorative")'}
      </Markdown>,
    );
    expect(Array.from(container.querySelectorAll('img')).map((i) => i.getAttribute('src'))).toEqual(['https://cdn.example.com/a.png']);
    const blocked = container.querySelector('[role="img"].strata-md-blocked')!;
    expect(blocked.getAttribute('aria-label')).toMatch(/Logo.*evil\.example/);
    // A blocked decorative picture is simply not there.
    expect(container.querySelectorAll('.strata-md-blocked')).toHaveLength(1);
    expect(await axeCheck(container)).toEqual([]);
  });
  it('an app proxy on this site is the sanctioned route for any picture (the rule is on the requested address)', () => {
    const { container } = render(<Markdown resolveImage={proxy}>{'![Far](https://far.example/a.png)'}</Markdown>);
    expect(container.querySelector('img')!.getAttribute('src')).toMatch(/^\/media\/proxy\?u=/);
    expect(container.querySelector('.strata-md-blocked')).toBeNull();
  });
  it('a resolver that returns somewhere not allowed is blocked, light or dark', () => {
    const leaky: MarkdownImageResolver = ({ src }) => ({ src, darkSrc: 'https://evil.example/dark.png', ratio: 'auto' });
    const { container } = render(<Markdown resolveImage={leaky}>{'![Chart](/a.png)'}</Markdown>);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.strata-md-blocked')).not.toBeNull();
  });
  it('size and caption: a sized box and a figure named by its caption', async () => {
    const { container } = render(<Markdown resolveImage={direct}>{'![Rollout](/r.png#size=small "Week one")'}</Markdown>);
    expect(container.querySelector('.strata-markdown__picture-sized')!.getAttribute('data-size')).toBe('small');
    const fig = container.querySelector('[role="figure"]')!;
    expect(document.getElementById(fig.getAttribute('aria-labelledby')!)!.textContent).toBe('Week one');
    expect(container.querySelector('img')!.getAttribute('src')).toBe('/r.png');
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('pictureSource', () => {
  it('draws a picture on the page’s own http: origin (a local install), and still refuses another http: host', () => {
    const own = `${here}/api/docs/d1/images/p-1`;
    expect(here.startsWith('http:')).toBe(true);
    expect(pictureSource(own, { alt: '', decorative: false }, undefined, CDN)).toMatchObject({ ok: true, image: { src: own } });
    expect(pictureSource('http://elsewhere.example/a.png', { alt: '', decorative: false }, undefined, CDN)).toMatchObject({ ok: false });
  });
});
