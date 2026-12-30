/**
 * `TypedConfirm` — a confirm you have to type the name into (delete a
 * cluster, isolate an environment).
 *
 * For the few actions that destroy or cut off something other people depend
 * on. The dialog says what will happen in one or two sentences, asks for the
 * thing's name, and keeps the action disabled until the name matches exactly
 * (case and all; spaces at the ends are forgiven). Enter runs it once the name
 * matches. A failure stays in the dialog, under the field, so the person can
 * retry or cancel without losing what they typed.
 *
 * Built on the kit `Modal`, so it has the one focus contract: focus goes to the
 * field on open and back to the trigger on close, Escape cancels.
 */
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field, Input } from './Field';

/** True when what was typed is the name. Exact, except for spaces at the ends. */
export function typedMatches(typed: string, name: string): boolean {
  return name.length > 0 && typed.trim() === name.trim();
}

/**
 * @deprecated Since 0.2.0: use `Dialog kind="confirm" requireText=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function TypedConfirm({
  open, title, name, body, confirmLabel, onConfirm, onCancel, busy = false, error, tone = 'danger', fieldLabel,
}: {
  open: boolean;
  /** The question: "Delete rack-07?". */
  title: string;
  /** The name to type, shown in the field's label. */
  name: string;
  /** What will happen and what cannot be undone. */
  body?: ReactNode;
  /** The verb: "Delete cluster", "Isolate". */
  confirmLabel: string;
  /** Runs the action. The dialog stays open while `busy`; the caller closes it. */
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** The last attempt failed: one sentence from the error contract. */
  error?: ReactNode;
  /** `danger` (default) fills the action in danger; `default` is the action fill. */
  tone?: 'danger' | 'default';
  /** Better words than "Type <name> to confirm". */
  fieldLabel?: ReactNode;
}) {
  // Hooks first: `Modal` returns null when closed (React #310).
  const [typed, setTyped] = useState('');
  useEffect(() => { if (open) setTyped(''); }, [open]);

  const ok = typedMatches(typed, name);
  // No form element: it may be opened from inside the caller's form, and a nested
  // form submits the outer one. Enter in the field and the click share a path.
  const submit = () => {
    if (ok && !busy) onConfirm();
  };
  const onFieldKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  };

  return (
    <Modal open={open} title={title} onClose={busy ? () => {} : onCancel}>
      <div className="grid gap-4" data-typed-confirm>
        {body != null && <div className="text-sm leading-relaxed text-ink">{body}</div>}
        <Field
          label={fieldLabel ?? <>Type <span className="font-mono">{name}</span> to confirm</>}
          error={error}
        >
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={onFieldKey}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="off"
            className="font-mono"
          />
        </Field>
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button
            type="button"
            onClick={submit}
            variant="primary"
            tone={tone === 'danger' ? 'danger' : undefined}
            disabled={!ok}
            busy={busy}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
