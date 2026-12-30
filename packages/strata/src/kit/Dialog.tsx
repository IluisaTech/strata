/**
 * A modal form or a confirm.
 *
 * One dialog for three: `Modal` (a form in a dialog), `TypedConfirm` (type the
 * name to confirm) and a yes/no question (with the promise-returning
 * `confirmDialog()`).
 *
 *  - `kind="form"` (default): the title, the caller's content and, when given,
 *    a `footer` row pinned under the scrolling body, with `error` above it.
 *    The focus contract is `useDialogFocus`'s: focus moves in, Tab stays
 *    inside, Escape closes, focus goes back on close. The scrim closes it
 *    only while nothing has been typed (`dirty`).
 *  - `kind="confirm"`: the question (`title`), what will happen (`body`) and
 *    two buttons. `tone="danger"` draws the body with the danger rule and the
 *    action in danger. `requireText` asks for the name to be typed first.
 *
 * `confirmDialog({...})` opens a confirm from anywhere and resolves `true` or
 * `false`; mount one `<DialogHost />` at the app root. `noticeDialog` is the
 * one-button form ("OK").
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Field, Input } from './Field';
import { Modal } from './Modal';
import { typedMatches } from './TypedConfirm';
import { registerTestReset } from './internal/testResets';

export interface DialogProps {
  /** Whether the dialog is shown. The caller holds this and sets it false in `onClose`. */
  open: boolean;
  /** The dialog's name; for a confirm, the question ("Delete rack-07?"). */
  title: string;
  /** Closes it (Escape, the scrim, Cancel). Ignored while `busy`. */
  onClose: () => void;
  /**
   * `form` (default): the title, `children` and an optional `footer`.
   * `confirm`: the question, `body` and a Cancel and confirm button pair.
   */
  kind?: 'form' | 'confirm';
  /** `danger`: an action that destroys or cannot be undone. */
  tone?: 'default' | 'danger';
  /** `kind="form"`: the width. */
  size?: 'md' | 'lg' | 'xl' | 'full';
  /** `kind="form"`: the content. `kind="confirm"`: drawn under the body. */
  children?: ReactNode;
  /** `kind="form"`: the buttons row, pinned under the content: it never scrolls away in a tall form. */
  footer?: ReactNode;
  /**
   * `kind="form"`: the form holds input that closing would lose, so a click on
   * the scrim does nothing (Escape and Cancel still close). By default the
   * dialog notices typing in its own fields (any `input` event inside it) and
   * resets when it closes; pass it when your form knows better (a picker that
   * fires no `input` event, or a draft that was saved).
   */
  dirty?: boolean;
  /**
   * `kind="form"`: whether a click on the scrim closes the dialog, asked at the
   * click when it is a function (`() => !picked.length`). Given, it decides
   * alone and `dirty` is not consulted; absent, the scrim closes unless the
   * form is dirty. Escape and Cancel still close.
   */
  closeOnScrim?: boolean | (() => boolean);
  /** `kind="form"`: the id of the text that says what the dialog is about, read with its name. */
  describedBy?: string;
  /** `kind="confirm"`: what will happen, and what cannot be undone. */
  body?: ReactNode;
  /** `kind="confirm"`: the verb ("Delete cluster"). With `acknowledgeOnly`, "OK" unless set. @default "Confirm" */
  confirmLabel?: string;
  /** `kind="confirm"`: the Cancel button's label. @default "Cancel" */
  cancelLabel?: string;
  /** `kind="confirm"`: runs the action. The dialog stays open while `busy`; the caller closes it. */
  onConfirm?: () => void;
  /**
   * The action is running. The confirm button shows a spinner, Cancel is
   * disabled, and Escape and the scrim do not close the dialog.
   */
  busy?: boolean;
  /** The last attempt failed: one sentence (under the field, under the body, or with a form's `footer`, just above its buttons). */
  error?: ReactNode;
  /** `kind="confirm"`: the exact text to type before the action is enabled (folds `TypedConfirm`). */
  requireText?: string;
  /** `kind="confirm"` with `requireText`: the field's label, in your own words. @default "Type <name> to confirm" */
  requireLabel?: ReactNode;
  /**
   * `kind="confirm"`: where focus starts. `true`: Cancel, the least destructive
   * action; `false`: the action. A typed confirm starts in its field either way.
   * @default true with tone="danger", else false
   */
  focusCancel?: boolean;
  /** `kind="confirm"`: one button only ("OK"), for a notice. */
  acknowledgeOnly?: boolean;
}

