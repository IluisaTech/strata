/**
 * `ShortcutList`: the body of a "Keyboard shortcuts" sheet. Groups of
 * shortcuts, each a description and its keys (`Kbd`), in two columns where
 * there is room.
 *
 *   <Dialog open={open} title="Keyboard shortcuts" onClose={close} size="lg">
 *     <ShortcutList groups={[
 *       { title: 'Board', shortcuts: [{ keys: 'c', label: 'New card' }, { keys: 'mod+k', label: 'Search' }] },
 *       { title: 'Task', shortcuts: [{ keys: 'e', label: 'Edit title' }] },
 *     ]} />
 *   </Dialog>
 *
 * Each group is a heading and a description list: the description is the
 * term, the keys its definition, so a screen reader hears "New card, C". The
 * keys are written once with `mod` and drawn for the viewer's platform.
 * `query` narrows the list to shortcuts whose description or keys match, and
 * says so when none do.
 *
 * The styles are plain CSS (`ShortcutList.css`, classes `strata-shortcut-list*`).
 */
import { useId } from 'react';
import { Kbd, kbdWords, type KbdPlatform } from './Kbd';
import { useHeadingLevel } from './Surfaces';

export interface Shortcut {
  /** The keys, as `Kbd` takes them: `mod+k`, `g a`, `shift+?`. */
  keys: string;
  /** What it does, in sentence case: "New card". */
  label: string;
}

export interface ShortcutGroup {
  /** The group's heading ("Board"). Optional for a single group. */
  title?: string;
  shortcuts: readonly Shortcut[];
}

export interface ShortcutListProps {
  groups: readonly ShortcutGroup[];
  /** Narrows the list to shortcuts whose description or keys contain it (case-insensitive). */
  query?: string;
  /** Draw the keys for this platform. Unset, the viewer's. */
  platform?: KbdPlatform;
  /**
   * The groups' heading level. Default 3, under a dialog's title (an `h2`);
   * inside a numeric `HeadingLevel` frame, one below it.
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** `2` (default) sets groups in two columns where the box is wide enough; `1` keeps one. */
  columns?: 1 | 2;
  className?: string;
}

/** The groups with only the shortcuts matching `query`, empty groups dropped. */
export function filterShortcuts(groups: readonly ShortcutGroup[], query: string | undefined, platform?: KbdPlatform): ShortcutGroup[] {
  const q = (query ?? '').trim().toLowerCase();
  if (!q) return groups.filter((g) => g.shortcuts.length > 0).map((g) => ({ ...g }));
  return groups
    .map((g) => ({
      ...g,
      shortcuts: g.shortcuts.filter((s) =>
        s.label.toLowerCase().includes(q)
        || s.keys.toLowerCase().includes(q)
        || kbdWords(s.keys, platform ?? 'other').toLowerCase().includes(q)
        || (g.title ?? '').toLowerCase().includes(q)),
    }))
    .filter((g) => g.shortcuts.length > 0);
}

export function ShortcutList({ groups, query, platform, headingLevel, columns = 2, className = '' }: ShortcutListProps) {
  const id = useId();
  const frame = useHeadingLevel();
  const n = headingLevel ?? (typeof frame === 'number' ? Math.min(6, Math.max(2, frame + 1)) : 3);
  const H = `h${n}` as 'h2';
  const shown = filterShortcuts(groups, query, platform);
  if (!shown.length) {
    return <p className={`strata-shortcut-list__none ${className}`.trim()} role="status">{query?.trim() ? `No shortcut matches "${query.trim()}".` : 'No shortcuts.'}</p>;
  }
  return (
    <div className={`strata-shortcut-list ${className}`.trim()} data-columns={columns}>
      {shown.map((g, i) => {
        const headingId = `${id}-g${i}`;
        return (
          <section key={g.title ?? i} className="strata-shortcut-list__group" aria-labelledby={g.title ? headingId : undefined}>
            {g.title && <H id={headingId} className="strata-shortcut-list__title">{g.title}</H>}
            <dl className="strata-shortcut-list__rows">
              {g.shortcuts.map((s) => (
                <div key={`${s.keys}-${s.label}`} className="strata-shortcut-list__row">
                  <dt className="strata-shortcut-list__label">{s.label}</dt>
                  <dd className="strata-shortcut-list__keys"><Kbd keys={s.keys} platform={platform} /></dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
