import { List } from '@iluisa/strata/kit';

// A kit component draws its own loading rows: pass `state="loading"`.
export default function RowsLoading() {
  return (
    <div className="page-content-read space-y-2">
      <p className="text-meta text-ink-muted">
        The rows appear after 1 s, so a fast read never flashes them.
      </p>
      <List label="Buckets" items={[]} state="loading" placeholderRows={3} />
    </div>
  );
}
