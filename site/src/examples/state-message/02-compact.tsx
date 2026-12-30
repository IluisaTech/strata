import { StateMessage } from '@iluisa/strata/kit';

export default function Compact() {
  return (
    <div className="page-content-read space-y-4">
      <StateMessage compact kind="empty" what="No tokens yet." />
      <StateMessage compact kind="empty-filtered" what="No members match." onClear={() => {}} />
      <StateMessage compact kind="denied" what="You cannot see the audit log." />
      <StateMessage
        compact
        kind="error"
        error={new Error('The audit log could not be read.')}
        onRetry={() => {}}
      />
    </div>
  );
}
