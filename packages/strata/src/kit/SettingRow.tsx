/**
 * `SettingRow`: one setting on a settings page. Its name, a line of help and
 * what is in force now ("Now: 72 hours · from the organization") on the left,
 * its control on the right; stacked when the box is narrow.
 *
 *   <SettingRows variant="boxed">
 *     <SettingRow label="Release-age wait" help="Hold updates this long after release." now="72 hours" source="from the organization">
 *       {(a11y) => <Select {...a11y} value={mode} onChange={…}>…</Select>}
 *     </SettingRow>
 *     <SettingRow label="Group updates" now="Off">{(a11y) => <Select {...a11y} …/>}</SettingRow>
 *   </SettingRows>
 *
 * The control is named by the label and described by the help and the "Now"
 * line. Pass a function and spread what it is given (`id`,
 * `aria-labelledby`, `aria-describedby`) on the control; pass a node (a group
 * of controls) and the control column is a group with the same name.
 *
 * `SettingRows` holds a list of them with a hairline between: `boxed` draws
 * the list in a bordered box with the rows inset (GitHub's settings), `flush`
 * puts it straight on the page with no inset, beside the kit's own `Switch`
 * rows. A row outside `SettingRows` takes its own `variant`.
 *
 * The styles are plain CSS (`SettingRow.css`, classes `strata-setting-row*`).
 */
import { createContext, useContext, useId, type ReactNode } from 'react';

export type SettingRowVariant = 'flush' | 'boxed';

/** What a function child spreads on its control. */
export interface SettingControlA11y {
  id: string;
  'aria-labelledby': string;
  'aria-describedby'?: string;
}

const VariantContext = createContext<SettingRowVariant | null>(null);

export interface SettingRowProps {
  /** The setting's name. */
  label: ReactNode;
  /** One line of guidance: a constraint or a consequence, not the concept. */
  help?: ReactNode;
  /** The value in force now, drawn "Now: {now}". */
  now?: ReactNode;
  /** Where `now` comes from ("from the organization", "default"), drawn after it. */
  source?: ReactNode;
  /** The control: a function given the ids to spread on it, or a node (a group of controls). */
  children: ReactNode | ((a11y: SettingControlA11y) => ReactNode);
  /** `flush` (no inset) or `boxed` (inset, for a bordered list). Default: the `SettingRows` around it, else `flush`. */
  variant?: SettingRowVariant;
  /** Greys the words; the control takes its own `disabled`. */
  disabled?: boolean;
  className?: string;
}

export function SettingRow({ label, help, now, source, children, variant, disabled = false, className = '' }: SettingRowProps) {
  const inherited = useContext(VariantContext);
  const id = useId();
  const labelId = `${id}-label`;
  const helpId = help != null ? `${id}-help` : undefined;
  const nowId = now != null ? `${id}-now` : undefined;
  const describedBy = [helpId, nowId].filter(Boolean).join(' ') || undefined;
  const a11y: SettingControlA11y = { id: `${id}-control`, 'aria-labelledby': labelId, ...(describedBy ? { 'aria-describedby': describedBy } : {}) };
  const asFunction = typeof children === 'function';
  return (
    <div
      className={`strata-setting-row ${className}`.trim()}
      data-variant={variant ?? inherited ?? 'flush'}
      data-disabled={disabled ? '' : undefined}
    >
      <div className="strata-setting-row__body">
      <div className="strata-setting-row__text">
        {asFunction
          ? <label id={labelId} htmlFor={a11y.id} className="strata-setting-row__label">{label}</label>
          : <span id={labelId} className="strata-setting-row__label">{label}</span>}
        {help != null && <p id={helpId} className="strata-setting-row__help">{help}</p>}
        {now != null && (
          <p id={nowId} className="strata-setting-row__now">
            Now: <span className="strata-setting-row__value">{now}</span>
            {source != null && <> · {source}</>}
          </p>
        )}
      </div>
      {asFunction
        ? <div className="strata-setting-row__control">{(children as (a: SettingControlA11y) => ReactNode)(a11y)}</div>
        : <div className="strata-setting-row__control" role="group" aria-labelledby={labelId} aria-describedby={describedBy}>{children}</div>}
      </div>
    </div>
  );
}

export interface SettingRowsProps {
  /** `boxed`: a bordered box with the rows inset. `flush` (default): on the page, no inset. */
  variant?: SettingRowVariant;
  children: ReactNode;
  className?: string;
}

export function SettingRows({ variant = 'boxed', children, className = '' }: SettingRowsProps) {
  return (
    <VariantContext.Provider value={variant}>
      <div className={`strata-setting-rows ${className}`.trim()} data-variant={variant}>{children}</div>
    </VariantContext.Provider>
  );
}
