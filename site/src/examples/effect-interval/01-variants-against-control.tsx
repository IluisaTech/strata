import { EffectInterval } from '@iluisa/strata/kit';

const DOMAIN: [number, number] = [-0.1, 0.1];

/** Two variants against A on one shared range: one clear of no change, one not. */
export default function VariantsAgainstControl() {
  return (
    <div className="page-content-read space-y-4">
      <EffectInterval label="B vs A, start rate" estimate={0.032} low={-0.005} high={0.069} domain={DOMAIN} />
      <EffectInterval label="C vs A, start rate" estimate={0.058} low={0.021} high={0.095} domain={DOMAIN} />
    </div>
  );
}
