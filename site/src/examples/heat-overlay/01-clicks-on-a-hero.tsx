import { HeatOverlay } from '@iluisa/strata/kit';

const GRID = [
  [3, 1, 0, 0],
  [12, 6, 2, 1],
  [48, 21, 4, 0],
  [2, 1, 0, 0],
];

export default function ClicksOnAHero() {
  return (
    <div className="page-content-read">
      <HeatOverlay label="Clicks on the home hero, last 14 days" grid={GRID}>
        <div className="flex h-48 flex-col justify-center gap-3 bg-panel p-6">
          <p className="text-title text-ink">Ship it today</p>
          <p className="text-body text-ink-muted">Push the app; the rest comes with it.</p>
          <span className="w-fit rounded-md border border-edge px-3 py-1 text-small text-ink">Request access</span>
        </div>
      </HeatOverlay>
    </div>
  );
}
