/**
 * `ChartCard`.
 *
 * One small chart in a grid of small charts: a title, an expand control that
 * opens the same chart larger in a `Modal`, the drawing, and its legend: three
 * cards across, a smooth line per series, minimal axes, and each series'
 * figure right-aligned in the legend.
 *
 * The card names the chart, so the chart inside hides its own title (it is
 * still the figure's accessible name) and draws its menu (the app's `actions`)
 * in the card's header, beside Expand. Inside the card the table draws no
 * box of its own (`ChartSurfaceContext`): the card is the edge.
 *
 * `children` is called twice over the card's life — `expanded: false` for
 * the card, `true` for the dialog — so the caller decides what the larger
 * view adds (full axes, a taller plot).
 *
 * Side-effect free and outside the first paint.
 */
import { useState, type ReactNode } from 'react';
import { Maximize2 } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';
import { ChartSurfaceContext } from './charts/parts';
import { OutsideAxisGroup } from './charts/axisColumn';

export interface ChartCardView {
  expanded: boolean;
  /** Where the chart draws its table toggle (`toggleHost`). */
  toggleHost: HTMLElement | null;
}

/**
 * @deprecated Since 0.2.0: use `Surface title=… actions=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function ChartCard({ title, className = '', children, ...rest }: {
  title: string;
  className?: string;
  children: (view: ChartCardView) => ReactNode;
} & { [data: `data-${string}`]: string | boolean | undefined }) {
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  return (
    <div data-chart-card className={`flex min-w-0 flex-col s-corner-surface border border-edge bg-panel p-4 ${className}`} {...rest}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-sm font-medium text-ink">{title}</h3>
        <div className="-mr-1.5 -mt-1 flex shrink-0 items-center">
          <span ref={setHost} className="inline-flex" />
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Expand ${title}`}
            icon={<Maximize2 className="h-3.5 w-3.5" aria-hidden />}
            onClick={() => setOpen(true)}
          />
        </div>
      </div>
      <ChartSurfaceContext.Provider value="card">
        <div className="min-w-0 flex-1">{children({ expanded: false, toggleHost: host })}</div>
      </ChartSurfaceContext.Provider>
      <Modal open={open} title={title} size="xl" onClose={() => setOpen(false)}>
        {/* The dialog is its own frame: its chart leaves any ChartAxisGroup the card sits in. */}
        <OutsideAxisGroup>
          <div className="min-w-0">{open && children({ expanded: true, toggleHost: null })}</div>
        </OutsideAxisGroup>
      </Modal>
    </div>
  );
}
