/**
 * One form family: `Field` + `Input` / `Select` / `Textarea` / `Checkbox` /
 * `Radio` / `Switch`, with one label / help / error layout.
 *
 * Every control wears the kit's chrome, not the OS's: an unstyled native radio
 * or checkbox is the brightest thing on a settings page, and draws the eye away
 * from what is being set.
 *
 * The contract, in one place:
 *  - the label is a real `<label>` bound to the control by id;
 *  - `help` renders *outside* the label, because a hint inside one becomes
 *    part of the accessible name and is then read on every focus;
 *  - `error` is the field's own sentence, announced, and it replaces the help
 *    rather than stacking under it;
 *  - `required` is marked visually and in the accessibility tree.
 */
import { Children, Fragment, createContext, isValidElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, forwardRef, type ReactNode,
  type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Check, ChevronDown, Upload } from 'lucide-react';
import { useAbout } from './Surfaces';
import { ListboxBase, type EngineOption } from './ListboxBase';

interface FieldCtx {
  controlId: string; describedBy?: string; invalid: boolean; required: boolean;
  /** A control's own failed check (a `Select`'s `required`), shown as the error until it is cleared with `null`. */
  report?: (message: string | null) => void;
}
const Ctx = createContext<FieldCtx | null>(null);
/** The radio group name a `FormSection` gives the radios inside it that name none. */
const RadioNameCtx = createContext<string | undefined>(undefined);

/** Label + control + one line of help or one error. */
export function Field({
  label, help, error, required = false, htmlFor, hideLabel = false, children, className = '',
}: {
  /** The field's name, drawn as a real `<label>` bound to the control. */
  label: ReactNode;
  /**
   * Keeps the label for screen readers and hides it from the eye. Only where the place already says what the
   * field is (a search box in a panel headed "Search"); the placeholder never stands in for a label. Defaults to `false`.
   */
  hideLabel?: boolean;
  /** One line of guidance under the control, outside the label so it is not read as part of the name. Hidden while `error` is set. */
  help?: ReactNode;
  /** The field's own failure sentence. Replaces `help` while it is set. */
  error?: ReactNode;
  /** Marks the label with an asterisk and sets `required` on the control inside. Defaults to `false`. */
  required?: boolean;
  /** Only when the control cannot take the generated id (a composite picker). */
  htmlFor?: string;
  /** The control: an `Input`, `Select` or `Textarea` picks up the field's id, description and invalid state on its own. */
  children: ReactNode;
  className?: string;
}) {
  const auto = useId();
  const controlId = htmlFor ?? `f-${auto}`;
  const msgId = `${controlId}-msg`;
  // The caller's error wins; a control's own failed check shows until it is fixed.
  const [reported, setReported] = useState<string | null>(null);
  const failed = error ?? reported ?? undefined;
  const hasMsg = !!(failed ?? help);
  return (
    <Ctx.Provider value={{ controlId, describedBy: hasMsg ? msgId : undefined, invalid: !!failed, required, report: setReported }}>
      <div className={className}>
        <label id={`${controlId}-label`} htmlFor={controlId} className={hideLabel ? 'sr-only' : 'block text-small font-medium text-ink mb-1.5'}>
          {label}
          {required && <span className="text-danger ml-1" aria-hidden>*</span>}
        </label>
        {children}
        {hasMsg && (
          <p
            id={msgId}
            className={`mt-1.5 text-xs leading-relaxed ${failed ? 'text-danger' : 'text-ink-faint'}`}
            role={failed ? 'alert' : undefined}
          >
            {failed ?? help}
          </p>
        )}
      </div>
    </Ctx.Provider>
  );
}

/**
 * Shared control chrome. One border, one focus state, one height. Focus is
 * the control's own (`control-focus`: the border turns the accent and a 3px
 * halo hugs it), not the global outline drawn 2px outside the border.
 */
const CONTROL =
  'control-focus w-full s-corner-control border bg-panel text-sm text-ink placeholder:text-ink-faint '
  + 'transition-colors disabled:bg-neutral-bg disabled:text-ink-faint disabled:cursor-not-allowed';

function controlClass(invalid: boolean, extra = '') {
  // A read-only value is not a control to
  // operate, so it keeps the quieter edge instead of the heaviest outline on the page.
  // An invalid field's border is the danger ink, not the pale danger rule: it is still the edge the field is found by (3:1).
  return `${CONTROL} ${invalid ? 'border-danger' : 'border-edge-control [&[readonly]]:border-edge-strong'} ${extra}`;
}

function useField() {
  return useContext(Ctx);
}

/**
 * The enclosing `Field`'s ids, for a composite picker (`Listbox`,
 * `SearchSelect`) that names its trigger from the field's label plus its own
 * value: `labelId` is the label's id. Null outside a `Field`.
 */
export function useFieldIds(): { controlId: string; labelId: string; describedBy?: string; invalid: boolean; required: boolean } | null {
  const f = useContext(Ctx);
  return f ? { controlId: f.controlId, labelId: `${f.controlId}-label`, describedBy: f.describedBy, invalid: f.invalid, required: f.required } : null;
}

/**
 * Adornment slots.
 *
 * An adornment is positioned against the input's own box, so the field owns
 * the slot and pads the input for it: a long query never slides underneath a
 * clear button.
 *
 * `prefix` is for a glyph (a search icon); `suffix` takes a glyph *or* a
 * control (a clear button, a reveal-password toggle) — pass a
 * `Button size="icon-sm" variant="ghost"`, and the field makes room for it.
 */
