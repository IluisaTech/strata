import { KeyValue, KeyValues, Surface, UnitGrid, type Unit } from '@iluisa/strata/kit';

const nodes: Unit[] = Array.from({ length: 12 }, (_, i) => ({
  id: `n${i + 1}`,
  name: `Node ${i + 1}`,
  state: i < 10 ? 'running' : 'joining',
}));

export default function SideBySide() {
  return (
    <div className="grid grid-cols-[1.6fr_1fr] gap-3">
      <Surface label="Progress">
        <UnitGrid label="Nodes in this run" units={nodes} />
      </Surface>
      <Surface title="Run">
        <KeyValues variant="rows">
          <KeyValue label="GPUs">12 × 8 B300</KeyValue>
          <KeyValue label="Where">us-central1-b</KeyValue>
          <KeyValue label="Billed">$2,975</KeyValue>
        </KeyValues>
      </Surface>
    </div>
  );
}