function ConfirmBody({
  title, body, tone, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm, onClose, busy = false, error,
  requireText, requireLabel, focusCancel = tone === 'danger', acknowledgeOnly = false, open, children, bodyId,
}: DialogProps & { bodyId: string }) {
  const [typed, setTyped] = useState('');
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) setTyped(''); }, [open]);
  useEffect(() => {
    if (!open || requireText) return undefined;
    const id = setTimeout(() => (focusCancel && !acknowledgeOnly ? cancelRef : confirmRef).current?.focus(), 0);
    return () => clearTimeout(id);
  }, [open, focusCancel, acknowledgeOnly, requireText]);
  const ok = !requireText || typedMatches(typed, requireText);
  const danger = tone === 'danger';
  // No form element: a kit component may be opened from inside the caller's form,
  // and a nested form submits the outer one. Enter in the field and the
  // button's click take the same path.
  const submit = () => {
    if (ok && !busy) onConfirm?.();
  };
  const onFieldKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  };
  return (
    <div role="group" className="grid gap-4" data-dialog-confirm aria-label={title}>
      {body != null && (
        danger
          ? (
            // The warning lands with weight (`gravity`, the emphasis curve): the box arrives as the dialog settles; the words are at full contrast at once.
            <div data-motion="gravity" data-dialog-warning className="flex items-start gap-2.5 -mb-1 rounded-md border border-edge bg-panel px-3.5 py-2 text-sm leading-relaxed text-ink">
              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <div id={bodyId} className="min-w-0">{body}</div>
            </div>
          )
          : <div id={bodyId} className="text-sm leading-relaxed text-ink">{body}</div>
      )}
      {children}
      {requireText && (
        <Field label={requireLabel ?? <>Type <span className="font-mono">{requireText}</span> to confirm</>} error={error}>
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={onFieldKey}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="off"
            // Not `autoFocus`: that fires during commit, before the focus hook has recorded the opener.
            data-autofocus
            className="font-mono"
          />
        </Field>
      )}
      {!requireText && error && <p role="alert" data-motion="alert" className="text-small text-danger">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        {!acknowledgeOnly && <Button ref={cancelRef} variant="ghost" onClick={onClose} disabled={busy}>{cancelLabel}</Button>}
        <Button
          ref={confirmRef}
          type="button"
          onClick={submit}
          variant="primary"
          tone={danger ? 'danger' : undefined}
          disabled={!ok}
          busy={busy}
        >
          {acknowledgeOnly && confirmLabel === 'Confirm' ? 'OK' : confirmLabel}
        </Button>
      </div>
    </div>
  );
}

export function Dialog(props: DialogProps) {
  const { open, title, onClose, kind = 'form', size = 'md', children, footer, busy = false, error } = props;
  const close = busy ? () => {} : onClose;
  // A confirm's body is its description: read with the question, as an alert dialog's message is.
  const bodyId = useId();
  // Typed input in a form: the scrim stops closing it (Radix's `onInteractOutside` preventDefault; SwiftUI's
  // `interactiveDismissDisabled`). Escape and Cancel are deliberate and still close.
  const [edited, setEdited] = useState(false);
  useEffect(() => { if (!open) setEdited(false); }, [open]);
  const dirty = props.dirty ?? edited;
  const form = kind !== 'confirm';
  const hasError = error != null && error !== false && error !== '';
  const formFooter = form && (footer || hasError)
    ? (
      <div className="grid gap-3">
        {hasError && <p role="alert" data-motion="alert" data-dialog-error className="text-small text-danger">{error}</p>}
        {footer && <div className="flex items-center justify-end gap-2">{footer}</div>}
      </div>
    )
    : undefined;
  return (
    <Modal
      open={open}
      title={title}
      onClose={close}
      size={form ? size : 'md'}
      describedBy={!form ? (props.body != null ? bodyId : undefined) : props.describedBy}
      footer={formFooter}
      closeOnScrim={form && props.closeOnScrim !== undefined ? props.closeOnScrim : !(form && dirty)}
    >
      {!form
        ? <ConfirmBody {...props} onClose={close} bodyId={bodyId} />
        : (
          <div data-dialog-form onInputCapture={() => { if (!edited) setEdited(true); }}>
            {children}
          </div>
        )}
    </Modal>
  );
}

/* --------------------------------------------------------------------------
 * A confirm from anywhere, as a promise: `confirmDialog()`. One dialog at a
 * time, in the order asked; a host that unmounts settles what it held as
 * `false`.
 */

export interface ConfirmOptions {
  /** The question, naming the thing: "Delete payments?". */
  title: string;
  /** What happens, in a sentence or two: the consequence, not a restatement of the title. */
  body?: ReactNode;
  /** The confirm button's label, a verb: "Delete". @default "Confirm" */
  confirmLabel?: string;
  /** The cancel button's label. @default "Cancel" */
  cancelLabel?: string;
  /** `'danger'` for a destructive action: the confirm button takes the danger tone. */
  tone?: 'default' | 'danger';
  /** A name the person types to enable confirm (for a delete that cannot be undone). */
  requireText?: string;
  /** Where focus starts: `true` Cancel, `false` the action. A typed confirm starts in its field. @default true with tone: 'danger' */
  focusCancel?: boolean;
}

