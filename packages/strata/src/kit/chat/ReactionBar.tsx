/**
 * The reactions under a message: one toggle per emoji with its count (yours
 * pressed), and an "Add reaction" menu of quick choices at the end. Pressing
 * a toggle adds or takes back your reaction; its name says who reacted.
 *
 * `ReactionPicker` is the picker on its own, for a message's hover
 * toolbar: by default the whole emoji set with search and your recents (the
 * `EmojiPicker` panel, as Slack's and Discord's); with `choices`, a one-row
 * menu of just those.
 */
import { SmilePlus } from 'lucide-react';
import { Button } from '../Button';
import { Menu } from '../Menu';
import { Popover } from '../Popover';
import { EmojiPicker, QUICK_REACTIONS } from './EmojiPicker';
import { rememberEmoji } from './emoji';

export { QUICK_REACTIONS };

export interface ReactionCount {
  emoji: string;
  count: number;
  /** You reacted with it: the toggle is pressed. */
  mine?: boolean;
  /** Who reacted, as one phrase ("Ada Moss, Lee Wong"); read in the toggle's name and shown as its tip. */
  who?: string;
}

export interface ReactionPickerProps {
  /** Called with the chosen emoji. */
  onPick: (emoji: string) => void;
  /** Only these emoji, as a one-row menu. Unset, the full picker (search, recents, every emoji). */
  choices?: string[];
  disabled?: boolean;
  /** The trigger's name. Defaults to "Add reaction". */
  label?: string;
}

/** "Add reaction": the full emoji picker, or a one-row menu of `choices`. */
export function ReactionPicker({ onPick, choices, disabled = false, label = 'Add reaction' }: ReactionPickerProps) {
  if (!choices) {
    return (
      <Popover aria-label={label} title={label} variant="ghost" size="icon-sm" disabled={disabled} align="end"
        panelClassName="strata-emoji-pop" icon={<SmilePlus aria-hidden className="h-4 w-4" />}>
        {(close) => <EmojiPicker onPick={(e) => { rememberEmoji(e); onPick(e); close(); }} />}
      </Popover>
    );
  }
  return (
    <Menu aria-label={label} variant="ghost" size="icon-sm" disabled={disabled} panelClassName="strata-reaction-menu"
      icon={<SmilePlus aria-hidden className="h-4 w-4" />}
      items={choices.map((e) => ({ label: e, onSelect: () => onPick(e) }))} />
  );
}

export interface ReactionBarProps {
  /** The reactions so far, in the order they were first added. Empty draws nothing unless `choices` is set. */
  reactions: ReactionCount[];
  /** Called with the emoji pressed or picked: add yours, or take it back when `mine`. */
  onToggle: (emoji: string) => void;
  /** Draws the "Add reaction" menu at the end with these choices. Unset, no menu (the toolbar has one). */
  choices?: string[];
  /** Read-only: the counts show, nothing toggles (you can read the conversation but not post). */
  disabled?: boolean;
  className?: string;
}

/** The reactions under a message. See the module comment. */
export function ReactionBar({ reactions, onToggle, choices, disabled = false, className = '' }: ReactionBarProps) {
  const shown = reactions.filter((r) => r.count > 0);
  if (!shown.length && !choices) return null;
  return (
    <div className={`strata-reactions ${className}`} role="group" aria-label="Reactions">
      {shown.map((r) => (
        <Button key={r.emoji} size="sm" variant="secondary" pressed={!!r.mine} disabled={disabled}
          aria-label={`${r.emoji} ${r.count}${r.who ? `: ${r.who}` : ''}${r.mine ? ' (you)' : ''}`} title={r.who}
          onClick={() => onToggle(r.emoji)}>
          <span aria-hidden>{r.emoji}</span> <span aria-hidden className="strata-reactions__count">{r.count}</span>
        </Button>
      ))}
      {choices && !disabled && <ReactionPicker onPick={onToggle} choices={choices} />}
    </div>
  );
}

/**
 * Your reaction added or taken back, on a copy: what to draw before the
 * server answers. `who` is left as it was (the next read names everyone).
 */
export function toggleReaction(list: ReactionCount[], emoji: string): ReactionCount[] {
  const next = list.map((r) => ({ ...r }));
  const r = next.find((x) => x.emoji === emoji);
  if (r?.mine) {
    r.mine = false;
    r.count = Math.max(0, r.count - 1);
    return next.filter((x) => x.count > 0);
  }
  if (r) { r.mine = true; r.count += 1; return next; }
  return [...next, { emoji, count: 1, mine: true }];
}
