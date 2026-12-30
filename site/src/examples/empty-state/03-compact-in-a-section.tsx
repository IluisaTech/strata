import { Section, StateMessage } from '@iluisa/strata/kit';

export default function CompactInASection() {
  return (
    <div className="page-content-read">
      <Section title="Access keys">
        <StateMessage
          kind="empty"
          compact
          what="No access keys yet."
          why="Keys you create appear here."
        />
      </Section>
    </div>
  );
}
