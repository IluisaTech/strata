import { Button, StateMessage } from '@iluisa/strata/kit';

export default function WithAnAction() {
  return (
    <StateMessage
      kind="empty"
      what="No repositories yet."
      why="A repository is where code lives. Create one, or import from an archive."
      action={<Button variant="primary" size="sm">Create repository</Button>}
    />
  );
}
