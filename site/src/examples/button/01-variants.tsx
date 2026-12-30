import { Button } from '@iluisa/strata/kit';

export default function Variants() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="primary">Create bucket</Button>
      <Button>Cancel</Button>
      <Button variant="ghost">Refresh</Button>
      <Button variant="danger">Delete bucket…</Button>
      <Button variant="link">Organization details</Button>
    </div>
  );
}
