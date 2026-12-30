import { useSyncExternalStore } from 'react';
import { Field, Input, SegmentedControl } from '@iluisa/strata/kit';
import { url, useUrlState } from '@iluisa/strata/kit/state';

const VIEWS = ['overview', 'runs', 'settings'] as const;

// Shows the address so the example can be read: your page does not.
const subscribe = (on: () => void) => { window.addEventListener('popstate', on); const t = window.setInterval(on, 250); return () => { window.removeEventListener('popstate', on); window.clearInterval(t); }; };
const useSearch = () => useSyncExternalStore(subscribe, () => window.location.search, () => '');

// The view is a place: choosing one pushes an entry, so Back returns to the
// last view. The filter refines what is shown: typing replaces the entry, so
// Back leaves the page instead of replaying keystrokes. A value equal to its
// default is left out of the address.
export default function TabsAndAFilterInTheAddress() {
  const [view, setView] = useUrlState('demo.view', url.enum(VIEWS), 'overview', { history: 'push' });
  const [owner, setOwner] = useUrlState('demo.owner', url.string, '');
  const search = useSearch();
  return (
    <div className="page-content-read space-y-4">
      <SegmentedControl
        label="View"
        value={view}
        onChange={(v) => setView(v as (typeof VIEWS)[number])}
        segments={VIEWS.map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
      />
      <Field label="Owner">
        <Input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Anyone" />
      </Field>
      <p className="text-small text-ink-muted">
        Address query: <code className="font-mono text-xs text-ink">{search || '(none)'}</code>
      </p>
    </div>
  );
}
