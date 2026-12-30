/**
 * `ConsentNotice`: tells everyone in a call that it is being recorded, or
 * that an AI agent is taking notes.
 *
 *  - `variant="dialog"` (default): on joining a call that is already
 *    recorded. You continue or leave; Escape leaves too, since staying is
 *    the consent.
 *  - `variant="inline"`: for the people already in the call when it starts, a
 *    note on the stage that they can dismiss.
 */
import { Callout } from '../Callout';
import { Dialog } from '../Dialog';
import { namesText } from './model';

export interface ConsentNoticeProps {
  /** What is on: `recording`, `notes`, or both. */
  what: ('recording' | 'notes')[];
  /** Who started it ("Ada Moss"). */
  by?: string;
  /** `dialog` (default): asks on join. `inline`: a note on the stage. */
  variant?: 'dialog' | 'inline';
  /** `dialog`: whether it is shown. */
  open?: boolean;
  /** `dialog`: you stay in the call. */
  onContinue?: () => void;
  /** `dialog`: you leave (the Leave button, or Escape). */
  onLeave?: () => void;
  /** `inline`: dismisses the note. */
  onDismiss?: () => void;
  className?: string;
}

/** The notice's title: "This call is being recorded", "Notes are on in this call", or both. */
export function consentTitle(what: ConsentNoticeProps['what']): string {
  const rec = what.includes('recording');
  const notes = what.includes('notes');
  if (rec && notes) return 'This call is being recorded and an AI agent is taking notes';
  if (rec) return 'This call is being recorded';
  return 'An AI agent is taking notes in this call';
}

/** The sentence under the title. */
export function consentText(what: ConsentNoticeProps['what'], by?: string): string {
  const things = namesText([what.includes('recording') ? 'the recording' : '', what.includes('notes') ? 'the notes' : ''].filter(Boolean));
  const who = by ? `${by} turned it on. ` : '';
  return `${who}Everyone in the call can see ${things} afterwards. Leave if you don't want to be included.`;
}

/** The recording and notes notice. See the module comment. */
export function ConsentNotice({ what, by, variant = 'dialog', open = false, onContinue, onLeave, onDismiss, className = '' }: ConsentNoticeProps) {
  const title = consentTitle(what);
  const text = consentText(what, by);
  if (variant === 'inline') {
    return (
      <Callout tone={what.includes('recording') ? 'danger' : 'neutral'} title={title} onDismiss={onDismiss} className={className}
        icon={what.includes('recording') ? <span className="strata-call-flag__dot" data-in-callout aria-hidden /> : undefined}>
        <span role="status">{text}</span>
      </Callout>
    );
  }
  return (
    <Dialog
      open={open} kind="confirm" title={title} body={text} confirmLabel="Continue" cancelLabel="Leave"
      onConfirm={() => onContinue?.()} onClose={() => onLeave?.()} focusCancel={false}
    />
  );
}
