import { Button, FormActions } from '@iluisa/strata/kit';

export default function WithADestructiveAction() {
  return (
    <FormActions
      destructive={<Button variant="danger">Delete connection…</Button>}
      cancel={<Button>Cancel</Button>}
      primary={<Button variant="primary">Save changes</Button>}
    />
  );
}