/**
 * A titled group of fields inside a form.
 *
 * The weight ladder a form reads in: the overlay or page title, then a
 * section legend (14px semibold, ink), then a field label (13px medium, ink),
 * then help (12px, faint). Group a long form under headings rather than one
 * undifferentiated column of labels. Consecutive sections are divided by a
 * rule.
 */
export function FormSection({
  title, description, children, className = '', explain,
}: {
  /** The group's legend, drawn above its fields. */
  title: ReactNode;
  /** One sentence under the legend: what this group decides. Behind the "?" unless it is a fact, a status or a consequence. */
  description?: ReactNode;
  /** The group's fields. */
  children: ReactNode;
  className?: string;
  /**
   * Where `description` goes: `inline` always shows it under the legend,
   * `toggle` always puts it behind the "?". Unset, the kit decides from the text.
   */
  explain?: 'toggle' | 'inline';
}) {
  const about = useAbout(description, explain);
  // Unique per section, so two copies of the same form on one page are two groups.
  const radioName = useId();
  return (
    <fieldset data-form-section className={`min-w-0 space-y-4 [&+&]:border-t [&+&]:border-edge [&+&]:pt-5 ${className}`}>
      <legend className="flex items-center gap-1 text-sm font-semibold text-ink">{title}{about.button}</legend>
      {about.paragraph('!mt-0.5 text-small leading-relaxed text-ink-muted')}
      <RadioNameCtx.Provider value={radioName}>{children}</RadioNameCtx.Provider>
    </fieldset>
  );
}

export const Input = forwardRef<
  HTMLInputElement,
  // `prefix` is an RDFa attribute on every HTML element and is typed
  // `string`, so it has to be taken off the DOM props before the kit can mean
  // something else by it.
  Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> & {
    /** A glyph inside the field's left edge, such as a search icon. Decorative: hidden from assistive technology. The input is padded to clear it. */
    prefix?: ReactNode;
    /**
     * A glyph or a small control inside the field's right edge, such as a clear
     * button (`Button size="icon-sm" variant="ghost"`). The input is padded to
     * clear it, and a search field's native clear control is hidden.
     */
    suffix?: ReactNode;
    /** Layout of the wrapper when an adornment is present. */
    containerClassName?: string;
    /** A 28px field with small text, for an inline row of small actions (as `Select compact`). Default `false`. */
    compact?: boolean;
  }
>(
  function Input({ className = '', prefix, suffix, containerClassName = 'w-full', compact = false, ...rest }, ref) {
    const f = useField();
    const input = (
      <input
        ref={ref}
        id={f?.controlId}
        aria-describedby={f?.describedBy}
        aria-invalid={f?.invalid || undefined}
        required={f?.required}
        // With a `suffix` (a clear
        // button) a search field's native cancel ✕ is hidden, so WebKit and
        // Blink do not draw two clear controls side by side.
        className={`${controlClass(!!f?.invalid, compact ? 'h-7 !text-xs' : 'h-8')} ${prefix ? 'pl-9' : compact ? 'pl-2.5' : 'pl-3'} ${suffix ? 'pr-10 [&::-webkit-search-cancel-button]:appearance-none' : compact ? 'pr-2.5' : 'pr-3'} ${className}`}
        {...rest}
      />
    );
    if (!prefix && !suffix) return input;
    return (
      <div className={`relative ${containerClassName}`}>
        {prefix && (
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 flex items-center text-ink-faint"
            aria-hidden
          >
            {prefix}
          </span>
        )}
        {input}
        {suffix && (
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center text-ink-faint">
            {suffix}
          </span>
        )}
      </div>
    );
  },
);

/** A layout effect in the browser, a plain effect on a server (no warning there). */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Sizes an autosizing textarea to its text: at least `minRows`, at most
 * `maxRows` lines tall, then it scrolls. Returns the height set, in pixels.
 */
