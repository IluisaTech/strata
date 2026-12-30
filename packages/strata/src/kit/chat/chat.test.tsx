// @vitest-environment jsdom
/**
 * Chat parts: rows fold and keep the author, the list draws one divider per
 * day and the "New" pill once, reactions toggle with names, typing says who,
 * presence draws only what it knows, the skeleton is busy once, and the file
 * button is one tab stop that clears its input.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { Avatar, type AvatarSize } from '../Avatar';
import { TextField } from '../Field';
import {
  EmojiPicker, FilePickButton, MessageList, MessageRow, MessageSkeleton, PresenceBadge, PresenceDot, ReactionBar,
  ReactionPicker, TypingIndicator, dayLabel, emojiByName, emojiGroups, frequentEmoji, presenceOf, recentEmoji,
  rememberEmoji, searchEmoji, toggleReaction, typingText,
} from './index';

afterEach(cleanup);

const NOW = new Date(2026, 10, 14, 15, 0).getTime();
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m).toISOString();

type Msg = { id: string; who: string; at: string; text: string };
const MSGS: Msg[] = [
  { id: 'a', who: 'Ada Moss', at: at(12, 9), text: 'Two days ago' },
  { id: 'b', who: 'Ada Moss', at: at(13, 9), text: 'Yesterday' },
  { id: 'c', who: 'Ada Moss', at: at(13, 9, 1), text: 'Same author' },
  { id: 'd', who: 'Lee Wong', at: at(14, 10), text: 'Today' },
];

function List({ newFrom }: { newFrom?: string }) {
  return (
    <MessageList label="Messages in design" items={MSGS} getKey={(m) => m.id} getTime={(m) => m.at} newFrom={newFrom} now={NOW}
      renderItem={(m, { prev, newDay }) => (
        <MessageRow key={m.id} messageId={m.id} author={{ name: m.who }} time={m.at} now={NOW}
          compact={!newDay && prev?.who === m.who} tools={<button type="button">Reply</button>}>
          <p>{m.text}</p>
        </MessageRow>
      )} />
  );
}

describe('MessageList', () => {
  it('draws a divider per day and the pill once', () => {
    render(<List newFrom="c" />);
    const log = screen.getByRole('log', { name: 'Messages in design' });
    expect(log.getAttribute('aria-live')).toBe('polite');
    const seps = screen.getAllByRole('separator').map((s) => s.getAttribute('aria-label'));
    expect(seps).toEqual([dayLabel(at(12, 9), NOW), 'Yesterday', 'New messages', 'Today']);
    expect(log.querySelectorAll('.strata-msglist__new')).toHaveLength(1);
  });

  it('joins the pill with the day divider when both fall on one row', () => {
    render(<List newFrom="d" />);
    expect(screen.getAllByRole('separator').map((s) => s.getAttribute('aria-label'))).toContain('Today, New messages');
  });

  it('labels days', () => {
    expect(dayLabel(at(14, 1), NOW)).toBe('Today');
    expect(dayLabel(at(13, 23), NOW)).toBe('Yesterday');
    expect(dayLabel(at(10, 9), NOW)).not.toMatch(/2026/);
  });

  it('passes axe', async () => {
    const { container } = render(<List newFrom="c" />);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('MessageRow', () => {
  it('folds a follow-on but keeps the author for screen readers', () => {
    render(<List />);
    const row = document.querySelector('[data-message-id="c"]')!;
    expect(row.hasAttribute('data-compact')).toBe(true);
    expect(row.querySelector('.sr-only')?.textContent).toBe('Ada Moss');
    expect(document.querySelector('[data-message-id="b"]')!.hasAttribute('data-compact')).toBe(false);
  });

  it('shows removed, edited, badge and a named toolbar', () => {
    render(<>
      <MessageRow author={{ name: 'Bot' }} time={at(14, 9)} badge="AI agent" edited tools={<button type="button">React</button>} now={NOW}>Hi</MessageRow>
      <MessageRow author={{ name: 'Ada' }} time={at(14, 9)} removed="This message was removed." tools={<button type="button">X</button>} now={NOW} />
    </>);
    expect(screen.getByText('AI agent')).toBeTruthy();
    expect(screen.getByText('(edited)')).toBeTruthy();
    expect(screen.getAllByRole('toolbar', { name: 'Message actions' })).toHaveLength(1);
    expect(screen.getByText('This message was removed.')).toBeTruthy();
  });

  it('keeps a removed row\'s author line unless it is compact', () => {
    const { container, rerender } = render(<MessageRow author={{ name: 'Ines Halvorsen' }} time={at(14, 9)} removed="This message was deleted." now={NOW} />);
    expect(container.querySelector('.strata-msg__author')?.textContent).toBe('Ines Halvorsen');
    rerender(<MessageRow author={{ name: 'Ines Halvorsen' }} time={at(14, 9)} compact removed="This message was deleted." now={NOW} />);
    expect(container.querySelector('.strata-msg__author')).toBeNull();
    expect(screen.getByText('Ines Halvorsen').className).toContain('sr-only');
  });
});

describe('MessageRow state', () => {
  it('marks a failed message with its status and no toolbar; a sending one is busy', () => {
    const { rerender } = render(
      <MessageRow author={{ name: 'Ada Moss' }} time={at(14, 10)} now={NOW} state="failed"
        status={<>Not sent <button type="button">Retry</button></>} tools={<button type="button">Reply</button>}>
        <p>Booked the room</p>
      </MessageRow>,
    );
    const row = document.querySelector('.strata-msg')!;
    expect(row.getAttribute('data-state')).toBe('failed');
    expect(screen.getByRole('alert').textContent).toContain('Not sent');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByRole('toolbar')).toBeNull();
    rerender(
      <MessageRow author={{ name: 'Ada Moss' }} time={at(14, 10)} now={NOW} state="sending" status="Sending…">
        <p>Booked the room</p>
      </MessageRow>,
    );
    expect(row.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('Sending…');
  });
  it('stamps an edited body so the marker can run on after the words', () => {
    render(<MessageRow author={{ name: 'Ada Moss' }} time={at(14, 10)} now={NOW} edited><p>Fixed</p></MessageRow>);
    expect(document.querySelector('.strata-msg__text')!.hasAttribute('data-edited')).toBe(true);
    expect(document.querySelector('.strata-msg__text')!.textContent).toBe('Fixed(edited)');
  });
});

describe('ReactionBar', () => {
  it('names each toggle with who and toggles', () => {
    const onToggle = vi.fn();
    render(<ReactionBar reactions={[{ emoji: '👍', count: 2, mine: true, who: 'Ada, Lee' }, { emoji: '🎉', count: 0 }]} onToggle={onToggle} />);
    const b = screen.getByRole('button', { name: '👍 2: Ada, Lee (you)' });
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: /🎉/ })).toBeNull();
    fireEvent.click(b);
    expect(onToggle).toHaveBeenCalledWith('👍');
  });

  it('renders nothing without counts or choices; the picker with choices', () => {
    const { container, rerender } = render(<ReactionBar reactions={[]} onToggle={() => {}} />);
    expect(container.innerHTML).toBe('');
    rerender(<ReactionBar reactions={[]} onToggle={() => {}} choices={['👍']} />);
    expect(screen.getByRole('button', { name: 'Add reaction' })).toBeTruthy();
  });

  it('toggles optimistically', () => {
    expect(toggleReaction([{ emoji: '👍', count: 1, mine: true }], '👍')).toEqual([]);
    expect(toggleReaction([{ emoji: '👍', count: 1 }], '👍')).toEqual([{ emoji: '👍', count: 2, mine: true }]);
    expect(toggleReaction([], '🎉')).toEqual([{ emoji: '🎉', count: 1, mine: true }]);
  });

  it('passes axe', async () => {
    const { container } = render(<ReactionBar reactions={[{ emoji: '👍', count: 2, who: 'Ada' }]} onToggle={() => {}} choices={['👍']} />);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('Emoji', () => {
  afterEach(() => { try { localStorage.clear(); } catch { /* no storage */ } });

  it('finds by shortcode: exact first, then prefix, then a word inside', () => {
    expect(emojiByName('thumbsup')?.emoji).toBe('👍');
    expect(emojiByName('+1')?.emoji).toBe('👍');
    expect(searchEmoji('tada')[0].emoji).toBe('🎉');
    expect(searchEmoji('thu')[0].emoji).toBe('👍');
    expect(searchEmoji(':heart')[0].emoji).toBe('❤️');
    expect(searchEmoji('zzzzqq')).toEqual([]);
  });

  it('has every group and no emoji twice', () => {
    const all = emojiGroups().flatMap((g) => g.emoji.map((e) => e.emoji));
    expect(emojiGroups().map((g) => g.name)).toContain('Smileys');
    expect(all.length).toBeGreaterThan(1000);
    expect(new Set(all).size).toBe(all.length);
  });

  it('remembers recents, newest first, and pads the frequent row', () => {
    rememberEmoji('🚀');
    rememberEmoji('🎉');
    rememberEmoji('🚀');
    expect(recentEmoji()).toEqual(['🚀', '🎉']);
    const f = frequentEmoji();
    expect(f.slice(0, 2)).toEqual(['🚀', '🎉']);
    expect(f).toContain('👍');
  });

  it('picks the first search result on Enter, and a cell on click', () => {
    const onPick = vi.fn();
    render(<EmojiPicker onPick={onPick} frequent={['👍']} />);
    expect(screen.getByRole('group', { name: 'Frequently used' })).toBeTruthy();
    const search = screen.getByRole('searchbox', { name: 'Search emoji' });
    fireEvent.change(search, { target: { value: 'rocket' } });
    expect(screen.queryByRole('group', { name: 'Frequently used' })).toBeNull();
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onPick).toHaveBeenLastCalledWith('🚀');
    fireEvent.click(screen.getAllByRole('button', { name: 'rocket' })[0]);
    expect(onPick).toHaveBeenCalledTimes(2);
    fireEvent.change(search, { target: { value: 'zzzzqq' } });
    expect(screen.getByText(/No emoji match/)).toBeTruthy();
  });

  it('ReactionPicker opens the full picker by default and remembers the pick', () => {
    const onPick = vi.fn();
    render(<ReactionPicker onPick={onPick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add reaction' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search emoji' }), { target: { value: 'tada' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'tada' })[0]);
    expect(onPick).toHaveBeenCalledWith('🎉');
    expect(recentEmoji()[0]).toBe('🎉');
    expect(screen.queryByRole('searchbox', { name: 'Search emoji' })).toBeNull();
  });

  it('the picker passes axe', async () => {
    const { container } = render(<EmojiPicker onPick={() => {}} frequent={['👍']} />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search emoji' }), { target: { value: 'heart' } });
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('TypingIndicator', () => {
  it('says who', () => {
    expect(typingText([])).toBe('');
    expect(typingText(['Ada'])).toBe('Ada is typing…');
    expect(typingText(['Ada', 'Lee'])).toBe('Ada and Lee are typing…');
    expect(typingText(['A', 'B', 'C'])).toBe('Several people are typing…');
  });

  it('keeps a status line and shows the fallback when nobody types', () => {
    const { rerender } = render(<TypingIndicator names={[]} fallback="Reconnecting…" />);
    expect(screen.getByRole('status').textContent).toBe('Reconnecting…');
    rerender(<TypingIndicator names={['Ada']} fallback="Reconnecting…" />);
    expect(screen.getByRole('status').textContent).toBe('Ada is typing…');
  });
});

describe('Presence', () => {
  it('normalises and draws only active and away', () => {
    expect(presenceOf('online')).toBe('active');
    expect(presenceOf('idle')).toBe('away');
    expect(presenceOf('busy')).toBe('unknown');
    const { container, rerender } = render(<PresenceDot state="offline" />);
    expect(container.innerHTML).toBe('');
    rerender(<PresenceDot state="active" labelled />);
    expect(screen.getByRole('img', { name: 'Active' })).toBeTruthy();
  });

  it('badges an avatar with the word for screen readers', async () => {
    const { container } = render(<PresenceBadge state="away" labelled><span>AM</span></PresenceBadge>);
    expect(container.querySelector('[data-presence="away"]')).toBeTruthy();
    expect(screen.getByText('Away').className).toContain('sr-only');
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('PresenceBadge geometry', () => {
  // The dot, ring included, stays clear of the initials. They are modelled as a box centred on the face, 0.875 em
  // either side and 0.47 em below the middle: in Chromium with the kit's font stack (the system font at 600,
  const chat = readFileSync(join(__dirname, 'Chat.css'), 'utf8');
  const faces = readFileSync(join(__dirname, '..', 'Avatar.css'), 'utf8');
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = (css: string, selector: string) => new RegExp(`(?:^|\\n)${esc(selector)} \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  const px = (v: string | undefined) => (v === undefined ? NaN : parseFloat(v) * (v.trim().endsWith('rem') ? 16 : 1));
  const decl = (body: string, prop: string) => px(new RegExp(`(?:^|[;\\s])${esc(prop)}:\\s*([^;]+)`).exec(body)?.[1]);

  /** The dot an avatar size draws: the badge's defaults, then each `:has()` rule the rendered markup matches. */
  function dotFor(size: AvatarSize, css = chat) {
    const { container } = render(<PresenceBadge state="active"><Avatar person={{ id: 'f-1', name: 'Mara Okafor' }} size={size} /></PresenceBadge>);
    const badge = container.querySelector('.strata-presence-badge')!;
    const base = block(css, '.strata-presence-badge');
    let dot = decl(base, '--strata-presence-dot');
    let ring = decl(base, '--strata-presence-ring');
    for (const [, selector, body] of css.matchAll(/\n(\.strata-presence-badge:has\([^{]+\)) \{([^}]*)\}/g)) {
      if (!badge.matches(selector)) continue;
      dot = decl(body, '--strata-presence-dot') || dot;
      ring = decl(body, '--strata-presence-ring') || ring;
    }
    cleanup();
    const own = block(css, '.strata-presence-badge__dot');
    return { dot, ring, right: decl(own, 'right'), bottom: decl(own, 'bottom') };
  }
  /** How far the dot's edge stays from the initials' box, in px (negative: it covers them). */
  function clearance(size: AvatarSize, css = chat) {
    const face = block(faces, `.strata-avatar[data-size="${size}"]`);
    const s = decl(face, '--strata-avatar-size');
    const f = decl(face, 'font-size');
    const { dot, right, bottom } = dotFor(size, css);
    const r = dot / 2, cx = s - right - r, cy = s - bottom - r;
    const x0 = s / 2 - 0.875 * f, x1 = s / 2 + 0.875 * f, y0 = s / 2 - 0.47 * f, y1 = s / 2 + 0.47 * f;
    return Math.hypot(Math.max(x0 - cx, 0, cx - x1), Math.max(y0 - cy, 0, cy - y1)) - r;
  }

  it('draws a smaller dot on xs and sm avatars that stays clear of the initials', () => {
    expect(dotFor('sm')).toEqual({ dot: 7, ring: 1, right: -2, bottom: -2 });
    expect(dotFor('xs')).toEqual({ dot: 6, ring: 1, right: -2, bottom: -2 });
    expect(clearance('sm')).toBeGreaterThan(0);
    expect(clearance('xs')).toBeGreaterThan(0);
  });

  it('keeps the md, lg and xl dot as it was (10px, a 2px ring, 2px past the corner)', () => {
    for (const size of ['md', 'lg', 'xl'] as AvatarSize[]) expect(dotFor(size)).toEqual({ dot: 10, ring: 2, right: -2, bottom: -2 });
  });

  it('rings active and away in the surface; green is for active only', () => {
    const ring = 'border: var(--strata-presence-ring) solid var(--bg-surface)';
    expect(block(chat, '.strata-presence-badge__dot')).toContain(ring);
    // The inline away rule's grey border (0,2,0) must not win the badge's ring.
    expect(block(chat, '.strata-presence-badge__dot[data-presence="away"]')).toContain(ring);
    expect(chat.split('\n').filter((l) => l.includes('presence') && l.includes('--tone-success-fg')))
      .toEqual(['.strata-presence[data-presence="active"] { background: var(--tone-success-fg); }']);
  });

  it('a small avatar that falls back to the 10px dot is caught', () => {
    const planted = chat.replace(/\n\.strata-presence-badge:has\(\.strata-avatar\[data-size="sm"\]\)[^\n]*/, '');
    expect(dotFor('sm', planted).dot).toBe(10);
    expect(clearance('sm', planted)).toBeLessThan(0);
  });

  it('a rule whose size the markup never carries is caught', () => {
    const planted = chat.replace('[data-size="xs"]', '[data-size="tiny"]');
    expect(clearance('xs', planted)).toBeLessThan(0);
  });
});

describe('MessageSkeleton', () => {
  it('is busy and announces once', async () => {
    const { container } = render(<MessageSkeleton rows={3} />);
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(container.querySelectorAll('[data-skeleton-message]')).toHaveLength(3);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('FilePickButton', () => {
  it('is one named button that hands over files and clears', async () => {
    const onFiles = vi.fn();
    const { container } = render(<FilePickButton onFiles={onFiles} label="Attach files" size="icon-sm" multiple icon={<svg aria-hidden />} />);
    const button = screen.getByRole('button', { name: 'Attach files' });
    const input = container.querySelector<HTMLInputElement>('input[data-file-pick]')!;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(button);
    expect(click).toHaveBeenCalled();
    const file = new File(['x'], 'a.txt', { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    fireEvent.change(input);
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(input.tabIndex).toBe(-1);
    expect(await axeCheck(container)).toEqual([]);
  });

  it('keeps a disabled reason in its tip, not as text in the row', () => {
    const { container } = render(<FilePickButton onFiles={() => {}} label="Attach files" size="icon-sm" icon={<svg aria-hidden />} disabled disabledReason="Join the channel to attach files" />);
    const button = screen.getByRole('button', { name: 'Attach files' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(container.querySelector('[data-button-reason]')).toBeNull();
    expect(container.textContent).not.toContain('Join the channel');
  });

  it('does nothing on an empty pick', () => {
    const onFiles = vi.fn();
    const { container } = render(<FilePickButton onFiles={onFiles} label="Upload files" />);
    const input = container.querySelector<HTMLInputElement>('input[data-file-pick]')!;
    Object.defineProperty(input, 'files', { value: [], configurable: true });
    fireEvent.change(input);
    expect(onFiles).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Upload files' })).toBeTruthy();
  });
});

describe('TextField hideLabel', () => {
  it('keeps a real label, visually hidden', () => {
    render(<TextField label="Search messages" hideLabel placeholder="Search" value="" onChange={() => {}} />);
    const box = screen.getByRole('textbox', { name: 'Search messages' });
    expect(box).toBeTruthy();
    expect(document.querySelector('label')!.className).toBe('sr-only');
  });
});