interface Pending extends ConfirmOptions { id: number; acknowledgeOnly?: boolean; resolve: (ok: boolean) => void }

let queue: Pending[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function enqueue(options: ConfirmOptions, acknowledgeOnly: boolean): Promise<boolean> {
  // A promise nobody can settle means the action silently never happens: the safe
  // direction, but an invisible bug. It resolves once a host mounts.
  if (hosts.length === 0 && import.meta.env?.DEV) console.warn('confirmDialog: no DialogHost is mounted; the dialog opens when one mounts. Mount one, at the app root.');
  return new Promise<boolean>((resolve) => {
    queue = [...queue, { ...options, acknowledgeOnly, id: nextId++, resolve }];
    emit();
  });
}

function settle(id: number, ok: boolean) {
  const item = queue.find((p) => p.id === id);
  if (!item) return;
  queue = queue.filter((p) => p.id !== id);
  emit();
  item.resolve(ok);
}

/** Opens a confirm. Resolves `true` when the person confirms, `false` on Cancel, Escape or a click on the scrim. Needs a `DialogHost` mounted once. For a one-button notice use `noticeDialog`; for your own type-the-name label (`requireLabel`), render `<Dialog kind="confirm">`. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return enqueue(options, false);
}

/** `noticeDialog`'s options: a confirm's, with one button and no Cancel. */
export interface NoticeOptions {
  /** What the person needs to know, naming the thing: "Export finished". */
  title: string;
  /** The detail, in a sentence or two. */
  body?: ReactNode;
  /** The one button's label. @default "OK" */
  confirmLabel?: string;
  /** The same as `confirmLabel` (the name some products already use); `confirmLabel` wins when both are set. */
  dismissLabel?: string;
  /** `'danger'` when the news is bad: the button takes the danger tone. */
  tone?: 'default' | 'danger';
}

/**
 * Opens a one-button notice ("OK"): something the person must read before
 * going on. Resolves `true` when acknowledged, `false` on Escape or a click
 * on the scrim. Needs a `DialogHost` mounted once. A notice that need not
 * stop the work is a toast (`pushToast`).
 */
export function noticeDialog(options: NoticeOptions): Promise<boolean> {
  const { dismissLabel, ...rest } = options;
  return enqueue({ ...rest, confirmLabel: rest.confirmLabel ?? dismissLabel }, true);
}

/** Drops every queued dialog, settling each as `false` (the last host unmounting; tests, through `kit/testing`). */
function cancelAll(): void {
  const held = queue;
  queue = [];
  emit();
  held.forEach((p) => p.resolve(false));
}

registerTestReset('dialogs', cancelAll);

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => queue;

/** The mounted hosts, in mount order. Only the first renders. */
let hosts: number[] = [];
let nextHost = 1;
const activeHost = () => hosts[0] ?? 0;

/**
 * Renders the head of the `confirmDialog()` queue. Mount one, at the app root.
 * A second host is inert (it renders nothing and warns in development), so a
 * pasted example that mounts its own never opens a second dialog; when the
 * first unmounts, the next takes over. Pending dialogs are cancelled only
 * when the last host unmounts.
 */
export function DialogHost() {
  const items = useSyncExternalStore(subscribe, snapshot, snapshot);
  const active = useSyncExternalStore(subscribe, activeHost, activeHost);
  const [me] = useState(() => nextHost++);
  useEffect(() => {
    hosts = [...hosts, me];
    if (hosts.length > 1 && import.meta.env?.DEV) console.warn('DialogHost: another DialogHost is already mounted. This one renders nothing; mount one, at the app root.');
    emit();
    return () => {
      hosts = hosts.filter((h) => h !== me);
      if (hosts.length) emit();
      else cancelAll();
    };
  }, [me]);
  const head = items[0];
  if (!head || active !== me || typeof document === 'undefined') return null;
  return createPortal(
    <Dialog
      key={head.id}
      open
      kind="confirm"
      title={head.title}
      body={head.body}
      tone={head.tone}
      confirmLabel={head.confirmLabel}
      cancelLabel={head.cancelLabel}
      requireText={head.requireText}
      focusCancel={head.focusCancel}
      acknowledgeOnly={head.acknowledgeOnly}
      onConfirm={() => settle(head.id, true)}
      onClose={() => settle(head.id, false)}
    />,
    document.body,
  );
}
