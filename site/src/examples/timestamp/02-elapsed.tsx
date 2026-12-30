import { Timestamp } from '@iluisa/strata/kit';

export default function Elapsed() {
  return (
    <p className="text-sm text-ink">
      Build running for <Timestamp value="" format="elapsed" since="2026-06-15T10:25:48Z" />
    </p>
  );
}
