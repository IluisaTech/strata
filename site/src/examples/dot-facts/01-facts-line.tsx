import { DotFacts } from '@iluisa/strata/kit';

export default function FactsLine() {
  return (
    <DotFacts
      className="text-small text-ink-muted"
      items={['eu-west-1', '3 replicas', 'v1.4.2', 'deployed 4 min ago']}
    />
  );
}
