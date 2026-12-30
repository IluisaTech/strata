/**
 * `SentenceRows` — rules read as sentences (pipeline stages, access rules,
 * serving rules).
 *
 * Each row is one rule written as a sentence: "Engineering → grafana · 443 ·
 * when the device passes checks". The nouns are `Term`s (ink, medium); the
 * words between them are muted. **Edit** turns a row (or every row) into the
 * caller's fields, and a **preview** Well beside it says what the edit does
 * ("+4 people gain grafana"), read out politely as it changes. Rows changed
 * and not yet published carry the violet edited edge, so it pairs with
 * `PendingChangesBar`.
 *
 * The caller owns the rule model and the fields; this owns the reading order,
 * the edit affordance, the edited mark and the preview's live region.
 */
import type { ReactNode } from 'react';
import { Button } from './Button';
import { Well } from './Panel';
import { EDITED_ROW_MARK } from './PendingChangesBar';

export interface SentenceRow {
  id: string;
  /** The rule as a sentence; wrap its nouns in `Term`. */
  sentence: ReactNode;
  /** The fields the row turns into while it is edited. */
  fields?: ReactNode;
  /** One muted line after the sentence: an `ActorLine`, "default". */
  meta?: ReactNode;
  /** The rule's name for its Edit button and its fields: "rule 2", "prod". */
  name?: string;
}

/**
 * A noun in a sentence row: who, what, where.
 *
 * @deprecated Since 0.2.0: use `KeyValues variant="sentence"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function Term({ children }: { children: ReactNode }) {
  return <span className="font-medium text-ink">{children}</span>;
}

/**
 * @deprecated Since 0.2.0: use `KeyValues variant="sentence"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function SentenceRows({
  label, rows, editing, onEditRow, editLabel = 'Edit', editedKeys, numbered = false,
  preview, previewLabel = 'What this changes', empty, className = '',
}: {
  /** The list's accessible name: "Access rules", "Stages". */
  label: string;
  rows: SentenceRow[];
  /** `true` turns every row into its fields; an id turns that row only. */
  editing?: boolean | string;
  /** Shows an Edit button on each row that has fields, while nothing is edited. */
  onEditRow?: (id: string) => void;
  editLabel?: string;
  /** Rows changed and not yet saved; they carry the edited mark. */
  editedKeys?: string[];
  /** A position before each rule ("First match wins"). */
  numbered?: boolean;
  /** The live preview of the edit, in a Well under the rows. */
  preview?: ReactNode;
  previewLabel?: string;
  /** Shown when there are no rows. */
  empty?: ReactNode;
  className?: string;
}) {
  const isEditing = (id: string) => editing === true || editing === id;
  const anyEditing = editing === true || (typeof editing === 'string' && editing !== '');
  return (
    <div className={`relative grid min-w-0 gap-3 ${className}`}>
      {rows.length === 0 ? (
        empty ?? null
      ) : (
        <ol aria-label={label} className="m-0 list-none p-0">
          {rows.map((r, i) => {
            const open = isEditing(r.id) && r.fields != null;
            const edited = editedKeys?.includes(r.id) ?? false;
            const name = r.name ?? `rule ${i + 1}`;
            return (
              <li
                key={r.id}
                data-edited={edited || undefined}
                data-editing={open || undefined}
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 border-b border-edge py-2.5 pl-2 last:border-b-0 ${edited ? EDITED_ROW_MARK : ''}`}
              >
                {open ? (
                  <fieldset className="col-span-2 m-0 grid min-w-0 gap-2 border-0 p-0">
                    <legend className="sr-only">{name}</legend>
                    {r.fields}
                  </fieldset>
                ) : (
                  <>
                    <p className="m-0 min-w-0 text-sm leading-6 text-ink-muted">
                      {edited && <span className="sr-only">Edited: </span>}
                      {numbered && <span className="mr-2 text-xs tabular-nums text-ink-faint">{i + 1}</span>}
                      {r.sentence}
                    </p>
                    {onEditRow && r.fields != null && !anyEditing ? (
                      <Button size="sm" variant="ghost" aria-label={`${editLabel} ${name}`} onClick={() => onEditRow(r.id)}>{editLabel}</Button>
                    ) : <span />}
                    {r.meta != null && <div className="col-span-2 text-xs text-ink-muted">{r.meta}</div>}
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {preview != null && (
        <Well label={previewLabel}>
          <div role="status" aria-live="polite" className="grid gap-1">{preview}</div>
        </Well>
      )}
    </div>
  );
}
