import { Sparkline } from '@iluisa/strata/kit';

const checkpoints = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const mmlu = [14.2, 18.5, 21.0, 23.8, 25.6, 27.1, 28.9, 30.2, 31.4];
const bench = [null, null, 2.2, null, null, 5.6, null, null, 9.0];
const ck = (v: number) => `checkpoint ${v}`;
const one = (v: number) => v.toFixed(1);

export default function BenchmarkRows() {
  return (
    <div className="page-content-read grid divide-y divide-edge">
      <div className="py-2">
        <Sparkline
          title="MMLU-Pro, every checkpoint"
          lead={<span className="text-small text-ink">MMLU-Pro</span>}
          x={checkpoints} xKind="linear" xFormat={ck} values={mmlu}
          points last slot={1} layout="row" formatValue={one}
        />
      </div>
      <div className="py-2">
        <Sparkline
          title="Terminal-Bench 2.1, chosen checkpoints"
          lead={<span className="text-small text-ink">Terminal-Bench 2.1</span>}
          x={checkpoints} xKind="linear" xFormat={ck} values={bench}
          points connect last slot={2} layout="row" formatValue={one}
        />
      </div>
    </div>
  );
}
