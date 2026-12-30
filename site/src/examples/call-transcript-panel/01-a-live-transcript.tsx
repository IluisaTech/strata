import { CallTranscriptPanel, type TranscriptLine } from '@iluisa/strata/kit';

const LINES: TranscriptLine[] = [
  { id: '1', speaker: 'Ada Moss', at: '10:02', text: 'The ingress change is at fifty percent.', final: true },
  { id: '2', speaker: 'Ada Moss', at: '10:02', text: 'Errors are flat so far.', final: true },
  { id: '3', speaker: 'Sam Okafor', at: '10:03', text: 'Good. Let us give it an hour, then roll the rest.', final: true },
  { id: '4', speaker: 'Lin Park', at: '10:04', text: 'I will watch the p99 graph while', final: false },
];

export default function ALiveTranscript() {
  return (
    <div className="h-96 w-80">
      <CallTranscriptPanel lines={LINES} />
    </div>
  );
}
