/**
 * The value-axis label column.
 *
 * - A chart's value labels sit on the content edge. The labels are
 *   right-aligned (numbers compare by their last digit) in a column exactly as
 *   wide as the widest label, so the widest one starts at x = 0. A chart's
 *   `yAxisWidth` minimum defaults to 0: a reserved width indents short labels.
 * - Charts stacked over one time axis share one column, so their plots and ticks line up. Wrap them in
 *   `<ChartAxisGroup>`: every chart inside reports its widest label and draws
 *   with the group's widest, so the widest label of the whole stack is the one
 *   on the content edge. No caller measures text.
 */
import { createContext, useCallback, useContext, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

/** One chart header's natural height and its top on the page. */
type Head = { h: number; top: number };
type Group = {
  width: number;
  report: (id: string, w: number | null) => void;
  heads: Record<string, Head>;
  reportHead: (id: string, head: Head | null) => void;
};
const AxisGroup = createContext<Group | null>(null);

export function ChartAxisGroup({ children }: {
  /** The charts that share one value-axis column (any depth below). */
  children: ReactNode;
}) {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const report = useCallback((id: string, w: number | null) => {
    setWidths((p) => {
      if (w == null) {
        if (!(id in p)) return p;
        const next = { ...p };
        delete next[id];
        return next;
      }
      return p[id] === w ? p : { ...p, [id]: w };
    });
  }, []);
  const [heads, setHeads] = useState<Record<string, Head>>({});
  const reportHead = useCallback((id: string, head: Head | null) => {
    setHeads((p) => {
      if (head == null) {
        if (!(id in p)) return p;
        const next = { ...p };
        delete next[id];
        return next;
      }
      const was = p[id];
      return was && was.h === head.h && Math.abs(was.top - head.top) < 1 ? p : { ...p, [id]: head };
    });
  }, []);
  const width = Math.max(0, ...Object.values(widths));
  const value = useMemo(() => ({ width, report, heads, reportHead }), [width, report, heads, reportHead]);
  return <AxisGroup.Provider value={value}>{children}</AxisGroup.Provider>;
}

/**
 * Leaves the enclosing group: a chart drawn in
 * another frame, such as an expanded `ChartCard`'s dialog, neither reports
 * its labels to the stack's column nor draws with the stack's width.
 */
export function OutsideAxisGroup({ children }: { children: ReactNode }) {
  return <AxisGroup.Provider value={null}>{children}</AxisGroup.Provider>;
}

/** The shared column width of the enclosing group (0 outside one). Read it before the chart's geometry. */
export function useAxisGroupWidth(): number {
  return useContext(AxisGroup)?.width ?? 0;
}

/** Reports this chart's own widest label to the enclosing group (no-op outside one). */
export function useReportAxisWidth(natural: number) {
  const g = useContext(AxisGroup);
  const id = useId();
  const report = g?.report;
  useLayoutEffect(() => { report?.(id, natural); }, [report, id, natural]);
  useLayoutEffect(() => () => { report?.(id, null); }, [report, id]);
}

/**
 * Charts of one group that sit side by side share one header height, so their
 * plots start at one y: a chart whose facts line wraps (or drops "Latest")
 * does not push its plot below its neighbour's. Charts
 * stacked in a column (a phone) have different tops and are left alone.
 *
 * Returns the ref for the header's natural content and the min-height for the
 * box around it. Outside a group it does nothing.
 */
export function useAlignedHeader(): { ref: (el: HTMLElement | null) => void; minHeight: number | undefined } {
  const g = useContext(AxisGroup);
  const id = useId();
  const reportHead = g?.reportHead;
  const [el, setEl] = useState<HTMLElement | null>(null);
  const last = useRef<Head | null>(null);
  useLayoutEffect(() => {
    if (!el || !reportHead) return undefined;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      const box = (el.parentElement ?? el).getBoundingClientRect();
      const top = Math.round(box.top + (typeof window !== 'undefined' ? window.scrollY : 0));
      const head = { h, top };
      if (last.current && last.current.h === h && Math.abs(last.current.top - top) < 1) return;
      last.current = head;
      reportHead(id, head);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return () => reportHead(id, null);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.parentElement?.parentElement) ro.observe(el.parentElement.parentElement);
    return () => { ro.disconnect(); last.current = null; reportHead(id, null); };
  }, [el, reportHead, id]);
  const mine = g?.heads[id];
  let minHeight: number | undefined;
  if (g && mine) {
    const row = Object.values(g.heads).filter((o) => Math.abs(o.top - mine.top) < 2);
    const tallest = Math.max(...row.map((o) => o.h));
    if (row.length > 1 && tallest > mine.h) minHeight = tallest;
  }
  return { ref: setEl, minHeight };
}
