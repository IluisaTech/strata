import { Button, Section, Surface } from '@iluisa/strata/kit';

// flush: the heading and its controls share one row with no space under it,
// so the header sits on what follows. errorSize="small": a failed group on a
// settings page says so at the small size.
export default function FlushAndSmallError() {
  return (
    <div className="space-y-8">
      <Section title="Files changed" count={3} flush wide actions={<Button size="sm">Split view</Button>}>
        <Surface><p className="text-small text-ink-muted">src/app.ts, src/routes.ts, README.md</p></Surface>
      </Section>
      <Section title="Secret scanning" weight="group" state="error" error={new Error('The scan settings could not be read.')} errorSize="small">
        <p>Settings</p>
      </Section>
    </div>
  );
}
