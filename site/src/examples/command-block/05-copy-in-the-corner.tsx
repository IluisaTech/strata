import { CommandBlock } from '@iluisa/strata/kit';

export default function CopyInTheCorner() {
  return (
    <CommandBlock
      label="Clone the repository"
      command="git clone https://git.acme.dev/acme/payments-service.git"
      copy="corner"
      copyWhat="the clone command"
      wrap="words"
    />
  );
}
