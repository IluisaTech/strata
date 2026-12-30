// @vitest-environment jsdom
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BLOCK_ATTR, pageBootstrapHtml, type PageContent } from './contract';
import { PageProvider, Region, resetPageBootstrap, seedContent, type BlocksHost } from './react';
import { registry } from '../kit/testutil/blocks-site';

function Shell({ content, edit }: { content?: PageContent; edit?: boolean }) {
  return (
    <PageProvider registry={registry} route="/" content={content} edit={edit}>
      <header><Region part="header" name="nav" /></header>
      <main><Region name="main" /></main>
      <aside><Region name="aside" /></aside>
    </PageProvider>
  );
}

const stored = (): PageContent => {
  const c = seedContent(registry, '/')!;
  c.page.id = '00000000-0000-8000-8000-000000000001';
  c.page.regions.main[0].props.title = 'Stored title';
  c.page.regions.main[0].props.lede = 'With <b>raw</b> and **bold**';
  return c;
};

/** The same markup as the browser serialises it (void elements, attribute quoting). */
const norm = (html: string) => { const t = document.createElement('template'); t.innerHTML = html; return t.innerHTML; };

afterEach(() => { document.body.innerHTML = ''; resetPageBootstrap(); delete window.__iluisaBlocks; });

async function hydrateFromServer(html: string, el: JSX.Element) {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  await act(async () => { hydrateRoot(container, el, { onRecoverableError: (e) => { throw e; } }); });
  const calls = errors.mock.calls.slice();
  errors.mockRestore();
  return { container, calls };
}

describe('render parity', () => {
  it('server HTML equals the hydrated output (live)', async () => {
    const c = stored();
    const html = renderToString(<Shell content={c} />);
    expect(html).toContain('Stored title');
    expect(html).toContain('With &lt;b&gt;raw&lt;/b&gt; and <strong>bold</strong>');
    expect(html).not.toContain('data-iluisa-region');
    const { container, calls } = await hydrateFromServer(html, <Shell content={c} />);
    expect(calls).toEqual([]);
    expect(container.innerHTML).toBe(norm(html));
  });

  it('server HTML equals the hydrated output from the bootstrap (edit)', async () => {
    const c = stored();
    const html = renderToString(<Shell content={c} edit />);
    expect(html).toContain('data-iluisa-region');
    expect(html).toContain('data-iluisa-empty');
    const boot = document.createElement('div');
    boot.innerHTML = pageBootstrapHtml(c, { edit: true });
    document.body.appendChild(boot.firstChild!);
    const ready = vi.fn();
    window.addEventListener('iluisa:blocks:ready', ready);
    const { container, calls } = await hydrateFromServer(html, <Shell />);
    window.removeEventListener('iluisa:blocks:ready', ready);
    expect(calls).toEqual([]);
    expect(container.innerHTML).toBe(norm(html));
    expect(ready).toHaveBeenCalledTimes(1);
    const host = window.__iluisaBlocks as BlocksHost;
    expect(host.blocksSha).toBe(registry.manifest.sha);
    expect(host.getContent().page.regions.main[0].props.title).toBe('Stored title');

    const next = structuredClone(host.getContent());
    next.page.regions.main.reverse();
    const rendered = vi.fn();
    window.addEventListener('iluisa:blocks:rendered', rendered);
    await act(async () => host.setContent(next));
    expect(rendered).toHaveBeenCalled();
    const order = [...container.querySelectorAll(`main > [data-iluisa-region] > [${BLOCK_ATTR}]`)].map((e) => e.getAttribute(BLOCK_ATTR));
    expect(order).toEqual(next.page.regions.main.map((b) => b.id));
    // The same tree drawn by the server matches what the frame now shows.
    expect(container.innerHTML).toBe(norm(renderToString(<Shell content={next} edit />)));
  });

  it('hides hidden blocks and unknown types outside edit mode', () => {
    const c = stored();
    c.page.regions.main[0].meta = { hidden: true };
    c.page.regions.main.push({ id: '00000000-0000-8000-8000-0000000000ff', type: 'gone.block', props: {} });
    const live = renderToString(<Shell content={c} />);
    expect(live).not.toContain('Stored title');
    expect(live).not.toContain('gone.block');
    expect(renderToString(<Shell content={c} edit />)).toContain('data-iluisa-missing');
  });

  it('marks props and list items', () => {
    const html = renderToString(<Shell content={stored()} />);
    expect(html).toContain('data-iluisa-prop="title"');
    expect(html).toMatch(/data-iluisa-item="[0-9a-f-]{36}"/);
  });
});
