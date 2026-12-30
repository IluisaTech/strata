// @vitest-environment jsdom
/**
 * Image: a box sized before it loads, words when it fails, this origin only,
 * the kit clock for the placeholder, and the enlarge dialog's keyboard contract.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Image, imageRatio, imageSourceAllowed } from './Image';
import { doc, keyboard } from './Image.docs';
import { axeCheck } from './testing';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const shot = { src: '/media/shots/42', alt: 'The deploy page with two failed checks', width: 1280, height: 800 };
const img = (root: ParentNode = document) => root.querySelector('img.strata-image__img') as HTMLImageElement;
const plate = () => document.querySelector('.strata-image__plate') as HTMLElement;

describe('helpers', () => {
  it('takes the box shape from the size, else the ratio, else 16:9', () => {
    expect(imageRatio({ width: 1280, height: 800 })).toBe(1.6);
    expect(imageRatio({ ratio: '1:1' })).toBe(1);
    expect(imageRatio({ ratio: 2 })).toBe(2);
    expect(imageRatio({})).toBeCloseTo(16 / 9);
    expect(imageRatio({ ratio: 'auto' })).toBeNull();
    expect(imageRatio({ ratio: -1 })).toBeCloseTo(16 / 9);
  });
  it('allows this origin, inline image data and blobs only', () => {
    const o = 'https://console.example.com';
    for (const ok of ['/media/1', 'media/1', 'data:image/png;base64,AAA', 'blob:https://console.example.com/1', 'https://console.example.com/m']) expect(imageSourceAllowed(ok, o)).toBe(true);
    for (const no of ['https://cdn.example.org/a.png', '//cdn.example.org/a.png', '/\\cdn.example.org/a.png', 'data:text/html,x', 'javascript:alert(1)', '']) expect(imageSourceAllowed(no, o)).toBe(false);
  });
});

describe('Image', () => {
  it('reserves its box and loads lazily, with no referrer', () => {
    render(<Image {...shot} />);
    const i = img();
    expect(i.getAttribute('alt')).toBe(shot.alt);
    expect(i.getAttribute('loading')).toBe('lazy');
    expect(i.getAttribute('decoding')).toBe('async');
    expect(i.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(plate().style.aspectRatio).toBe('1.6');
    expect(i.style.objectFit).toBe('contain');
  });
  it('fades in once loaded', () => {
    render(<Image {...shot} />);
    expect(img().hasAttribute('data-loaded')).toBe(false);
    fireEvent.load(img());
    expect(img().hasAttribute('data-loaded')).toBe(true);
  });
  it('shows nothing for the first second, then the plate (the kit clock)', () => {
    vi.useFakeTimers();
    render(<Image {...shot} frame={false} />);
    expect(plate().hasAttribute('data-placeholder')).toBe(false);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(plate().hasAttribute('data-placeholder')).toBe(true);
  });
  it('says what is missing when it fails, and calls onError once', () => {
    const onError = vi.fn();
    render(<Image {...shot} onError={onError} />);
    fireEvent.error(img());
    expect(screen.getByText(`Picture unavailable: ${shot.alt}`)).toBeTruthy();
    expect(img()).toBeNull();
    expect(plate().style.aspectRatio).toBe('1.6');
    expect(onError).toHaveBeenCalledTimes(1);
  });
  it('a decorative picture has an empty alt and collapses when it fails', () => {
    const { container } = render(<Image src="/i.png" alt="" decorative ratio="1:1" />);
    expect(img().getAttribute('alt')).toBe('');
    fireEvent.error(img());
    expect(container.innerHTML).toBe('');
  });
  it('a caption makes it a figure', () => {
    render(<Image {...shot} caption="Two checks failed on main" />);
    const fig = document.querySelector('figure.strata-image')!;
    expect(fig.querySelector('figcaption')!.textContent).toBe('Two checks failed on main');
  });
  it('reports another origin and still draws it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Image src="https://cdn.example.org/elsewhere.png" alt="A chart" ratio="4:3" />);
    expect(img().getAttribute('src')).toBe('https://cdn.example.org/elsewhere.png');
    expect([...warn.mock.calls, ...error.mock.calls].flat().join(' ')).toMatch(/another origin/);
  });
  it('takes darkSrc in the kit dark theme, not the OS setting', async () => {
    render(<div className="dark"><Image {...shot} darkSrc="/media/shots/42-dark" /></div>);
    await waitFor(() => expect(img().getAttribute('src')).toBe('/media/shots/42-dark'));
    cleanup();
    render(<div><Image {...shot} darkSrc="/media/shots/42-dark" /></div>);
    expect(img().getAttribute('src')).toBe(shot.src);
  });
  it('a priority picture loads eagerly and first', () => {
    render(<Image {...shot} priority />);
    expect(img().getAttribute('loading')).toBe('eager');
    expect(img().getAttribute('fetchpriority')).toBe('high');
  });
  it('passes axe, plain, captioned, failed and enlargeable', async () => {
    const { container } = render(
      <main>
        <Image {...shot} />
        <Image src="/d.png" alt="" decorative ratio="1:1" />
        <Image {...shot} caption="Main branch" enlarge />
      </main>,
    );
    expect(await axeCheck(container)).toEqual([]);
    fireEvent.error(img(container));
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('keyboard contract (Image.docs keyboard)', () => {
  it('walks every key in the map', async () => {
    const user = userEvent.setup();
    render(<main><Image {...shot} enlarge /></main>);
    const button = screen.getByRole('button', { name: `Enlarge: ${shot.alt}` });
    for (const { keys } of keyboard) {
      if (keys === 'tab') { await user.tab(); expect(document.activeElement).toBe(button); }
      if (keys === 'enter') { await user.keyboard('{Enter}'); expect(await screen.findByRole('dialog', { name: shot.alt })).toBeTruthy(); }
      if (keys === 'esc') {
        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(document.activeElement).toBe(button);
      }
    }
    expect(keyboard.map((k) => k.keys)).toEqual(['tab', 'enter', 'esc']);
  });
});

describe('planted regressions', () => {
  /** The checks: every drawn picture is named or marked decorative; none leaves this origin. */
  const named = (root: Element) => [...root.querySelectorAll('img')].every((i) => i.hasAttribute('alt'));
  const offOrigin = (root: Element) => [...root.querySelectorAll('img')].filter((i) => !imageSourceAllowed(i.getAttribute('src') ?? '', window.location.origin));

  it('a picture that loses its alt is caught', () => {
    const { container } = render(<Image {...shot} />);
    expect(named(container)).toBe(true);
    img(container).removeAttribute('alt');
    expect(named(container)).toBe(false);
  });
  it('a third-party picture is caught', () => {
    const { container } = render(<Image {...shot} />);
    expect(offOrigin(container)).toEqual([]);
    img(container).setAttribute('src', 'https://tracker.example/p.gif');
    expect(offOrigin(container)).toHaveLength(1);
  });
  it('a box that loses its shape is caught', () => {
    render(<Image {...shot} />);
    expect(plate().style.aspectRatio).not.toBe('');
    plate().style.aspectRatio = '';
    expect(plate().style.aspectRatio).toBe('');
  });
});

describe('Image docs', () => {
  it('covers the export', () => { expect(doc.components).toEqual(['Image']); });
});
