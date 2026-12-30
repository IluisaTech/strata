import { Toolbar } from '@iluisa/strata/kit';

export default function Wrap() {
  return (
    <Toolbar
      label="Run actions"
      overflow="wrap"
      size="sm"
      actions={[
        { label: 'Cancel', onSelect: () => {}, tone: 'danger' },
        { label: 'Rerun failed', onSelect: () => {} },
        { label: 'Download logs', onSelect: () => {} },
        { label: 'Rerun', onSelect: () => {}, primary: true },
      ]}
    />
  );
}