export function fitTextarea(el: HTMLTextAreaElement | null, minRows: number, maxRows: number): number {
  if (!el || typeof window === 'undefined') return 0;
  const cs = window.getComputedStyle(el);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const fontSize = px(cs.fontSize) || 14;
  const line = px(cs.lineHeight) || fontSize * 1.625;
  const pad = px(cs.paddingTop) + px(cs.paddingBottom);
  const border = px(cs.borderTopWidth) + px(cs.borderBottomWidth);
  const lo = Math.max(1, minRows) * line + pad + border;
  const hi = Math.max(minRows, maxRows) * line + pad + border;
  el.style.height = 'auto';
  const content = el.scrollHeight + border;
  const h = Math.min(hi, Math.max(lo, content));
  el.style.height = `${h}px`;
  el.style.overflowY = content > hi ? 'auto' : 'hidden';
  return h;
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Grows with its text from `minRows` to `maxRows` lines, then scrolls. No resize handle. Default `false`. */
  autosize?: boolean;
  /** With `autosize`: the fewest lines it shows. Default `rows` (4). */
  minRows?: number;
  /** With `autosize`: the most lines it grows to before it scrolls. Default 12. */
  maxRows?: number;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className = '', rows = 4, autosize = false, minRows, maxRows = 12, style, onInput, ...rest }, ref) {
    const f = useField();
    const own = useRef<HTMLTextAreaElement | null>(null);
    const setRef = (el: HTMLTextAreaElement | null) => {
      own.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    };
    const min = minRows ?? rows;
    // Every render: a controlled value changed, or the props did. An uncontrolled one refits on input.
    useBrowserLayoutEffect(() => {
      if (autosize) fitTextarea(own.current, min, maxRows);
    });
    // A width change rewraps the text.
    useEffect(() => {
      const el = own.current;
      if (!autosize || !el || typeof ResizeObserver === 'undefined') return undefined;
      let width = el.clientWidth;
      const ro = new ResizeObserver(() => {
        if (el.clientWidth === width) return;
        width = el.clientWidth;
        fitTextarea(el, min, maxRows);
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [autosize, min, maxRows]);
    return (
      <textarea
        ref={setRef}
        rows={autosize ? min : rows}
        id={f?.controlId}
        aria-describedby={f?.describedBy}
        aria-invalid={f?.invalid || undefined}
        required={f?.required}
        // Read-only text reads as a value, not a field
        // to type in — the sunken fill, and no resize handle.
        className={`${controlClass(!!f?.invalid, 'py-2 px-3 leading-relaxed resize-y [&[readonly]]:bg-sunken [&[readonly]]:resize-none')} ${className}`}
        // Autosize: no resize handle (the height follows the text) and no height transition.
        style={autosize ? { ...style, resize: 'none', transition: 'none' } : style}
        onInput={(e) => {
          if (autosize) fitTextarea(e.currentTarget, min, maxRows);
          onInput?.(e);
        }}
        {...rest}
      />
    );
  },
);

/** `Select`'s props: a `<select>`'s, plus the kit's. */
export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  /**
   * Width of the control's wrapper. The chevron is positioned against this,
   * so a select that is narrower than its wrapper draws the chevron away
   * from — or on top of — its own text. Pass `w-auto` here, not on the
   * select, when the control should size to its longest option.
   */
  containerClassName?: string;
  /**
   * A 28 px control with smaller text, for a row of small actions such as a
   * card's status menu. Not `size`, which is the native list-box row count.
   */
  compact?: boolean;
  /**
   * The faint text shown while nothing is chosen (the value is `''`). Adds a
   * hidden empty option, so `required` asks for a choice.
   */
  placeholder?: string;
  /**
   * The platform's own popup instead of the kit's list: the operating
   * system's picker, for an app that wants it. `multiple` and `size` always
   * draw the platform control.
   */
  native?: boolean;
};

/**
 * `Select` — one value out of a short, fixed list, in a form.
 *
 * A kit button that opens a kit list (`ListboxBase`, the WAI-ARIA
 * select-only combobox): never the operating system's popup, so it looks and
 * moves like every other surface in the kit. The API is a `<select>`'s, and
 * a real `<select>` stays underneath, hidden, holding the value: `<option>`
 * and `<optgroup>` children, `name` for a form's submit, `form.reset()`,
 * `required` (its message shown as the enclosing `Field`'s error), a `ref`
 * to that element, and `onChange` with a real `change` event, so
 * `e.target.value` works as it always did. `native` draws the platform
 * control instead. For an entity reference, use `SearchSelect`.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(props, ref) {
  return props.native || props.multiple || (props.size ?? 0) > 1 ? <NativeSelect {...props} ref={ref} /> : <KitSelect {...props} ref={ref} />;
});

/** The platform control in the kit's chrome: `appearance: none` plus our chevron. */
const NativeSelect = forwardRef<HTMLSelectElement, SelectProps>(
  function NativeSelect({ className = '', containerClassName = 'w-full', compact = false, placeholder, native: _native, children, ...rest }, ref) {
    const f = useField();
    return (
      <div className={`relative ${containerClassName}`}>
        <select
          ref={ref}
          id={f?.controlId}
          aria-describedby={f?.describedBy}
          aria-invalid={f?.invalid || undefined}
          required={f?.required}
          className={`${controlClass(!!f?.invalid, compact ? 'h-7 pl-2.5 pr-7 !text-xs appearance-none' : 'h-8 pl-3 pr-9 appearance-none')} ${className}`}
          {...rest}
        >
          {placeholder != null && <option value="" disabled hidden>{placeholder}</option>}
          {children}
        </select>
        <ChevronDown
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-faint ${compact ? 'right-2 w-3.5 h-3.5' : 'right-3 w-4 h-4'}`}
          aria-hidden
        />
      </div>
    );
  },
);

/** What the trigger shows, read from the hidden `<select>`. */
interface SelectSnap { value: string; options: EngineOption[]; shown: string | null }

/** The options as the children describe them, for the first render (before the `<select>` exists to read). */
function snapFromChildren(children: ReactNode, value: unknown, placeholder?: string): SelectSnap {
  const options: EngineOption[] = [];
  const text = (n: ReactNode): string => Children.toArray(n).map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('');
  const walk = (n: ReactNode, group?: string, off?: boolean) => Children.forEach(n, (c) => {
    if (!isValidElement(c)) return;
    const p = c.props as { value?: unknown; label?: string; disabled?: boolean; hidden?: boolean; children?: ReactNode };
    if (c.type === 'option') {
      if (p.hidden) return;
      const t = p.label ?? text(p.children);
      options.push({ value: p.value != null ? String(p.value) : t, label: t, text: t, disabled: !!(p.disabled || off), group });
    } else if (c.type === 'optgroup') walk(p.children, p.label, !!p.disabled);
    else if (c.type === Fragment) walk(p.children, group, off);
  });
  walk(children);
  const want = value != null ? String(value) : placeholder != null ? '' : options.find((o) => !o.disabled)?.value ?? '';
  const hit = options.find((o) => o.value === want);
  // A value no option holds is shown as written (see `unlistedValue`), never as the first option.
  return { value: want, options, shown: hit ? hit.text : want !== '' ? want : null };
}

/**
 * The value the owner holds when no option has it, else `null`. React would
 * select the first option instead, so the trigger showed a choice the state
 * did not hold, and a form submitted it. The kit adds a hidden option for it.
 */
function unlistedValue(children: ReactNode, held: unknown, placeholder?: string): string | null {
  if (held == null || Array.isArray(held)) return null;
  const want = String(held);
  if (want === '' && placeholder != null) return null;
  const text = (n: ReactNode): string => Children.toArray(n).map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('');
  let found = false;
  const walk = (n: ReactNode) => Children.forEach(n, (c) => {
    if (found || !isValidElement(c)) return;
    const p = c.props as { value?: unknown; label?: string; children?: ReactNode };
    if (c.type === 'option') found = (p.value != null ? String(p.value) : p.label ?? text(p.children)) === want;
    else if (c.type === 'optgroup' || c.type === Fragment) walk(p.children);
  });
  walk(children);
  return found ? null : want;
}

/** The options as the `<select>` holds them: the source of truth once it is mounted. */
function snapFromSelect(sel: HTMLSelectElement): SelectSnap {
  const options: EngineOption[] = [];
  for (const o of Array.from(sel.options)) {
    if (o.hidden) continue;
    const g = o.parentElement instanceof HTMLOptGroupElement ? o.parentElement : null;
    const t = o.label || o.text;
    options.push({ value: o.value, label: t, text: t, disabled: o.disabled || !!g?.disabled, group: g ? g.label : undefined });
  }
  const at = sel.options[sel.selectedIndex];
  const shown = !at ? null : at.hasAttribute('data-strata-unlisted') ? (at.value || null) : !at.hidden ? (at.label || at.text) : null;
  return { value: sel.value, options, shown };
}

const sameSnap = (a: SelectSnap, b: SelectSnap) => a.value === b.value && a.shown === b.shown && a.options.length === b.options.length
  && a.options.every((o, i) => { const q = b.options[i]; return o.value === q.value && o.text === q.text && o.disabled === q.disabled && o.group === q.group; });

/** One invalid `Select` per form check takes focus: the first, as the browser does with its own controls. */
let focusClaimed = false;

const TRIGGER_PROPS = new Set(['id', 'title', 'autoFocus', 'onFocus', 'onBlur', 'style', 'tabIndex']);

const KitSelect = forwardRef<HTMLSelectElement, SelectProps>(
  function KitSelect({ className = '', containerClassName = 'w-full', compact = false, placeholder, native: _native, children, disabled, required, ...rest }, ref) {
    const f = useField();
    const uid = useId();
    const trigger = useRef<HTMLButtonElement>(null);
    const sel = useRef<HTMLSelectElement | null>(null);
    const [snap, setSnap] = useState<SelectSnap>(() => snapFromChildren(children, rest.value ?? rest.defaultValue, placeholder));
    // A failed `required` check outside a `Field` (inside one, the field shows the message).
    const [ownInvalid, setOwnInvalid] = useState(false);
    const report = f?.report;

    // The trigger's attributes and the hidden select's, from the one set of props.
    const toTrigger: Record<string, unknown> = {};
    const toSelect: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (TRIGGER_PROPS.has(k) || k.startsWith('aria-') || k.startsWith('data-')) toTrigger[k] = v; else toSelect[k] = v;
    }
    const ariaLabel = toTrigger['aria-label'] as string | undefined;
    const ariaLabelledBy = toTrigger['aria-labelledby'] as string | undefined;
    // Named by its label and then its value, as `Listbox` is: the words it shows are in its name (WCAG 2.5.3,
    // the kit's `labelInNameMismatches`). An `aria-label` becomes a hidden label, so the value can follow it.
    const ownLabelId = `${uid}-name`;
    const valueId = `${uid}-value`;
    const labelledBy = ariaLabelledBy ?? (ariaLabel ? ownLabelId : f ? `${f.controlId}-label` : undefined);
    const invalid = !!f?.invalid || ownInvalid || toTrigger['aria-invalid'] === true || toTrigger['aria-invalid'] === 'true';

    const refresh = useCallback(() => {
      const s = sel.current;
      if (!s) return;
      const next = snapFromSelect(s);
      setSnap((prev) => (sameSnap(prev, next) ? prev : next));
    }, []);
    // Every render: the children or the value may have changed under the select.
    useLayoutEffect(refresh);

    // The select's own events: an autofill or a script's change, a form reset, a failed check.
    useEffect(() => {
      const s = sel.current;
      if (!s) return undefined;
      const form = s.form;
      const onReset = () => { setTimeout(refresh, 0); report?.(null); setOwnInvalid(false); };
      const onInvalid = (e: Event) => {
        // The browser's bubble would point at a control no one can see: the message goes to the field.
        e.preventDefault();
        if (report) report(s.validationMessage || 'Choose an option.'); else setOwnInvalid(true);
        if (!focusClaimed) {
          focusClaimed = true;
          queueMicrotask(() => { focusClaimed = false; });
          trigger.current?.focus();
        }
      };
      s.addEventListener('change', refresh);
      s.addEventListener('invalid', onInvalid);
      form?.addEventListener('reset', onReset);
      return () => { s.removeEventListener('change', refresh); s.removeEventListener('invalid', onInvalid); form?.removeEventListener('reset', onReset); };
    }, [refresh, report]);

    function pick(v: string) {
      const s = sel.current;
      if (!s) return;
      if (report) report(null);
      setOwnInvalid(false);
      if (s.value === v) return;
      s.value = v;
      // React's `onChange` for a select is the `change` event: the caller's handler gets a real one.
      s.dispatchEvent(new Event('input', { bubbles: true }));
      s.dispatchEvent(new Event('change', { bubbles: true }));
      // A controlled select its owner did not move is put back by React at the end of the event.
      queueMicrotask(refresh);
    }

    const setRef = useCallback((el: HTMLSelectElement | null) => {
      sel.current = el;
      if (typeof ref === 'function') ref(el); else if (ref) (ref as { current: HTMLSelectElement | null }).current = el;
    }, [ref]);

    // The owner's value when no option holds it: kept (a hidden option) and shown as written.
    const unlisted = unlistedValue(children, rest.value !== undefined ? rest.value : rest.defaultValue, placeholder);
    useEffect(() => {
      if (!unlisted || !import.meta.env?.DEV) return;
      console.warn(`Select: the value "${unlisted}" matches none of its options, so it is shown as written. Add an <option> for it, or give the Select a placeholder and the value "".`);
    }, [unlisted]);

    const empty = snap.shown == null;
    const sizes = placeholder != null ? [placeholder, ...snap.options.map((o) => o.text)] : snap.options.map((o) => o.text);
    return (
      <ListboxBase
        uid={uid}
        value={empty ? '\u0000' : snap.value}
        options={snap.options}
        onPick={pick}
        disabled={disabled}
        triggerRef={trigger}
        rootClassName={`relative strata-select-wrap ${containerClassName}`}
        before={ariaLabel && !ariaLabelledBy ? <span id={ownLabelId} className="sr-only">{ariaLabel}</span> : undefined}
        triggerProps={{
          ...toTrigger,
          id: (toTrigger.id as string | undefined) ?? f?.controlId,
          'aria-label': undefined,
          'aria-labelledby': labelledBy ? `${labelledBy} ${valueId}` : valueId,
          'aria-describedby': (toTrigger['aria-describedby'] as string | undefined) ?? f?.describedBy,
          'aria-invalid': invalid || undefined,
          'aria-required': required || f?.required || undefined,
          'data-select': '',
        }}
        triggerClassName={() => `${controlClass(invalid, compact ? 'h-7 !text-xs strata-select strata-select--compact' : 'h-8 strata-select')} ${className}`}
        triggerChildren={() => (
          <span id={valueId} className={`strata-select__value${empty ? ' strata-select__value--placeholder' : ''}`}>{empty ? placeholder ?? '' : snap.shown}</span>
        )}
        panelWidth="min"
        panelAlign="start"
        panelClassName="w-max"
        compactRows={compact}
        listLabelledBy={labelledBy}
        listLabel={placeholder}
        after={(
          <>
            <ChevronDown className={`strata-select__chevron text-ink-faint ${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'}`} aria-hidden />
            {/* The widest option, laid out but not drawn: a `w-auto` select is as wide as its longest choice. */}
            <span className={`strata-select__sizer${compact ? ' strata-select__sizer--compact' : ''}`} aria-hidden>
              {sizes.map((t, i) => <span key={i}>{t}</span>)}
            </span>
            <select
              ref={setRef}
              {...toSelect}
              // Nothing chosen until the person chooses: the placeholder, not the first option.
              defaultValue={placeholder != null && toSelect.value === undefined && toSelect.defaultValue === undefined ? '' : toSelect.defaultValue as string | undefined}
              disabled={disabled}
              required={required ?? f?.required}
              aria-hidden
              tabIndex={-1}
              // A script that focuses the select (a form library's `ref.focus()` on error) lands on the trigger.
              onFocus={() => trigger.current?.focus()}
              className="strata-select__native"
            >
              {placeholder != null && <option value="" disabled hidden>{placeholder}</option>}
              {unlisted != null && <option value={unlisted} hidden data-strata-unlisted="">{unlisted}</option>}
              {children}
            </select>
          </>
        )}
      />
    );
  },
);

