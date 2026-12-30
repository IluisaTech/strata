import { Button, Surface } from '@iluisa/strata/kit';

// reasonAs="tooltip": in a dense bar the reason is said on hover and focus
// instead of as a sentence that would widen the row.
export default function ReasonInATooltip() {
  return (
    <Surface><div className="flex items-center gap-2">
      <span className="text-small text-ink-muted">0 selected</span>
      <Button size="sm">Assign</Button>
      <Button size="sm" variant="primary" disabled disabledReason="Pick at least one task" reasonAs="tooltip">
        Move
      </Button>
    </div></Surface>
  );
}
