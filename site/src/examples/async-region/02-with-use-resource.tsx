import { AsyncRegion, StateMessage, useResource } from '@iluisa/strata/kit';

// Stands in for an API call; useResource aborts it when deps change.
async function listBuckets(_signal: AbortSignal): Promise<string[]> {
  return ['payments-archive', 'invoices-exports'];
}

export default function WithUseResource() {
  const buckets = useResource(listBuckets, []);
  return (
    <div className="page-content-read">
      <AsyncRegion
        resource={buckets}
        empty={<StateMessage kind="empty" compact what="No buckets yet" />}
      >
        {(names) => (
          <ul>
            {names.map((n) => (
              <li
                key={n}
                className="flex h-9 items-center border-b border-edge text-sm text-ink last:border-b-0"
              >
                {n}
              </li>
            ))}
          </ul>
        )}
      </AsyncRegion>
    </div>
  );
}