/**
 * Checkbox — the native input, visually replaced. The input keeps its own box
 * (`sr-only` would lose the focus ring in forced-colours mode), so what the
 * keyboard and a screen reader see is exactly a checkbox.
 */
/**
 * Checkbox — for a value you will **submit**. (A `Switch` is for one that takes
 * effect as you change it.)
 *
 * A **disabled and checked** box keeps its fill, at 60%, so the tick stays
 * visible in both themes and still reads as "you cannot change this"
 * (`disabled:checked:` is stacked so `disabled:bg-neutral-bg` cannot override
 * `checked:bg-accent`). Axe cannot see this, because it does not check the
 * contrast of disabled controls.
 */
export function Checkbox({
  checked, onChange, label, help, disabled, className = '', indeterminate = false, name, value, ...rest
}: {
  /** Whether the box is ticked. The checkbox is controlled: pass the state back on `onChange`. */
  checked: boolean;
  /** Called with the new state when the person toggles the box. */
  onChange: (next: boolean) => void;
  /** One line of guidance under the label. Drawn only with a visible `label`. */
  help?: ReactNode;
  /** Greys the label and stops the box from changing. A checked, disabled box keeps a faded fill so the tick stays visible. */
  disabled?: boolean;
  className?: string;
  /**
   * The "some of these" state of a select-all box. Drawn as a bar and exposed
   * as `aria-checked="mixed"` by the platform.
   */
  indeterminate?: boolean;
  /** The native input's `name`, for a form that is submitted as a form. */
  name?: string;
  /** The native input's `value`, submitted under `name` when the box is ticked. */
  value?: string;
} & (
  | {
    /** The visible label, bound to the box so a click on it toggles the box. Omit it only for a box whose label is elsewhere (a table row's select box); then `aria-label` is required. */
    label: ReactNode;
    /** The box's accessible name when it has no visible `label`, such as "Select row api-gateway". Ignored when `label` is set. */
    'aria-label'?: string;
  }
  /**
   * A box with no visible label — a row's select box in a table, whose label
   * is the row. TypeScript refuses it without a name.
   */
  | { label?: undefined; 'aria-label': string }
)) {
  const id = useId();
  const ariaLabel = rest['aria-label'];
  const box = (
    <span className={`relative inline-flex shrink-0 ${label === undefined ? '' : 'mt-0.5'}`}>
      <input
        id={id}
        type="checkbox"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        aria-label={label === undefined ? ariaLabel : undefined}
        ref={(el) => { if (el) el.indeterminate = indeterminate; }}
        onChange={(e) => onChange(e.target.checked)}
        className="peer appearance-none w-4 h-4 rounded-sm border border-edge-control bg-panel
          checked:bg-accent checked:border-accent indeterminate:bg-accent indeterminate:border-accent
          disabled:bg-neutral-bg disabled:cursor-not-allowed
          disabled:checked:bg-accent disabled:checked:border-accent disabled:checked:opacity-60
          transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent
          focus-visible:ring-offset-2 focus-visible:ring-offset-panel"
      />
      <Check
        data-motion-mark
        className="pointer-events-none absolute inset-0 m-auto w-3 h-3 text-accent-fg opacity-0 peer-checked:opacity-100"
        aria-hidden
      />
      {indeterminate && !checked && (
        <span className="pointer-events-none absolute inset-0 m-auto h-0.5 w-2 rounded-full bg-accent-fg" aria-hidden />
      )}
    </span>
  );
  if (label === undefined) return <span className={`inline-flex ${className}`}>{box}</span>;
  return (
    <div className={`flex items-start gap-2.5 ${className}`}>
      {box}
      <span className="min-w-0">
        <label htmlFor={id} className={`block text-sm ${disabled ? 'text-ink-faint' : 'text-ink'} cursor-pointer`}>
          {label}
        </label>
        {help && <span className="block mt-0.5 text-xs leading-relaxed text-ink-faint">{help}</span>}
      </span>
    </div>
  );
}

