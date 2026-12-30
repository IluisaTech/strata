import { Toolbar } from '@iluisa/strata/kit';

// A page whose title is the app bar's still has one action row: a Toolbar
// (PageActions folded into it in 0.2.0).
export default function ActionsWithoutAHeading() {
  return (
    <Toolbar
      label="Workflow actions"
      align="end"
      visible={1}
      actions={[
        { label: 'Trigger run', onSelect: () => {}, primary: true },
        { label: 'Refresh', onSelect: () => {} },
        { label: 'Re-scan workflows', onSelect: () => {} },
      ]}
    />
  );
}
