// @vitest-environment jsdom
/**
 * L4-4: `Markdown density="preview"` is an excerpt for a clipped row. It is cut
 * at `lines`, and draws no block chrome: no Copy button, no focusable code or
 * table region, links and tasks as words, a picture as its words. The full
 * document still draws its chrome (the planted half: the same source without
 * `preview` has every part this test says the preview drops).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Markdown } from './markdown';
import { axeCheck } from './testing';

afterEach(cleanup);

const SOURCE = [
  'See [the runbook](https://example.com/runbook) and [home](/app/home).',
  '',
  '```sh',
  'kubectl get pods --all-namespaces --output wide --sort-by .metadata.creationTimestamp',
  '```',
  '',
  '| Name | State |',
  '| --- | --- |',
  '| api | up |',
  '',
  '- [ ] Ship it',
  '',
  '![Deploy graph](https://example.com/graph.png)',
].join('\n');

const chrome = (root: HTMLElement) => ({
  copy: root.querySelectorAll('button').length,
  focusable: root.querySelectorAll('[tabindex="0"]').length,
  regions: root.querySelectorAll('[role="region"]').length,
  links: root.querySelectorAll('a').length,
  liveTasks: [...root.querySelectorAll('input[type="checkbox"]')].filter((i) => !(i as HTMLInputElement).disabled).length,
});

describe('Markdown density="preview"', () => {
  it('drops the block chrome', () => {
    const toggle = vi.fn();
    const { container } = render(<Markdown density="preview" onToggleTask={toggle}>{SOURCE}</Markdown>);
    expect(chrome(container)).toEqual({ copy: 0, focusable: 0, regions: 0, links: 0, liveTasks: 0 });
    expect(container.textContent).toContain('the runbook');
    expect(container.textContent).toContain('Deploy graph');
  });

  it('planted: the full document has every part the preview drops', () => {
    const { container } = render(<Markdown onToggleTask={() => {}}>{SOURCE}</Markdown>);
    const c = chrome(container);
    expect(c.copy).toBeGreaterThan(0);
    expect(c.focusable).toBeGreaterThan(0);
    expect(c.regions).toBeGreaterThan(0);
    expect(c.links).toBeGreaterThan(0);
    expect(c.liveTasks).toBeGreaterThan(0);
  });

  it('a click on a task in a preview changes nothing', async () => {
    const toggle = vi.fn();
    const { container } = render(<Markdown density="preview" onToggleTask={toggle}>{'- [ ] Ship it'}</Markdown>);
    await userEvent.click(container.querySelector('input[type="checkbox"]') as HTMLElement);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('is cut at lines (3 by default)', () => {
    const { container, rerender } = render(<Markdown density="preview">{SOURCE}</Markdown>);
    const root = container.firstElementChild as HTMLElement;
    expect(root.getAttribute('data-density')).toBe('preview');
    expect(root.style.getPropertyValue('--strata-preview-lines')).toBe('3');
    rerender(<Markdown density="preview" lines={2}>{SOURCE}</Markdown>);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--strata-preview-lines')).toBe('2');
  });

  it('the sheet clamps the root and keeps code from scrolling', () => {
    const css = readFileSync(join(__dirname, 'markdown.css'), 'utf8');
    const rule = css.match(/\.strata-prose\[data-density="preview"\] \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toMatch(/-webkit-line-clamp: var\(--strata-preview-lines/);
    expect(rule).toMatch(/overflow: hidden/);
    const code = css.match(/\.strata-prose\[data-density="preview"\] \.strata-markdown__pre \{([^}]*)\}/)?.[1] ?? '';
    expect(code).toMatch(/white-space: pre-wrap/);
    expect(code).toMatch(/overflow: hidden/);
  });

  it('has no serious axe findings inside a row button', async () => {
    const { container } = render(<button type="button"><Markdown density="preview">{SOURCE}</Markdown></button>);
    expect(await axeCheck(container)).toEqual([]);
  });
});
