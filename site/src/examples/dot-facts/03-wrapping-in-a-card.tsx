import { DotFacts, Surface } from '@iluisa/strata/kit';

export default function WrappingInACard() {
  return (
    <div className="page-content-read grid grid-cols-3">
      <Surface>
        <div className="text-sm font-medium text-ink">acme/pretrain</div>
        <DotFacts
          wrap
          className="text-small text-ink-muted"
          items={[
            '17 × 8 B300',
            'us-central1-b',
            'checkpoint every 30 min to gs://acme-ckpt/pretrain/run-16',
          ]}
        />
      </Surface>
    </div>
  );
}
