import { Button, FormActions } from '@iluisa/strata/kit';

export default function PrimaryDisabledWithAReason() {
  return (
    <FormActions
      note="Name the environment first."
      cancel={<Button>Cancel</Button>}
      primary={
        <Button variant="primary" disabledReason="Name the environment first">
          Create environment
        </Button>
      }
    />
  );
}
