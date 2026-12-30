// @vitest-environment jsdom
/**
 * Kbd: drawn as keys, read as words, and the platform's Mod.
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Kbd, ariaKeyshortcuts, kbdWords, matchesKeys, parseKeys } from './Kbd';
import { doc } from './Kbd.docs';
import { axeCheck } from './testing';

afterEach(cleanup);

const key = (k: string, mods: Partial<Record<'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey', boolean>> = {}) =>
  ({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...mods });

/** What a screen reader would read: text outside aria-hidden. */
function readText(el: Element): string {
  if (el.getAttribute('aria-hidden') === 'true') return '';
  return [...el.childNodes].map((n) => (n.nodeType === 3 ? n.textContent ?? '' : n instanceof Element ? readText(n) : '')).join('');
}

describe('parseKeys / words', () => {
  it('splits sequences on spaces and chords on plus', () => {
    expect(parseKeys('mod+K')).toEqual([['mod', 'k']]);
    expect(parseKeys('g a')).toEqual([['g'], ['a']]);
    expect(parseKeys('shift+plus')).toEqual([['shift', 'plus']]);
  });
  it('reads Mod as Command on a Mac and Control elsewhere', () => {
    expect(kbdWords('mod+k', 'mac')).toBe('Command K');
    expect(kbdWords('mod+k', 'other')).toBe('Control K');
    expect(kbdWords('g a', 'other')).toBe('G then A');
    expect(kbdWords('shift+?', 'mac')).toBe('Shift Question mark');
  });
  it('gives aria-keyshortcuts values', () => {
    expect(ariaKeyshortcuts('mod+k', 'mac')).toBe('Meta+K');
    expect(ariaKeyshortcuts('mod+shift+p', 'other')).toBe('Control+Shift+P');
    expect(ariaKeyshortcuts('esc', 'other')).toBe('Escape');
  });
});

describe('matchesKeys', () => {
  it('matches Mod+K per platform and nothing else', () => {
    expect(matchesKeys(key('k', { metaKey: true }), 'mod+k', 'mac')).toBe(true);
    expect(matchesKeys(key('k', { ctrlKey: true }), 'mod+k', 'mac')).toBe(false);
    expect(matchesKeys(key('k', { ctrlKey: true }), 'mod+k', 'other')).toBe(true);
    expect(matchesKeys(key('K', { ctrlKey: true, shiftKey: true }), 'mod+k', 'other')).toBe(false);
    expect(matchesKeys(key('k'), 'mod+k', 'other')).toBe(false);
    expect(matchesKeys(key('Enter', { metaKey: true }), 'mod+enter', 'mac')).toBe(true);
  });
  it('ignores the Shift a printable key needs', () => {
    expect(matchesKeys(key('?', { shiftKey: true }), '?', 'other')).toBe(true);
  });
  it('never matches a sequence (that needs a key buffer)', () => {
    expect(matchesKeys(key('g'), 'g a', 'other')).toBe(false);
  });
});

describe('Kbd', () => {
  it('draws symbols on a Mac, words joined by plus elsewhere, and reads words', async () => {
    const { container, rerender } = render(<Kbd keys="mod+k" platform="mac" />);
    const kbd = container.querySelector('kbd.strata-kbd')!;
    expect(kbd.querySelector('.strata-kbd__keys')!.textContent).toBe('⌘K');
    expect(readText(kbd)).toBe('Command K');
    rerender(<Kbd keys="mod+k" platform="other" />);
    expect(container.querySelector('.strata-kbd__keys')!.textContent).toBe('Ctrl+K');
    expect(readText(container.querySelector('kbd.strata-kbd')!)).toBe('Control K');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('draws one chip per step of a sequence', () => {
    const { container } = render(<Kbd keys="g a" platform="other" />);
    expect(container.querySelectorAll('.strata-kbd__step')).toHaveLength(2);
  });
  it('decorative hides the whole hint', () => {
    const { container } = render(<Kbd keys="mod+k" platform="mac" decorative />);
    expect(container.querySelector('kbd.strata-kbd')!.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.strata-kbd__words')).toBeNull();
  });

  it('planted regression: symbols left readable are caught', () => {
    // The check this file relies on: the words are what is read, never the symbols.
    const good = render(<Kbd keys="mod+k" platform="mac" />).container;
    expect(readText(good.querySelector('kbd.strata-kbd')!)).toBe('Command K');
    cleanup();
    const broken = render(<Kbd keys="mod+k" platform="mac" />).container;
    broken.querySelector('.strata-kbd__keys')!.removeAttribute('aria-hidden');
    expect(readText(broken.querySelector('kbd.strata-kbd')!)).not.toBe('Command K');
  });
});

describe('Kbd docs', () => {
  it('names the component and writes do and don\'t in sentence case', () => {
    expect(doc.components).toEqual(['Kbd']);
    for (const s of [...doc.do, ...doc.dont]) expect(s).not.toMatch(/^([A-Z][a-z]+)( [A-Z][a-z]+){2,}\b/);
  });
});
