import { PageShell } from '@iluisa/strata/kit';

export default function APageTitledForAssistiveTechnology() {
  return (
    <PageShell srTitle="payments / src / main.go" className="space-y-2">
      <p className="font-mono text-xs text-ink-muted">payments / src / main.go</p>
      <p className="text-sm text-ink">
        A page whose identity is a path keeps a visually hidden heading through srTitle.
      </p>
    </PageShell>
  );
}
