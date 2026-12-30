import { SegmentedControl, Switch } from '@iluisa/strata/kit';
import { usePersistedState } from '@iluisa/strata/kit/state';

type Density = 'comfortable' | 'compact';
const isDensity = (v: unknown): v is Density => v === 'comfortable' || v === 'compact';

// Two choices kept for this person: reload the page and they hold. A stored
// value that is not one of the densities (an old version, a hand edit) is
// dropped and the default shows. Version 2 reads a version 1 value
// (`true`/`false`) through `migrate`.
export default function AChoiceThatHoldsNextVisit() {
  const [density, setDensity] = usePersistedState<Density>('example.density', 'comfortable', {
    version: 2,
    migrate: (stored) => (stored === true ? 'compact' : stored === false ? 'comfortable' : undefined),
    validate: isDensity,
  });
  const [open, setOpen] = usePersistedState('example.build-details', false);
  return (
    <div className="page-content-read space-y-4">
      <SegmentedControl
        label="Density"
        value={density}
        onChange={(v) => setDensity(v as Density)}
        segments={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
      />
      <Switch label="Show build details" checked={open} onChange={setOpen} />
    </div>
  );
}
