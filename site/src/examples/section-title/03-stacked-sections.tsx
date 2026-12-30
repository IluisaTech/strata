import { Section } from '@iluisa/strata/kit';

export default function StackedSections() {
  return (
    <div className="space-y-section">
      <Section title="Overview">
        <p className="text-sm text-ink">Builds the payments service on every push to main.</p>
      </Section>
      <Section title="Triggers" ruled>
        <p className="text-sm text-ink">Push to main · Pull request · Every night at 02:00</p>
      </Section>
    </div>
  );
}