/**
 * Radio — one of a set, with the same label / help layout as `Checkbox`.
 *
 * A native OS radio is a bright platform dot that draws the eye to the control
 * instead of to the choice, so the kit draws its own.
 *
 * Same construction as `Checkbox`: the native input keeps its own box rather
 * than being `sr-only`, so the focus ring survives forced-colours mode and
 * what the keyboard and a screen reader see is exactly a radio. Group them by
 * passing the same `name`, and wrap the set in a `FormSection`, whose title
 * is the group's legend.
 */
export function Radio({
  checked, onChange, name, label, help, disabled, className = '',
}: {
  /** Whether this option is the chosen one. Controlled: set it from your state for each radio in the group. */
  checked: boolean;
  /** Called when the person picks this option. It takes no argument; set your state to this radio's value. */
  onChange: () => void;
  /**
   * The group, shared by its radios and unique in the document: two groups with
   * one name are one group to the browser. Inside a `FormSection`, leave it unset
   * and the section names its radios as one group; set it only to split one
   * section into several groups.
   */
  name?: string;
  /** The option's visible label, bound to the radio so a click on it picks the option. */
  label: ReactNode;
  /** One line of guidance under the label. */
  help?: ReactNode;
  /** Greys the label and stops the option from being picked. */
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const sectionName = useContext(RadioNameCtx);
  const group = name ?? sectionName;
  // Said once per radio, when it mounts: not on every render.
  const warned = useRef(false);
  useEffect(() => {
    if (group || warned.current || !import.meta.env?.DEV) return;
    warned.current = true;
    console.warn('Radio: no name and no FormSection around it, so it is a group of one. Put the group in a FormSection or give its radios one name.');
  }, [group]);
  return (
    <div className={`flex items-start gap-2.5 ${className}`}>
      <span className="relative inline-flex shrink-0 mt-0.5">
        <input
          id={id}
          type="radio"
          name={group}
          checked={checked}
          disabled={disabled}
          onChange={() => onChange()}
          className="peer appearance-none w-4 h-4 rounded-full border border-edge-control bg-panel
            checked:border-accent disabled:bg-neutral-bg disabled:cursor-not-allowed
            transition-colors cursor-pointer"
        />
        <span
          data-motion-mark
          className="pointer-events-none absolute inset-0 m-auto w-2 h-2 rounded-full bg-accent
            opacity-0 peer-checked:opacity-100"
          aria-hidden
        />
      </span>
      <span className="min-w-0">
        <label htmlFor={id} className={`block text-sm ${disabled ? 'text-ink-faint' : 'text-ink'} cursor-pointer`}>
          {label}
        </label>
        {help && <span className="block mt-0.5 text-xs leading-relaxed text-ink-faint">{help}</span>}
      </span>
    </div>
  );
}

/**
 * A group of radios under one field label, outside a `FormSection`: a
 * `fieldset` whose legend is drawn as a `Field` label (13px medium, ink), for
 * a choice inside a section or a box whose heading is already louder than a
 * section legend ("Recall mode" under "Scan policy"). It names its radios as
 * one group, as `FormSection` does, and carries one line of help or one error.
 */
export function RadioGroup({
  label, help, error, required = false, hideLabel = false, children, className = '',
}: {
  /** The group's name, drawn as the legend in the field label's style. */
  label: ReactNode;
  /** One line of guidance under the radios. Hidden while `error` is set. */
  help?: ReactNode;
  /** The group's failure sentence ("Pick a recall mode"). */
  error?: ReactNode;
  /** Marks the legend with an asterisk. Defaults to `false`. */
  required?: boolean;
  /** Keeps the legend for screen readers only, where the place already names the choice. Defaults to `false`. */
  hideLabel?: boolean;
  /** The `Radio`s; leave their `name` unset. */
  children: ReactNode;
  className?: string;
}) {
  const radioName = useId();
  const msgId = `${radioName}-msg`;
  const msg = error ?? help;
  return (
    <fieldset
      data-radio-group
      aria-describedby={msg ? msgId : undefined}
      className={`m-0 min-w-0 border-0 p-0 ${className}`}
    >
      <legend className={hideLabel ? 'sr-only' : 'mb-1.5 p-0 text-small font-medium text-ink'}>
        {label}
        {required && <span className="text-danger ml-1" aria-hidden>*</span>}
      </legend>
      <div className="space-y-2">
        <RadioNameCtx.Provider value={radioName}>{children}</RadioNameCtx.Provider>
      </div>
      {msg && (
        <p id={msgId} className={`mt-1.5 text-xs leading-relaxed ${error ? 'text-danger' : 'text-ink-faint'}`} role={error ? 'alert' : undefined}>
          {msg}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Switch — for a setting that takes effect immediately. A checkbox is for a
 * value you will submit; a switch is for one you have just changed. Rendered
 * as `role="switch"` so the difference reaches assistive technology too.
 */
export function Switch({
  checked, onChange, label, help, disabled, className = '',
}: {
  /** Whether the setting is on. Controlled: pass the state back on `onChange`. */
  checked: boolean;
  /** Called with the new state when the person flips the switch. A switch takes effect at once, so apply the change here. */
  onChange: (next: boolean) => void;
  /** The setting's name, drawn to the left of the switch and bound to it. */
  label: ReactNode;
  /** One line of guidance under the label; the switch is described by it. */
  help?: ReactNode;
  /** Greys the label, dims the switch and stops it from changing. */
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const helpId = help ? `${id}-help` : undefined;
  return (
    <div className={`flex items-start justify-between gap-4 ${className}`}>
      <span className="min-w-0">
        <label htmlFor={id} className={`block text-sm ${disabled ? 'text-ink-faint' : 'text-ink'}`}>{label}</label>
        {help && <span id={helpId} className="block mt-0.5 text-xs leading-relaxed text-ink-faint">{help}</span>}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={helpId}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 inline-flex h-5 w-9 items-center rounded-full border transition-colors
          disabled:cursor-not-allowed disabled:opacity-50
          ${checked ? 'bg-accent border-accent' : 'bg-panel border-edge-control'}`}
      >
        <span
          // The thumb slides and changes colour together, on the move curve (`data-motion-thumb`, `motion.css`).
          data-motion-thumb
          className={`inline-block h-4 w-4 transform rounded-full
            ${checked ? 'translate-x-4 bg-panel' : 'translate-x-0.5 bg-ink-muted'}`}
          aria-hidden
        />
      </button>
    </div>
  );
}

/**
 * A labelled text input, in one element, built on `Field` + `Input`, so it has
 * whatever the form family has.
 *
 * It is a convenience, not a fifth control: a field whose label, help or error
 * needs anything more than a string composes `Field` and `Input` directly.
 */
export function TextField({
  label, value, onChange, type = 'text', required, placeholder, autoFocus, help, error, hideLabel = false,
}: {
  /** The field's label. Visible unless `hideLabel`. */
  label: string;
  /** Keeps the label for screen readers only, where the place already names the field (a search box under a "Search" heading). Defaults to `false`. */
  hideLabel?: boolean;
  /** The current text. Controlled: pass the new text back on `onChange`. */
  value: string;
  /** Called with the new text on every keystroke. */
  onChange: (v: string) => void;
  /** The input's `type` (`text`, `email`, `password`, `url` …). Defaults to `text`. */
  type?: string;
  /** Marks the label with an asterisk and sets `required` on the input. */
  required?: boolean;
  /** Example text shown while the field is empty. Not a substitute for `label` or `help`. */
  placeholder?: string;
  /** Focuses the input when it mounts. Use it only for the first field of a dialog or a page whose one job is this field. */
  autoFocus?: boolean;
  /** One line of guidance under the input. Hidden while `error` is set. */
  help?: ReactNode;
  /** The field's own failure sentence, announced. Replaces `help` while it is set. */
  error?: ReactNode;
}) {
  return (
    <Field label={label} required={required} help={help} error={error} hideLabel={hideLabel}>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
      />
    </Field>
  );
}

/**
 * A file the person hands the app, with a preview of what they chose.
 *
 * It is the shape every file field shares; it does not parse the file.
 * A field that reads a document (a JSON upload, say) builds on it.
 *
 * Two decisions worth the words:
 *
 * **The native input is the control.** It is transparent and stretched over
 * the whole well, so a click anywhere opens the picker, a drop anywhere works
 * with no `dragover` handlers of our own, and — the half that hand-rolled
 * upload controls always lose — there is exactly **one** tab stop, it is a
 * real `<input type="file">`, and `Field`'s `<label>` names it. A hidden input
 * driven by a styled button is two controls for one action, and the one a
 * keyboard reaches is the invisible one.
 *
 * **The preview is the file, not a filename.** A logo is chosen by eye; a
 * control that answers "acme-mark.svg" has not shown you what you picked.
 */
export function FileInput({
  label, help, error, required = false, disabled = false, accept,
  previewSrc, fileName, placeholder = 'Choose a file, or drop one here',
  onSelect, onClear, clearLabel = 'Remove', className = '',
}: {
  /** The field's visible label, bound to the file input. */
  label: ReactNode;
  /** One line of guidance under the well, such as the accepted types and size. Hidden while `error` is set. */
  help?: ReactNode;
  /** The field's own sentence — a pre-check's answer, or a failed upload's. */
  error?: ReactNode;
  /** Marks the label with an asterisk and sets `required` on the input. Defaults to `false`. */
  required?: boolean;
  /** Stops the picker from opening and disables the remove control. Defaults to `false`. */
  disabled?: boolean;
  /** MIME types and extensions, as the `accept` attribute takes them. */
  accept?: string;
  /** What to draw in the well: a data URI for a chosen file, or a served URL. */
  previewSrc?: string;
  /** The name beside the preview — the chosen file, or what is already held. */
  fileName?: string;
  /** The text in the well while no `fileName` is set. Defaults to "Choose a file, or drop one here". */
  placeholder?: string;
  /** Called with the file the person picked or dropped. Only the first file is passed, and picking the same file again fires it again. */
  onSelect: (file: File) => void;
  /** Present ⇒ a Remove control is drawn beside the preview while there is a file (`fileName` or `previewSrc`). */
  onClear?: () => void;
  /** The remove control's text. Defaults to "Remove". */
  clearLabel?: string;
  className?: string;
}) {
  return (
    <Field label={label} help={help} error={error} required={required} className={className}>
      <div
        className={`relative flex items-center gap-3 s-corner-control border border-dashed px-3 py-2.5
          transition-colors control-focus-within
          ${error ? 'border-danger' : 'border-edge-control'}
          ${disabled ? 'bg-neutral-bg' : 'bg-panel hover:border-edge-hover'}`}
        data-file-input
      >
        <span
          className="shrink-0 flex h-10 w-10 items-center justify-center overflow-hidden rounded-sm bg-neutral-bg"
          aria-hidden
        >
          {previewSrc
            ? <img src={previewSrc} alt="" className="h-10 w-10 object-contain" data-file-preview />
            : <Upload className="h-4 w-4 text-ink-faint" />}
        </span>
        <span className="min-w-0 flex-1 text-sm text-ink-muted truncate">
          {fileName || placeholder}
        </span>
        {/* The well's input comes first in the document, so Tab reaches the drop area before Remove. */}
        <FileControl accept={accept} disabled={disabled} onSelect={onSelect} />
        {onClear && (fileName || previewSrc) && (
          // Only with a file to remove. Above the transparent input, or the
          // picker would open instead; 24 px high, and named with the file
          // ("Remove acme-mark.svg"), so two fields' Remove read apart.
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            aria-label={fileName ? `${clearLabel} ${fileName}` : undefined}
            className="relative z-10 inline-flex min-h-6 shrink-0 items-center rounded-sm px-1 -mx-1 text-xs text-ink-muted hover:text-danger disabled:text-ink-faint"
          >
            {clearLabel}
          </button>
        )}
      </div>
    </Field>
  );
}

/**
 * The transparent native input. Separate only so it can read the `Field`
 * context for its id and `aria-describedby` — the same wiring `Input` uses,
 * so the label, the help and the error reach it identically.
 */
function FileControl({
  accept, disabled, onSelect,
}: { accept?: string; disabled: boolean; onSelect: (file: File) => void }) {
  const f = useField();
  return (
    <input
      type="file"
      id={f?.controlId}
      accept={accept}
      disabled={disabled}
      aria-describedby={f?.describedBy}
      aria-invalid={f?.invalid || undefined}
      required={f?.required}
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Cleared so choosing the same file twice fires a change — which is
        // what happens after a rejected upload, and is the one case where the
        // control must not go quiet.
        e.target.value = '';
        if (file) onSelect(file);
      }}
      className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
    />
  );
}
