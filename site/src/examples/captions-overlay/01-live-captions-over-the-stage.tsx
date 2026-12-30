import { CaptionsOverlay, type CaptionLine } from '@iluisa/strata/kit';

const LINES: CaptionLine[] = [
  { id: '1', speaker: 'Ada Moss', text: 'Errors are flat at fifty percent.', final: true },
  { id: '2', speaker: 'Sam Okafor', text: 'Then let us take it to every region after', final: false },
];

// The overlay places nothing itself: put it along the foot of your positioned stage.
export default function LiveCaptionsOverTheStage() {
  return (
    <div className="relative h-56 rounded-lg bg-sunken">
      <div className="absolute inset-x-0 bottom-3">
        <CaptionsOverlay lines={LINES} />
      </div>
    </div>
  );
}
