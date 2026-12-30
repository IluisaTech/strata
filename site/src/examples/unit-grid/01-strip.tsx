import { UnitGrid, type Unit } from '@iluisa/strata/kit';

const nodes: Unit[] = Array.from({ length: 20 }, (_, i) => ({
  id: `n${i + 1}`,
  name: `Node ${i + 1}`,
  state: i < 17 ? 'running' : i < 19 ? 'joining' : 'empty',
}));

export default function Strip() {
  return (
    <div className="page-content-read">
      <UnitGrid label="Nodes in this run" units={nodes} words={{ running: 'Training' }} />
    </div>
  );
}
