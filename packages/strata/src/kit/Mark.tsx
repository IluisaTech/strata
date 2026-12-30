/**
 * The Iluisa mark: a ball lit from one side.
 *
 * It has its own two drawings, one for light grounds and one for dark, and is
 * never tinted or shown without its light. `tone` follows the theme by
 * default; say `dark` on a ground that is dark in both themes.
 *
 * `busy` is for work that is really running (a build, an answer being
 * written). Readers who ask for less motion get the still picture.
 *
 * `aria-hidden`: the word "Iluisa" or a label is beside it as real text.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LIGHT_ON_LIGHT, REST, darkPath, lightPaths, lookingAround, sizeFor, turnIsDone, type MarkPose, type MarkSize } from './markGeometry';

export interface MarkProps {
  className?: string;
  /** Rendered width in pixels. Left out, the mark measures itself. */
  size?: number;
  /** `auto` follows the theme; `light` and `dark` name the ground it sits on. */
  tone?: 'auto' | 'light' | 'dark';
  busy?: boolean;
}

function usePose(busy: boolean): MarkPose {
  const [pose, setPose] = useState(REST);
  const wanted = useRef(busy);
  wanted.current = busy;
  const frame = useRef(0);
  useEffect(() => {
    // A turn already under way is finished, so work that flickers never makes the mark jump.
    if (!busy || frame.current) return;
    const less = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (less?.matches) return;
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      if (less?.matches || (!wanted.current && turnIsDone(now - start))) {
        frame.current = 0;
        setPose(REST);
        return;
      }
      setPose(lookingAround(now - start));
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [busy]);
  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);
  return pose;
}

export { LIGHT_ON_LIGHT };

export function Mark({ className = '', size, tone = 'auto', busy = false }: MarkProps) {
  const ref = useRef<SVGSVGElement>(null);
  const [measured, setMeasured] = useState<MarkSize>('mid');
  useLayoutEffect(() => {
    const el = ref.current;
    if (size != null || !el) return;
    const read = () => {
      const width = el.getBoundingClientRect().width;
      if (width) setMeasured(sizeFor(width));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [size]);
  const drawing = size != null ? sizeFor(size) : measured;
  const pose = usePose(busy);
  const lit = lightPaths(drawing, pose);
  const ground = tone === 'auto' ? 'iluisa-mark-auto' : tone === 'dark' ? 'iluisa-mark-on-dark' : '';
  return (
    <svg
      ref={ref}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`${ground} ${className}`}
      aria-hidden="true"
      focusable="false"
      data-brand-mark
      data-mark-drawing={drawing}
      data-busy={busy || undefined}
    >
      <g className="iluisa-mark-light">
        <path d={lit.light} fill={LIGHT_ON_LIGHT} />
        <path d={lit.body} fill="#141416" />
      </g>
      <g className="iluisa-mark-dark">
        <circle cx="50" cy="50" r="49" fill={drawing === 'small' ? '#47474f' : '#45454f'} />
        <path d={darkPath(drawing, pose)} fill="#fff" />
      </g>
    </svg>
  );
}

export default Mark;
