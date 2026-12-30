import { StatusTag } from '@iluisa/strata/kit';

export default function WorkingAndCustomLabel() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <StatusTag state="running" spinning />
      <StatusTag state="degraded" label="2 of 3 running" />
      <StatusTag state="queued" hollow />
    </div>
  );
}
