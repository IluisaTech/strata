import { Button, Field, Input, InlineError } from '@iluisa/strata/kit';

export default function InAForm() {
  return (
    <form className="page-content-read space-y-3" onSubmit={(e) => e.preventDefault()}>
      <Field label="Bucket name" htmlFor="bucket-name">
        <Input id="bucket-name" defaultValue="payments" />
      </Field>
      <InlineError error={new Error('A bucket with that name already exists.')} />
      <Button variant="primary" type="submit">Create bucket</Button>
    </form>
  );
}
