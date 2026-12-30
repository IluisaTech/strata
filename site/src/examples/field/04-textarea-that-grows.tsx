import { Field, Textarea } from '@iluisa/strata/kit';

export default function TextareaThatGrows() {
  return (
    <div className="page-content-read">
      <Field label="Release notes" help="Grows with the text up to twelve lines, then scrolls.">
        <Textarea autosize minRows={2} maxRows={12} defaultValue={'Faster cold starts.\nFixes the retry loop on large uploads.'} />
      </Field>
    </div>
  );
}
