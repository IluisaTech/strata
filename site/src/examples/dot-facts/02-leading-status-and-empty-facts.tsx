import { DotFacts, StatusTag } from '@iluisa/strata/kit';

export default function LeadingStatusAndEmptyFacts() {
  const branch: string | null = null;
  return (
    <DotFacts
      className="text-small text-ink-muted"
      items={[
        <StatusTag key="s" state="running" />,
        'payments',
        branch,
        { fact: '7f3a9c2', className: 'font-mono' },
        '2 h ago',
      ]}
    />
  );
}
