import { StateMessage } from '@iluisa/strata/kit';

export default function NoResults({ onClear = () => {} }: { onClear?: () => void }) {
  return (
    <StateMessage kind="empty-filtered" what="No runs match these filters." onClear={onClear} />
  );
}
