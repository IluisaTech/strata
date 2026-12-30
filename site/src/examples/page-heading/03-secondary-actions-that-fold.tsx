import { Button, PageHeading } from '@iluisa/strata/kit';

export default function SecondaryActionsThatFold() {
  return (
    <PageHeading
      title="prod"
      description="The production environment."
      action={<Button variant="primary">Deploy</Button>}
      secondary={[
        { label: 'Refresh', onSelect: () => {} },
        { label: 'Delete environment', tone: 'danger', onSelect: () => {} },
      ]}
    />
  );
}
