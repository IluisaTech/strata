import { Button, FormActions } from '@iluisa/strata/kit';

export default function Footer() {
  return (
    <FormActions
      note="Nothing is created until you press Create."
      cancel={<Button>Cancel</Button>}
      primary={<Button variant="primary">Create</Button>}
    />
  );
}
