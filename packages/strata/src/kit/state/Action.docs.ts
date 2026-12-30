import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'useAction',
  components: ['useAction'],
  summary: 'Every save, delete and run behaves the same way: one at a time (no double submit), an optional confirm, an optimistic change with rollback, a success toast in the kit\'s wording, the kit\'s failure toast or an `InlineError`, and Undo. From `@iluisa/strata/kit/state`.',
  variants: [
    { name: 'success', use: 'The toast\'s sentence, naming the thing done: "Run deleted".' },
    { name: 'optimistic', use: 'Change the screen now; return the rollback, called on failure or Undo.' },
    { name: 'undo', use: 'Undo on the success toast reverses a finished action.' },
    { name: 'deferred', use: 'Hold the action while its Undo toast is up (Undo Send); it is sent when the toast leaves any other way, the component unmounts or the page is hidden.' },
    { name: 'failure: \'inline\'', use: 'Leave `error` for an `InlineError` beside the control instead of a toast.' },
    { name: 'confirm', use: 'Ask with the kit\'s confirm dialog first; prefer Undo for a reversible delete.' },
  ],
  states: ['idle', 'pending (busy, further runs ignored)', 'succeeded (toast)', 'failed (rolled back, toast or inline)', 'held (deferred, Undo up)', 'undone'],
  do: [
    'Spread `buttonProps` on the button that runs it, so it shows busy while in flight.',
    'Offer Undo instead of a confirm for a delete that can be reversed.',
  ],
  dont: [
    'Raise your own toast beside it: the hook raises the one toast for the action.',
    'Use `deferred` for an action that must reach the server even if the tab closes at once; send it with `keepalive` or do not defer it.',
  ],
  a11y: [
    'Success and failure are said once: through the toast region, or the kit announcer when no region is mounted.',
    'Undo is a named button in the toast and says "Undone" when done.',
  ],
};
