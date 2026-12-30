/**
 * `ReactionsMenu`: the call's reactions and the raised hand, behind one
 * button. Five reactions in a row (like, love, laugh, applause, surprised),
 * each named in words, and Raise hand under them, pressed while your hand is
 * up. A reaction closes the menu; the hand leaves it open, so you can see it
 * took.
 *
 * It sends nothing: `onReact` gets the emoji and the app sends it, and each
 * tile draws the burst (`VideoTile`'s `reaction`).
 */
import { Hand, Smile } from 'lucide-react';
import { Button } from '../Button';
import { Popover } from '../Popover';
import { CALL_REACTIONS } from './model';

export interface ReactionsMenuProps {
  /** Called with the chosen emoji. */
  onReact: (emoji: string) => void;
  /** Whether your hand is up. */
  handRaised?: boolean;
  /** Raises or lowers your hand. Without it the menu has reactions only. */
  onHandChange?: (raised: boolean) => void;
  /** The reactions offered, with their names. Defaults to `CALL_REACTIONS`. */
  choices?: { emoji: string; name: string }[];
  /** `md` (default) or `sm` (the docked bar). */
  size?: 'md' | 'sm';
  /** Why reactions are off here ("Reactions are off in this meeting"); the button stays, disabled. */
  disabledReason?: string;
}

/** The reactions and raised-hand menu. See the module comment. */
export function ReactionsMenu({ onReact, handRaised = false, onHandChange, choices = CALL_REACTIONS, size = 'md', disabledReason }: ReactionsMenuProps) {
  const glyph = size === 'sm' ? 'icon-sm' : 'icon';
  if (disabledReason) {
    return <Button size={glyph} variant="secondary" aria-label="Reactions" disabled disabledReason={disabledReason} reasonShown tipSide="top" icon={<Smile aria-hidden className="h-4 w-4" />} />;
  }
  return (
    <Popover
      size={glyph} variant="secondary" side="top" aria-label="Reactions" title="Reactions" haspopup="dialog"
      icon={<Smile aria-hidden className="h-4 w-4" />} panelClassName="strata-call-panel strata-call-reactions"
    >
      {(close) => (
        <div className="strata-call-reactions__body">
          <div className="strata-call-reactions__row" role="group" aria-label="Send a reaction">
            {choices.map((c) => (
              <Button key={c.emoji} variant="ghost" size="icon" aria-label={c.name} title={c.name} className="strata-call-reactions__emoji"
                onClick={() => { onReact(c.emoji); close(); }}>
                <span aria-hidden>{c.emoji}</span>
              </Button>
            ))}
          </div>
          {onHandChange && (
            <Button variant="secondary" size="sm" pressed={handRaised} onClick={() => onHandChange(!handRaised)} icon={<Hand aria-hidden className="h-4 w-4" />}>
              {handRaised ? 'Lower hand' : 'Raise hand'}
            </Button>
          )}
        </div>
      )}
    </Popover>
  );
}
