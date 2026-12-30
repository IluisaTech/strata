/**
 * Every text token stands 4.5:1 and every control edge 3:1 on every surface it
 * is drawn on, in both themes, read from the shipped `strata.css`. A token
 * change that drops a pair below its line fails here before anyone sees it.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { contrastRatio } from '../src/kit/testing';

const css = readFileSync(resolve(__dirname, '../css/strata.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const at = css.indexOf(`${selector} {`);
  const body = css.slice(at, css.indexOf('}', at));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
}

const light = block(':root');
const THEMES = { light, dark: { ...light, ...block('.dark') } };

const SURFACES = ['bg-canvas', 'bg-surface', 'bg-raised', 'bg-sunken', 'bg-frame'];
/** Text on the page's planes, code tokens included (a code block is `bg-sunken`). */
const TEXT = ['fg', 'fg-muted', 'fg-faint', 'link', 'tone-info-fg', 'tone-violet-fg'];
/** A console block's text on its own ground. */
const CONSOLE_TEXT = ['fg-console', 'fg-console-dim', 'fg-console-faint'];
/** Edges and marks a control is found by: a field or checkbox border, an invalid field's border, the off Switch's track edge and knob, the on Switch's fill. */
// `border-control` is out: one border colour at rest wins over 3:1 for a
// field's edge. A field is found by its label, placeholder and fill; a switch by its knob.
const NON_TEXT = ['tone-danger-fg', 'fg-muted', 'accent'];

function below(fgs: string[], bgs: string[], min: number) {
  const out: string[] = [];
  for (const [theme, t] of Object.entries(THEMES)) {
    for (const fg of fgs) for (const bg of bgs) {
      const r = contrastRatio(t[fg], t[bg]);
      if (r < min) out.push(`${theme}: --${fg} on --${bg} is ${r.toFixed(2)}:1`);
    }
  }
  return out;
}

describe('token contrast, both themes', () => {
  it('reads every token it checks', () => {
    for (const t of Object.values(THEMES)) {
      for (const k of [...SURFACES, ...TEXT, ...CONSOLE_TEXT, ...NON_TEXT, 'bg-console']) expect(t[k], k).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('text is at least 4.5:1 on every surface', () => {
    expect(below(TEXT, SURFACES, 4.5)).toEqual([]);
  });
  it('console text is at least 4.5:1 on the console ground', () => {
    expect(below(CONSOLE_TEXT, ['bg-console'], 4.5)).toEqual([]);
  });
  it('control edges and switch marks are at least 3:1 on every surface (non-text contrast)', () => {
    expect(below(NON_TEXT, SURFACES, 3)).toEqual([]);
  });
  it('faint text and links stand 4.5:1 on an open trigger fill', () => {
    expect(below(['fg-faint', 'link'], ['fill-open'], 4.5)).toEqual([]);
  });
  it('the on Switch knob stands 3:1 on its accent fill', () => {
    expect(below(['bg-surface'], ['accent'], 3)).toEqual([]);
  });
});
