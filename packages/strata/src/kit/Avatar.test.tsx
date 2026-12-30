// @vitest-environment jsdom
/**
 * Avatar: names only when it stands alone, pictures from this origin only,
 * an agent drawn as an agent.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Avatar, AvatarGroup, groupTints, initialsOf, sameOriginImage, tintOf } from './Avatar';
import { doc } from './Avatar.docs';
import { axeCheck } from './testing';

afterEach(cleanup);

const lee = { id: 'u-1', name: 'Lee Ann Wong' };

describe('helpers', () => {
  it('takes initials from the first and last words', () => {
    expect(initialsOf('Lee Ann Wong')).toBe('LW');
    expect(initialsOf('ada')).toBe('A');
    expect(initialsOf('ada.moss@example.com')).toBe('AM');
    expect(initialsOf('  ')).toBe('?');
    expect(initialsOf('élodie durand')).toBe('ÉD');
  });
  it('skips bracketed parts and words that do not start with a letter', () => {
    expect(initialsOf('Ada Moss (Contractor)')).toBe('AM');
    expect(initialsOf('Ada Moss [guest]')).toBe('AM');
    expect(initialsOf('Ada Moss {staff} ')).toBe('AM');
    expect(initialsOf('Ada (staff) Moss')).toBe('AM');
    expect(initialsOf('Ada Moss (guest')).toBe('AM');
    expect(initialsOf('Ada 2nd')).toBe('A');
    expect(initialsOf('— Ada Moss —')).toBe('AM');
    expect(initialsOf('“Ada” Moss')).toBe('AM');
    expect(initialsOf("O'Brien Kai")).toBe('OK');
    expect(initialsOf('(Contractor)')).toBe('C');
    expect(initialsOf('123 456')).toBe('?');
  });
  it('draws a stable tint from the id', () => {
    expect(tintOf('u-1')).toBe(tintOf('u-1'));
    expect(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(tintOf)).size).toBeGreaterThan(1);
    for (const id of ['x', 'y', 'zz']) expect(tintOf(id)).toBeLessThan(6);
  });
  it('allows this origin, data and blob pictures only', () => {
    expect(sameOriginImage('/media/u/1')).toBe(true);
    expect(sameOriginImage('media/u/1')).toBe(true);
    expect(sameOriginImage(`${window.location.origin}/media/u/1`)).toBe(true);
    expect(sameOriginImage('data:image/png;base64,AAAA')).toBe(true);
    expect(sameOriginImage('https://lh3.googleusercontent.com/a/x')).toBe(false);
    expect(sameOriginImage('//evil.example/x.png')).toBe(false);
    expect(sameOriginImage('javascript:alert(1)')).toBe(false);
    expect(sameOriginImage(undefined)).toBe(false);
  });
});

describe('Avatar', () => {
  it('is decorative by default and an image named for the person when labelled', async () => {
    const { container, rerender } = render(<Avatar person={lee} />);
    expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true');
    expect(container.textContent).toBe('LW');
    rerender(<Avatar person={lee} labelled />);
    expect(screen.getByRole('img', { name: 'Lee Ann Wong' })).toBeTruthy();
    expect(await axeCheck(container)).toEqual([]);
  });
  it('names an agent for its person', () => {
    render(<Avatar agent={{ id: 'a-1', name: 'Release agent' }} for={lee} labelled />);
    const img = screen.getByRole('img', { name: 'Release agent for Lee Ann Wong' });
    expect(img.getAttribute('data-kind')).toBe('agent');
    expect(img.querySelector('.strata-avatar__badge')!.textContent).toBe('LW');
  });
  it('draws an agent with nobody behind it yet as the mark alone', () => {
    render(<Avatar agent={{ id: 'a-2', name: 'Triage helper' }} labelled />);
    const img = screen.getByRole('img', { name: 'Triage helper' });
    expect(img.getAttribute('data-kind')).toBe('agent');
    expect(img.querySelector('.strata-avatar__badge')).toBeNull();
  });
  it('draws an empty avatar with its label', () => {
    render(<Avatar empty label="Unassigned" labelled />);
    expect(screen.getByRole('img', { name: 'Unassigned' })).toBeTruthy();
  });
  it('draws a same-origin picture with empty alt and falls back to initials when it breaks', () => {
    const { container } = render(<Avatar person={{ ...lee, image: '/media/u/1' }} />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('alt')).toBe('');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('LW');
  });
  it('refuses a picture on another origin', () => {
    const { container } = render(<Avatar person={{ ...lee, image: 'https://idp.example/p.png' }} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('LW');
  });
  it('sizes by data-size', () => {
    const { container } = render(<Avatar person={lee} size="xl" />);
    expect(container.firstElementChild!.getAttribute('data-size')).toBe('xl');
  });
});

describe('AvatarGroup', () => {
  const people = ['Lee Wong', 'Ada Moss', 'Kim Park', 'Sam Oduya', 'Ana Ruiz'].map((name, i) => ({ id: `p${i}`, name }));
  it('shows max avatars and counts the rest, named once as a group', async () => {
    const { container } = render(
      <AvatarGroup label="Lee Wong, Ada Moss and 3 more" max={2} size="sm">
        {people.map((p) => <Avatar key={p.id} person={p} labelled />)}
      </AvatarGroup>,
    );
    const group = screen.getByRole('img', { name: 'Lee Wong, Ada Moss and 3 more' });
    expect(group.querySelectorAll('[data-kind="person"]')).toHaveLength(2);
    expect(group.querySelector('.strata-avatar__more')!.textContent).toBe('+3');
    // The avatars inside are never named one by one.
    expect(group.querySelectorAll('[role="img"]')).toHaveLength(0);
    for (const a of group.querySelectorAll('[data-kind="person"]')) expect(a.getAttribute('data-size')).toBe('sm');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('is decorative without a label', () => {
    const { container } = render(<AvatarGroup>{people.map((p) => <Avatar key={p.id} person={p} />)}</AvatarGroup>);
    expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('a group', () => {
  // p0x and p2x draw the same tint on their own (a collision six tints cannot avoid).
  const same = [{ id: 'p0x', name: 'Lee Wong' }, { id: 'p2x', name: 'Kim Park' }];
  const tints = (root: Element) => [...root.querySelectorAll('.strata-avatar__face')].map((f) => f.getAttribute('data-tint'));
  const neighboursDiffer = (t: (string | null)[]) => t.every((x, i) => i === 0 || x !== t[i - 1]);

  it('never gives two neighbours one tint', () => {
    expect(tintOf('p0x')).toBe(tintOf('p2x'));
    const { container } = render(<AvatarGroup>{same.map((p) => <Avatar key={p.id} person={p} />)}</AvatarGroup>);
    expect(neighboursDiffer(tints(container))).toBe(true);
    // Alone, each keeps its own tint.
    cleanup();
    const alone = render(<Avatar person={same[1]} />);
    expect(tints(alone.container)).toEqual([String(tintOf('p2x'))]);
  });
  it('moves a tint on only when it would match the face before', () => {
    expect(groupTints(['p0x', 'p2x', 'p0x'])).toEqual([3, 4, 3]);
    expect(groupTints(['p0x', '', 'p0x'])).toEqual([3, -1, 3]);
    for (const ids of [['a', 'b', 'c', 'd'], ['x', 'x', 'x', 'x', 'x']]) expect(neighboursDiffer(groupTints(ids).map(String))).toBe(true);
  });
  it('a group that hands two neighbours one tint is caught', () => {
    const { container } = render(<AvatarGroup>{same.map((p) => <Avatar key={p.id} person={p} />)}</AvatarGroup>);
    const faces = container.querySelectorAll('.strata-avatar__face');
    faces[1].setAttribute('data-tint', faces[0].getAttribute('data-tint')!);
    expect(neighboursDiffer(tints(container))).toBe(false);
  });
  it('overlaps by at most an eighth, so the initials stay clear', () => {
    const css = readFileSync(join(__dirname, 'Avatar.css'), 'utf8');
    const overlap = (text: string) => {
      const m = /\.strata-avatar \+ \.strata-avatar \{ margin-left: calc\(var\(--strata-avatar-size\) \* -([0-9.]+)\)/.exec(text);
      return m ? Number(m[1]) : Infinity;
    };
    expect(overlap(css)).toBeLessThanOrEqual(0.125);
    // The plant: the old quarter overlap is caught.
    expect(overlap(css.replace('* -0.125)', '* -0.25)'))).toBeGreaterThan(0.125);
  });
});

describe('planted regressions', () => {
  /** The checks: a labelled avatar has a name; no picture leaves this origin. */
  const named = (root: Element) => [...root.querySelectorAll('[role="img"]')].every((el) => (el.getAttribute('aria-label') ?? '').trim() !== '');
  const offOrigin = (root: Element) => [...root.querySelectorAll('img')].filter((i) => !sameOriginImage(i.getAttribute('src') ?? ''));

  it('a labelled avatar that loses its name is caught', () => {
    const { container } = render(<Avatar person={lee} labelled />);
    expect(named(container)).toBe(true);
    container.firstElementChild!.removeAttribute('aria-label');
    expect(named(container)).toBe(false);
  });
  it('a cross-origin picture that renders is caught', () => {
    const { container } = render(<Avatar person={{ ...lee, image: 'https://idp.example/p.png' }} />);
    expect(offOrigin(container)).toEqual([]);
    const planted = document.createElement('img');
    planted.setAttribute('src', 'https://idp.example/p.png');
    container.querySelector('.strata-avatar__face')!.appendChild(planted);
    expect(offOrigin(container)).toHaveLength(1);
  });
});

describe('Avatar docs', () => {
  it('covers both exports', () => {
    expect(doc.components).toEqual(['Avatar', 'AvatarGroup']);
  });
});
