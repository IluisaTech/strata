import { StatusTag } from '@iluisa/strata/kit';

export default function States() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <StatusTag state="ready" />
      <StatusTag state="pending" />
      <StatusTag state="failed" />
      <StatusTag state="deploying" />
      <StatusTag state="degraded" />
      <StatusTag state="disabled" />
    </div>
  );
}
