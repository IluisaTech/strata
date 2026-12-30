import { StateMessage } from '@iluisa/strata/kit';

export default function CompactInARow() {
  return (
    <div className="page-content-read flex items-baseline gap-4 border-b border-edge py-2">
      <span className="w-32 shrink-0 text-sm text-ink">Blocked calls</span>
      <StateMessage
        kind="unconfigured"
        compact
        feature="Blocked calls"
        gate={{
          available: false,
          reason: null,
          needs: [{ what: 'The network service', who: 'platform admin' }],
        }}
      />
    </div>
  );
}
