import { useMemo, useState } from 'react';
import { Button, Field, HeadingLevel, Input, SegmentedControl, Select, Surface, Switch, Textarea } from '@iluisa/strata/kit';
import type { ConfiguratorConfig, PropControl, PropValues } from '../configs/types';
import { defaultsOf, effectiveValues, isShown, snippetCode } from '../configs/codegen';
import { CodeBlock } from './CodeBlock';
import { STAGE, stayOnStage, useQuietLoading, useStageScroll } from './stage';

/**
 * "Try it": the key props of one component, its live render and the code for
 * the same values. A prop equal to the component's own default is not
 * written, so the snippet stays the smallest call that renders the preview.
 */
export function Configurator({ config }: { config: ConfiguratorConfig }) {
  const initial = useMemo(() => defaultsOf(config), [config]);
  const [values, setValues] = useState<PropValues>(initial);
  const set = (name: string, v: string | boolean) => setValues((prev) => ({ ...prev, [name]: v }));
  const changed = config.controls.some((c) => values[c.name] !== c.default);
  // The preview and the code read the same values (a hidden control cleared, a disabled reason filled).
  const effective = effectiveValues(config, values);
  // Values and text in a grid; the on/off switches in one row under them.
  const fields = config.controls.filter((c) => c.kind !== 'boolean' && isShown(c, values));
  const toggles = config.controls.filter((c) => c.kind === 'boolean' && isShown(c, values));
  const stage = useStageScroll('Try it preview');
  useQuietLoading(stage);
  return (
    <div data-configurator>
      {/* The same stage as every example: left-aligned on the canvas, outside any box, so a boxed table shows its own frame. */}
      <div ref={stage} className={STAGE} data-preview onClickCapture={stayOnStage} onAuxClickCapture={stayOnStage}>
        {/* Under the h2 "Try it": a page heading at h2, a section at h3. */}
        <HeadingLevel value={2}>{config.render(effective)}</HeadingLevel>
      </div>
      <Surface flush className="mt-2 overflow-hidden">
        <div className="bg-panel px-4 pb-4 pt-2.5" data-controls>
          <div className="mb-2 flex h-7 items-center justify-between">
            <span className="text-small font-medium text-ink-muted">Props</span>
            {/* Reset appears once a prop differs from its default; nothing to reset is not a disabled action. */}
            {changed && <Button size="sm" variant="ghost" onClick={() => setValues(initial)} className="-mr-2.5" data-reset>Reset</Button>}
          </div>
          {fields.length > 0 && (
            <div className="grid grid-cols-1 items-start gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((c) => <Control key={c.name} control={c} value={values[c.name]} onChange={(v) => set(c.name, v)} />)}
            </div>
          )}
          {toggles.length > 0 && (
            <div className={`flex flex-wrap items-center gap-x-8 gap-y-2 ${fields.length > 0 ? 'mt-4' : ''}`}>
              {toggles.map((c) => <Control key={c.name} control={c} value={values[c.name]} onChange={(v) => set(c.name, v)} />)}
            </div>
          )}
        </div>
      </Surface>
      <div className="mt-2">
        <CodeBlock code={snippetCode(config, values)} label="generated code" maxHeight={false} />
      </div>
    </div>
  );
}

function Control({ control, value, onChange }: { control: PropControl; value: string | boolean; onChange: (v: string | boolean) => void }) {
  const label = control.label ?? control.name;
  const id = `cfg-${control.name}`;
  // A prop reads as code; a control that is not a prop (the trigger's label, a starting page) reads as words.
  const asProp = !/\s/.test(label);
  const shown = asProp ? <span className="font-mono text-xs">{label}</span> : label.charAt(0).toUpperCase() + label.slice(1);
  if (control.kind === 'boolean') {
    return <Switch label={shown} checked={value === true} onChange={(next) => onChange(next)} />;
  }
  if (control.kind === 'text') {
    return (
      <Field label={shown} htmlFor={id}>
        {control.multiline
          ? <Textarea id={id} rows={2} value={String(value)} onChange={(e) => onChange(e.target.value)} />
          : <Input id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} />}
      </Field>
    );
  }
  const short = control.options.length <= 3 && control.options.every((o) => o.length <= 9);
  return (
    <Field label={shown} htmlFor={id}>
      {short ? (
        <SegmentedControl
          // As wide and as tall as the inputs and selects beside it in the grid.
          className="h-8 w-full [&>button]:flex-1 [&>button]:justify-center"
          label={label}
          value={String(value)}
          onChange={(v) => onChange(v)}
          segments={control.options.map((o) => ({ value: o, label: o }))}
        />
      ) : (
        <Select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {control.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </Select>
      )}
    </Field>
  );
}
