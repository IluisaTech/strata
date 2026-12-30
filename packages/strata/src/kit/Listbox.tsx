/**
 * `Listbox` — the popover picker for a rich option row.
 *
 * `Select` and `Listbox` are the same control underneath (`ListboxBase`): a
 * kit button that opens a kit list, never the operating system's popup. They
 * differ in what they take. `Select` takes `<option>` children and a form
 * `name`, and fires a real `change` event, so it drops in where a `<select>`
 * was; `Listbox` takes an `options` array whose rows can carry a hint, a
 * group and any React label, and calls `onChange(value)`.
 *
 * Prefer `Select` for a field in a form. Reach for `Listbox` when the option
 * is more than its label, or for an inline (`quiet`) picker in a sentence.
 * `SearchSelect` is for an entity out of many, with a search field.
 */
import { useId, useRef, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useFieldIds } from './Field';
import { ListboxBase } from './ListboxBase';

// ---------------------------------------------------------------------------
// The keyboard model is the WAI-ARIA select-only combobox
// (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/),
// implemented once in `ListboxBase`: Enter, Space, Up, Down, Home, End or a
// letter opens; Up/Down, Home/End, PageUp/PageDown and type-ahead move; Enter,
// Space or Tab picks; Escape closes. Focus never leaves the trigger.
//
// The trigger's name is its label and its value together (`aria-labelledby`
// naming the label and the value), so "Roleset, Owner" is read, never the
// label alone.
//
// Drop-in API: `value`, `onChange(value)`, `options: [{ value, label }]`.
// ---------------------------------------------------------------------------

export interface ListboxOption<T extends string = string> {
  value: T;
  label: ReactNode;
  /** Optional secondary text shown muted to the right of the label. */
  hint?: ReactNode;
  /** Disables interaction but keeps the option visible. */
  disabled?: boolean;
  /** A header the option is listed under. Consecutive options with the same group share one header. */
  group?: string;
}

export interface ListboxProps<T extends string = string> {
  /** The chosen option's `value`. Controlled: pass the new value back on `onChange`. */
  value: T;
  /** Called with the option the person picks. Disabled options cannot be picked. */
  onChange: (value: T) => void;
  /** The choices, in display order. Each may carry a `hint` and be `disabled`. */
  options: ListboxOption<T>[];
  /** The trigger's text while `value` matches no option. */
  placeholder?: string;
  /** When true, renders compact (smaller height and padding), for an inline
   *  selector such as a branch picker. */
  compact?: boolean;
  /** Stops the list from opening. */
  disabled?: boolean;
  className?: string;
  /** Override the rendered trigger label. By default the selected option's
   *  `label` is shown. Use this when the trigger should show an icon or
   *  custom layout that the listbox row doesn't. */
  triggerLabel?: ReactNode;
  /**
   * The control's name when no visible label names it (a toolbar picker). Read
   * before the chosen value ("Time range, Last 24 hours"). Inside a `Field`
   * the field's label names it and this is not needed.
   */
  ariaLabel?: string;
  /** The id of a visible label elsewhere on the page that names the control, when it is not inside a `Field`. */
  ariaLabelledBy?: string;
  /** Inline text with a chevron, no box: a selector inside a sentence or a
   *  section heading's row ("invoices ▾"). */
  quiet?: boolean;
}

export function Listbox<T extends string = string>({
  value, onChange, options, placeholder, compact, disabled, className, triggerLabel, ariaLabel, ariaLabelledBy, quiet,
}: ListboxProps<T>) {
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useFieldIds();
  const uid = useId();
  const valueId = `${uid}-value`;
  const ownLabelId = `${uid}-label`;

  const selected = options.find((o) => o.value === value) || null;
  // Who names the control: a caller's visible label, the enclosing Field's
  // label, or the caller's `ariaLabel` (drawn as visually hidden text).
  const labelId = ariaLabelledBy ?? field?.labelId ?? (ariaLabel ? ownLabelId : undefined);

  const triggerHeightCls = compact ? 'h-8 px-2.5' : 'px-3 py-2';
  const triggerTextCls = compact ? 'text-xs' : 'text-sm';

  return (
    <ListboxBase
      uid={uid}
      value={value}
      options={options.map((o) => ({ ...o, text: typeof o.label === 'string' ? o.label : String(o.value) }))}
      onPick={(v) => { if (v !== value) onChange(v as T); }}
      disabled={disabled}
      triggerRef={trigger}
      rootClassName={`relative ${className || ''}`}
      before={labelId === ownLabelId && <span id={ownLabelId} className="sr-only">{ariaLabel}</span>}
      triggerProps={{
        id: field && !ariaLabelledBy ? field.controlId : undefined,
        // The label, then the value: both are read.
        'aria-labelledby': labelId ? `${labelId} ${valueId}` : undefined,
        'aria-describedby': field && !ariaLabelledBy ? field.describedBy : undefined,
      }}
      triggerClassName={(open) => (quiet
        ? `inline-flex max-w-full items-center gap-1 control-focus rounded-sm h-8 text-small text-left ${disabled ? 'text-ink-faint cursor-not-allowed' : 'text-ink-muted hover:text-ink'}`
        : `w-full inline-flex items-center justify-between gap-2 control-focus rounded-md border transition-colors text-left text-ink ${triggerHeightCls}  ${triggerTextCls}  ${
          disabled
            ? 'border-edge bg-neutral-bg text-ink-faint cursor-not-allowed'
            : open
              ? 'border-edge-hover bg-panel'
              : 'border-edge-control bg-panel'
        }`)}
      triggerChildren={(open) => (
        <>
          <span id={valueId} className={quiet ? 'truncate min-w-0' : 'truncate flex-1 min-w-0'}>
            {triggerLabel ?? selected?.label ?? <span className="text-ink-faint">{placeholder || 'Select…'}</span>}
          </span>
          <ChevronDown aria-hidden className={`w-3.5 h-3.5 text-ink-faint shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        </>
      )}
      // A quiet picker's list lines up with its end edge (it sits at the end of a heading's row) and
      // sizes to its rows; a boxed one is as wide as its trigger.
      panelWidth={quiet ? 'min' : 'match'}
      panelAlign={quiet ? 'end' : 'start'}
      panelMinWidth={quiet ? 192 : 0}
      panelClassName={quiet ? 'w-max' : ''}
      listLabelledBy={labelId}
      listLabel={placeholder}
    />
  );
}
