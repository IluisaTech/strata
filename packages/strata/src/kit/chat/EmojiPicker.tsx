/**
 * The emoji panel behind "Add reaction" and a message box's emoji button
 * (Slack, Discord, Teams): a search field, your frequently used emoji, then
 * every emoji by group. Typing narrows by shortcode (`thu` → 👍); Enter in
 * the field picks the first match; the arrow keys move through the grid. The
 * name of the emoji under the pointer or focus shows at the foot, as
 * `:thumbsup:`.
 *
 * Recents are this browser's (`rememberEmoji`); the panel never stores
 * anything itself, so a caller that does not want recents just does not
 * remember picks.
 */
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import { Input } from '../Field';
import { emojiEntry, emojiGroups, recentEmoji, searchEmoji, type EmojiEntry } from './emoji';

/** The quick choices both the bar and the picker offer by default (Slack's and Teams' first row). */
export const QUICK_REACTIONS = ['👍', '❤️', '😄', '🎉', '👀', '✅'];

const COLUMNS = 8;
const FREQUENT_MIN = 8;

export interface EmojiPickerProps {
  /** Called with the chosen emoji. */
  onPick: (emoji: string) => void;
  /** The search field's name. Defaults to "Search emoji". */
  searchLabel?: string;
  /** Your frequently used emoji. Defaults to this browser's recents padded with `QUICK_REACTIONS`. */
  frequent?: string[];
  className?: string;
}

/** The frequently used row: recents first, padded with the quick reactions. */
export function frequentEmoji(recent: string[] = recentEmoji()): string[] {
  const out = [...recent];
  for (const e of QUICK_REACTIONS) if (out.length < FREQUENT_MIN && !out.includes(e)) out.push(e);
  return out.slice(0, COLUMNS * 2);
}

/** The emoji panel. See the module comment. */
export function EmojiPicker({ onPick, searchLabel = 'Search emoji', frequent, className = '' }: EmojiPickerProps) {
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState<EmojiEntry | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const often = useMemo(() => frequent ?? frequentEmoji(), [frequent]);
  const results = useMemo(() => (query.trim() ? searchEmoji(query, 120) : null), [query]);
  const sections = useMemo(() => {
    if (results) return [{ name: 'Results', emoji: results }];
    const freq = often.map((e) => emojiEntry(e) ?? { emoji: e, name: '', names: [], group: '', common: true });
    return [{ name: 'Frequently used', emoji: freq }, ...emojiGroups()];
  }, [results, often]);

  function cells(): HTMLButtonElement[] {
    return Array.from(grid.current?.querySelectorAll<HTMLButtonElement>('button[data-emoji]') ?? []);
  }

  function onGridKey(e: KeyboardEvent<HTMLDivElement>) {
    const list = cells();
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? COLUMNS : e.key === 'ArrowUp' ? -COLUMNS : 0;
    if (!step) return;
    e.preventDefault();
    const next = i + step;
    if (next < 0) { grid.current?.parentElement?.querySelector<HTMLInputElement>('input')?.focus(); return; }
    list[Math.min(list.length - 1, next)]?.focus();
  }

  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      const first = results?.[0];
      if (first) { e.preventDefault(); onPick(first.emoji); }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      cells()[0]?.focus();
    }
  }

  return (
    <div className={`strata-emoji ${className}`}>
      <div className="strata-emoji__search">
        <Input type="search" aria-label={searchLabel} placeholder={searchLabel} value={query} compact
          prefix={<Search aria-hidden className="h-4 w-4" />}
          onChange={(e) => setQuery(e.target.value)} onKeyDown={onSearchKey} />
      </div>
      <div ref={grid} className="strata-emoji__scroll" onKeyDown={onGridKey}>
        {results && results.length === 0 && <p className="strata-emoji__none">No emoji match “{query.trim()}”</p>}
        {sections.map((s) => s.emoji.length > 0 && (
          <section key={s.name} className="strata-emoji__group" aria-label={s.name}>
            <h3 className="strata-emoji__heading">{s.name}</h3>
            <div className="strata-emoji__grid" role="group" aria-label={s.name}>
              {s.emoji.map((e) => (
                <button key={`${s.name}-${e.emoji}`} type="button" className="strata-emoji__cell" data-emoji={e.emoji}
                  aria-label={e.name ? e.name.replace(/_/g, ' ') : e.emoji} title={e.name ? `:${e.name}:` : undefined}
                  onMouseEnter={() => setHover(e)} onFocus={() => setHover(e)}
                  onClick={() => onPick(e.emoji)}>
                  <span aria-hidden>{e.emoji}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="strata-emoji__foot" aria-hidden>
        {hover ? <><span className="strata-emoji__foot-glyph">{hover.emoji}</span>{hover.name && <span>:{hover.name}:</span>}</> : <span>Pick an emoji</span>}
      </div>
    </div>
  );
}
