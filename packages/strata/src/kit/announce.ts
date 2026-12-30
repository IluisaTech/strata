/**
 * The kit's one announcer: a text-only root mounted directly under `<body>`,
 * holding a polite and an assertive live region, visually hidden.
 *
 * It never holds a control, and an open modal never makes it inert, so what is
 * said while a modal is open is still read. Everything else outside a modal is
 * inert, live regions included (a live region that holds a control, such as
 * `ErrorState`'s Retry or a toast's Dismiss, would otherwise be reachable
 * behind the dialog). While a modal is open, text that changes in a live region
 * behind it is said here instead (`useDialogFocus` forwards it), so a toast, a
 * route announcement, a log line or an error raised behind a dialog is still
 * heard, once.
 *
 * Kit parts also use `announce()` to say something that has no visible live
 * region of its own ("Repository cleared"). Tests read what was said with
 * `announcerText()` from `@iluisa/strata/kit/testing`.
 */

/** The attribute on the announcer root. A modal keeps this element live. */
export const ANNOUNCER = 'data-strata-announcer';

const HIDDEN = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap';

export type Politeness = 'polite' | 'assertive';

/**
 * The announcer root, created on first use. Returns null with no document
 * (server rendering).
 */
export function announcerRoot(): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  let root = document.body.querySelector<HTMLElement>(`:scope > [${ANNOUNCER}]`);
  if (root) return root;
  root = document.createElement('div');
  root.setAttribute(ANNOUNCER, '');
  root.setAttribute('style', HIDDEN);
  for (const politeness of ['polite', 'assertive'] as const) {
    const region = document.createElement('div');
    // `status` is polite and `alert` assertive by default; both are atomic.
    region.setAttribute('role', politeness === 'polite' ? 'status' : 'alert');
    region.setAttribute('aria-live', politeness);
    region.setAttribute('aria-atomic', 'true');
    region.setAttribute(`data-announce-${politeness}`, '');
    root.appendChild(region);
  }
  document.body.appendChild(root);
  return root;
}

/**
 * Says `message` through the announcer. The same message twice in a row is
 * still read (a trailing no-break space alternates, so the text changes).
 */
export function announce(message: string, politeness: Politeness = 'polite'): void {
  const text = message.replace(/\s+/g, ' ').trim();
  if (!text) return;
  const existed = typeof document !== 'undefined' && !!document.body?.querySelector(`:scope > [${ANNOUNCER}]`);
  const root = announcerRoot();
  const region = root?.querySelector<HTMLElement>(`[data-announce-${politeness}]`);
  if (!region) return;
  const say = () => { region.textContent = region.textContent === text ? `${text} ` : text; };
  // A live region must be in the page before its text changes, or the change is not read:
  // a root made just now gets its text a moment later.
  if (existed) say();
  else setTimeout(() => {
    // A later announcement may already have used this live region.
    if (!region.textContent) say();
  }, 50);
}

/** What the announcer says now, polite then assertive. For tests and gates. */
export function announcerText(politeness?: Politeness): string {
  const root = typeof document === 'undefined' ? null : document.body?.querySelector(`:scope > [${ANNOUNCER}]`);
  if (!root) return '';
  const read = (p: Politeness) => (root.querySelector(`[data-announce-${p}]`)?.textContent ?? '').replace(/ /g, '').trim();
  return politeness ? read(politeness) : [read('polite'), read('assertive')].filter(Boolean).join(' ');
}
