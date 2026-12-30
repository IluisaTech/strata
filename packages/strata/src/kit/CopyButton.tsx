/**
 * Copy a value.
 *
 * One copy control for anything worth copying (a command, an id, a URL, a
 * token shown once). The clipboard API with the select-and-copy
 * fallback (`copyText`); "Copied" for two seconds, said once to assistive
 * technology; a refused copy says how to copy by hand.
 *
 *  - `variant="icon"` (default): a square glyph button, for beside a value.
 *  - `variant="text"`: the glyph and the label ("Copy"), for a control row.
 */
import { Check, Copy } from 'lucide-react';
import { Button } from './Button';
import { useCopy } from './CommandBlock';

export interface CopyButtonProps {
  /** What goes on the clipboard. */
  value: string;
  /** The button's words (`text`) and the start of its name: "Copy". */
  label?: string;
  /** What is copied, for the name: "Copy the cluster id". */
  what?: string;
  /** `icon` (default): a square ghost glyph button, for beside a value. `text`: the glyph and the label, for a control row. */
  variant?: 'icon' | 'text';
  /** `sm` (default) or `md`, as `Button`'s sizes. */
  size?: 'sm' | 'md';
  /** Called once the value is on the clipboard (a show-once secret the page tracks). */
  onCopied?: () => void;
  className?: string;
}

const FAILED = 'Could not copy. Select the text and copy it.';

export function CopyButton({ value, label = 'Copy', what, variant = 'icon', size = 'sm', onCopied, className = '' }: CopyButtonProps) {
  const [state, copy] = useCopy(onCopied);
  const name = what ? `${label} ${what}` : label;
  const glyph = state === 'copied'
    ? <Check aria-hidden className="h-3.5 w-3.5 text-success" />
    : <Copy aria-hidden className="h-3.5 w-3.5" />;
  return (
    <span data-copy-button={variant} className={`relative inline-flex items-center gap-1.5 ${className}`}>
      {variant === 'icon'
        ? (
          <Button size={size === 'sm' ? 'icon-sm' : 'icon'} variant="ghost" onClick={() => copy(value)} aria-label={state === 'copied' ? 'Copied' : name}>
            {glyph}
          </Button>
        )
        : (
          <Button size={size} onClick={() => copy(value)} icon={glyph} aria-label={state === 'idle' && what ? name : undefined}>
            {state === 'copied' ? 'Copied' : label}
          </Button>
        )}
      <span role="status" className="sr-only">{state === 'copied' ? 'Copied' : state === 'failed' ? FAILED : ''}</span>
      {state === 'failed' && <span className="text-xs text-danger">{FAILED}</span>}
    </span>
  );
}
