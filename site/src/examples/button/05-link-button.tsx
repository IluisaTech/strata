import { ArrowRight } from 'lucide-react';
import { LinkButton } from '@iluisa/strata/kit';

export default function LinkButtonExample() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <LinkButton href="#/components/button" variant="primary">
        Open the dashboard
      </LinkButton>
      <LinkButton href="#/components/button" icon={<ArrowRight className="h-4 w-4" />}>
        All runs
      </LinkButton>
    </div>
  );
}
