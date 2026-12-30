import { Button, StandalonePage, Surface } from '@iluisa/strata/kit';

export default function StandalonePageExample() {
  return (
    <Surface flush>
      <StandalonePage className="page-content-read mx-auto space-y-4 px-6 py-10 text-center">
        <p className="text-lg font-semibold text-ink">Sign in</p>
        <p className="text-sm text-ink-muted">A page drawn without the app frame owns its own main.</p>
        <Button variant="primary">Continue</Button>
      </StandalonePage>
    </Surface>
  );
}
