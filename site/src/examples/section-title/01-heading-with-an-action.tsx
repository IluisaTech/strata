import { Button, Section } from '@iluisa/strata/kit';

export default function HeadingWithAnAction() {
  return (
    <Section
      title="Branch protection"
      description="Rules that apply before a branch can merge."
      actions={<Button size="sm">Add rule</Button>}
    />
  );
}
