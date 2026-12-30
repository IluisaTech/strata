import { Disclosure } from '@iluisa/strata/kit';

export default function ClosedByDefault() {
  return (
    <div className="page-content-read space-y-2">
      <p className="text-sm text-ink">Spend is counted to the minute.</p>
      <Disclosure summary="How billing is counted">
        <p>
          Each running replica is billed per minute from the moment it starts until it stops. A
          sleeping app is not billed; waking it starts the clock again.
        </p>
      </Disclosure>
    </div>
  );
}
