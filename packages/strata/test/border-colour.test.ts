/**
 * One border colour. At rest every edge is the one grey; hover and focus step
 * one darker (`--border-hover`, `edge-hover`); only an error recolours a border.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOKENS } from '../src/tokens/tokens';

const ROOT = join(__dirname, '..');
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const FILES = [...walk(join(ROOT, 'src')), join(ROOT, 'css/strata.css')].filter((f) => /\.(tsx?|css)$/.test(f) && !/\.test\.|\/tokens\//.test(f));

/** A colour a border may name: the edge tokens, an error, none, or the system's own. */
const CSS_OK = /^(var\(--(edge|edge-strong|border-subtle|border-strong|border-control|border-hover|edge-hover|strata-table-rule|strata-grid-rule|tone-danger-[a-z]+|color-danger[a-z-]*|tone-(success|warning|info|violet|neutral)-border)\b|transparent|inherit|currentColor|canvas|canvastext|highlight|buttontext|graytext|var\(--bg-)/i;
const CSS = /(?<![a-z-])border(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?(?:-color)?\s*:\s*([^;{}'"]+)/g;
const CLASS = /(?<![a-z-])border(?:-[trblxy])?-(accent|ink(?:-muted|-faint)?|black|white|gray-\d+|primary)(?![a-z-])/g;

/** Filled controls, indicator rules and data marks: the colour is the mark, not an outline. */
const ALLOW: Record<string, number> = {
  'src/kit/Field.tsx': 5, // a checked box or switch is a filled control
  'src/kit/Menu.tsx': 1, // the same, in a menu
  'src/kit/Progress.tsx': 1, // the spinner's arc
  'src/kit/Slider.tsx': 1, // the thumb
  'src/kit/StatusTag.tsx': 1, // a status ring
  'src/kit/Stepper.tsx': 2, // the step indicator rule and number
  'src/kit/Tabs.tsx': 1, // the current tab's underline
  'src/kit/TimelineLanes.tsx': 3, // marks on a timeline
  'src/kit/PresenceStack.css': 1, // a person's colour
  'src/kit/datetime/schedule.css': 1, // the chosen time, drawn over the busy rows
  'src/kit/map/geomap.css': 1, // a map marker
  'src/kit/markdown-editor/MarkdownEditor.css': 2, // a quote bar and a mark
  'src/kit/markdown.css': 1, // a checked task box
  'src/kit/canvas/Canvas.css': 2, // the spinner
  'src/kit/chat/Chat.css': 1, // the away presence ring
};

const found = (): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const f of FILES) {
    const text = readFileSync(f, 'utf8');
    const hits = [...text.matchAll(CLASS)].map((m) => m[0]);
    if (f.endsWith('.css')) {
      for (const m of text.matchAll(CSS)) {
        const colour = m[1]!.match(/#[0-9a-f]{3,8}\b|rgba?\(|var\(--[a-z0-9-]+/i)?.[0];
        if (colour && !CSS_OK.test(colour) && !/var\(--(radius|space|dur|ease|strata-presence-ring|strata-md-peer)/.test(colour)) hits.push(m[0]);
      }
    }
    if (hits.length) out[relative(ROOT, f)] = hits;
  }
  return out;
};

describe('one border colour', () => {
  it('subtle, strong and control are one grey in both themes; hover is one step darker', () => {
    for (const theme of ['light', 'dark'] as const) {
      const t = TOKENS[theme] as Record<string, string>;
      expect(t['--border-control']).toBe(t['--border-subtle']);
      expect(t['--border-strong']).toBe(t['--border-subtle']);
      expect(t['--border-hover']).not.toBe(t['--border-subtle']);
    }
  });

  it('no file sets a border colour of its own', () => {
    const over = Object.entries(found()).filter(([f, hits]) => hits.length > (ALLOW[f] ?? 0));
    expect(over).toEqual([]);
  });
});
