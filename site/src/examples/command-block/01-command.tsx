import { CommandBlock } from '@iluisa/strata/kit';

export default function Command() {
  return (
    <CommandBlock
      label="Run this on the cluster's control node"
      command="curl -sSL https://get.example.com/agent | sh -s -- --join tok_3f9a…"
      note="The token works once and expires in 1 hour."
    />
  );
}
