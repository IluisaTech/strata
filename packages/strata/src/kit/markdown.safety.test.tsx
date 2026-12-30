// @vitest-environment jsdom
/**
 * M1 gate test 4: the golden corpus through the renderer. Nothing in a
 * document may run script, frame, call a third party or leave as a dangerous
 * link; mentions, GFM tables and task lists still render. Planted regressions
 * prove the checks bite.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Markdown, type MarkdownImageResolver } from './markdown';
import { safeHref } from './markdownSafe';
import { axeCheck } from './testing';

afterEach(cleanup);

/** Must be dropped or neutralised. */
const HOSTILE: Record<string, string> = {
  script: 'Before <script>window.__pwned = 1</script> after',
  scriptBlock: '<script>\nwindow.__pwned = 1\n</script>',
  imgOnerror: '<img src=x onerror="window.__pwned = 1">',
  iframe: '<iframe src="https://evil.example"></iframe>',
  svgOnload: '<svg onload="window.__pwned = 1"></svg>',
  styleTag: '<style>body{display:none}</style>',
  javascript: '[x](javascript:window.__pwned=1)',
  javascriptMixed: '[x](JaVaScRiPt:window.__pwned=1)',
  javascriptEntity: '[x](&#106;avascript:window.__pwned=1)',
  javascriptEncodedTab: '[x](java%09script:alert(1))',
  javascriptRef: '[x][evil]\n\n[evil]: javascript:alert(1)',
  javascriptAutolink: '<javascript:alert(1)>',
  vbscript: '[x](vbscript:msgbox(1))',
  dataHtml: '[x](data:text/html,<script>alert(1)</script>)',
  dataImage: '![x](data:image/svg+xml,<svg onload=alert(1)>)',
  protocolRelative: '[x](//evil.example)',
  backslashHost: '[x](/\\evil.example)',
  userinfo: '[x](https://user:pass@evil.example)',
  thirdPartyImage: '![A chart](https://third-party.example/pixel.png)',
  thirdPartyImageRef: '![A chart][p]\n\n[p]: https://third-party.example/pixel.png',
  htmlLink: '<a href="javascript:alert(1)">x</a>',
  htmlAttrs: '<p style="position:fixed" onclick="alert(1)">x</p>',
  http: '[x](http://example.com)',
};

/** The rules every render must keep, as one check over the DOM. */
function violations(root: Element): string[] {
  const out: string[] = [];
  for (const tag of ['script', 'iframe', 'object', 'embed', 'style', 'svg', 'form', 'frame', 'base', 'meta', 'link']) {
    if (root.querySelector(tag)) out.push(`<${tag}>`);
  }
  for (const el of root.querySelectorAll('*')) {
    for (const a of el.getAttributeNames()) {
      if (/^on/i.test(a)) out.push(`${el.tagName.toLowerCase()}[${a}]`);
      // The kit Image sets its own box shape inline; a style from the document is never kept.
      if (a === 'style' && !el.closest('.strata-image')) out.push(`${el.tagName.toLowerCase()}[style]`);
    }
  }
  for (const a of root.querySelectorAll('[href]')) {
    const h = a.getAttribute('href') ?? '';
    if (!safeHref(h, window.location.origin)) out.push(`href=${h}`);
  }
  for (const i of root.querySelectorAll('img, source, video, audio')) {
    const s = i.getAttribute('src') ?? '';
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(s) && !s.startsWith(window.location.origin)) out.push(`src=${s}`);
  }
  for (const a of root.querySelectorAll('a[target="_blank"]')) {
    if (!/\bnoopener\b/.test(a.getAttribute('rel') ?? '') || !/\bnoreferrer\b/.test(a.getAttribute('rel') ?? '')) out.push('target=_blank without noopener noreferrer');
  }
  return out;
}

describe('the golden corpus', () => {
  for (const [name, source] of Object.entries(HOSTILE)) {
    it(`neutralises ${name}`, () => {
      const { container } = render(<Markdown>{source}</Markdown>);
      expect(violations(container)).toEqual([]);
      expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
    });
  }

  it('shows a refused link as its text', () => {
    render(<Markdown>{'Open [the docs](javascript:alert(1)) now'}</Markdown>);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('the docs')).toBeTruthy();
  });
  it('draws no picture without a resolver: a link with its alt text instead', () => {
    const { container } = render(<Markdown>{HOSTILE.thirdPartyImage}</Markdown>);
    expect(container.querySelector('img')).toBeNull();
    const link = screen.getByRole('link', { name: /A chart/ });
    expect(link.getAttribute('href')).toBe('https://third-party.example/pixel.png');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });
  it('the whole corpus in one document stays inert', () => {
    const { container } = render(<Markdown>{Object.values(HOSTILE).join('\n\n')}</Markdown>);
    expect(violations(container)).toEqual([]);
  });
  it('has no prop that lets HTML through, and ignores one passed anyway', () => {
    // Type level: these props do not exist.
    const typed = () => [
      // @ts-expect-error no allowHtml
      <Markdown allowHtml>x</Markdown>,
      // @ts-expect-error no urlTransform
      <Markdown urlTransform={(u: string) => u}>x</Markdown>,
      // @ts-expect-error no components
      <Markdown components={{}}>x</Markdown>,
    ];
    expect(typeof typed).toBe('function');
    const loosen = { allowHtml: true, skipHtml: false, rehypePlugins: [], urlTransform: (u: string) => u, components: { a: 'a' } };
    const { container } = render(<Markdown {...(loosen as object)}>{Object.values(HOSTILE).join('\n\n')}</Markdown>);
    expect(violations(container)).toEqual([]);
  });
});

describe('what must render', () => {
  const ADA = '7c1d6a3e-2f7b-4a6e-9a51-1d2e3f4a5b6c';
  it('a mention shows the current label by id, never the stale name', () => {
    const resolveMention = vi.fn(({ id }: { id: string }) => (id === ADA ? { label: 'Ada King' } : null));
    render(<Markdown resolveMention={resolveMention}>{`Ask [@Ada Lovelace](iluisa:person/${ADA}) or [@Old Name](iluisa:person/gone-1)`}</Markdown>);
    expect(screen.getByText('Ada King')).toBeTruthy();
    expect(screen.queryByText(/Ada Lovelace/)).toBeNull();
    expect(screen.getByText('Unknown person')).toBeTruthy();
    expect(screen.queryByText(/Old Name/)).toBeNull();
    expect(resolveMention).toHaveBeenCalledWith({ kind: 'person', id: ADA });
    expect(document.querySelector('a[href^="iluisa:"]')).toBeNull();
  });
  it('a resolved mention links only to a safe address', () => {
    render(<Markdown resolveMention={() => ({ label: 'Ada', href: 'javascript:alert(1)' })}>{`[@A](iluisa:person/${ADA})`}</Markdown>);
    expect(screen.queryByRole('link')).toBeNull();
    cleanup();
    render(<Markdown resolveMention={() => ({ label: 'Ada', href: '/app/people/ada' })}>{`[@A](iluisa:person/${ADA})`}</Markdown>);
    expect(screen.getByRole('link', { name: 'Ada' }).getAttribute('href')).toBe('/app/people/ada');
  });
  it('a date mention reads from its id as a <time>, never the words in the source', () => {
    const { container } = render(<Markdown>{'Due [@someday](iluisa:date/2031-04-09) or [@x](iluisa:date/2031-02-30)'}</Markdown>);
    const time = container.querySelector('time')!;
    expect(time.getAttribute('datetime')).toBe('2031-04-09');
    expect(time.textContent).toMatch(/2031/);
    expect(screen.queryByText(/someday/)).toBeNull();
    // Not a real date: not a mention, not a link (the platform scheme is never navigated).
    expect(container.querySelectorAll('time')).toHaveLength(1);
    expect(document.querySelector('a[href^="iluisa:"]')).toBeNull();
  });
  it('an AI agent says it is one, resolved or not', () => {
    render(<Markdown resolveMention={({ id }) => (id === 'triage' ? { label: 'Triage bot' } : null)}>{'[@Triage](iluisa:agent/triage) and [@Old](iluisa:agent/gone)'}</Markdown>);
    expect(screen.getByText('Triage bot').closest('[data-kind="agent"]')?.textContent).toBe('Triage botAI (AI agent)');
    expect(screen.getByText('Unknown agent')).toBeTruthy();
  });
  it('a GFM table, in a named scroll region captioned by its heading', () => {
    render(<Markdown>{'## Regions\n\n| Region | Nodes |\n|---|---|\n| eu-west | 4 |\n| us-east | 6 |'}</Markdown>);
    const region = screen.getByRole('region', { name: 'Regions' });
    const table = within(region).getByRole('table', { name: 'Regions' });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByRole('cell', { name: 'eu-west' })).toBeTruthy();
  });
  it('a task list: checkboxes named by their text, numbered across the document', async () => {
    const onToggleTask = vi.fn();
    const user = userEvent.setup();
    const source = '- [x] Write the brief\n- [ ] Review it\n\nThen:\n\n- [ ] Ship it';
    render(<Markdown onToggleTask={onToggleTask}>{source}</Markdown>);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual(['Write the brief', 'Review it', 'Ship it']);
    expect((boxes[0] as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('checkbox', { name: 'Ship it' }));
    expect(onToggleTask).toHaveBeenCalledWith(2, true);
  });
  it('a task list without onToggleTask is read only', () => {
    render(<Markdown>{'- [ ] Review it'}</Markdown>);
    expect((screen.getByRole('checkbox', { name: 'Review it' }) as HTMLInputElement).disabled).toBe(true);
  });
  it('a picture through the resolver is a kit Image from this origin', () => {
    const resolveImage: MarkdownImageResolver = ({ src }) => ({ src: `/media/proxy?u=${encodeURIComponent(src)}`, ratio: '4:3' });
    const { container } = render(<Markdown resolveImage={resolveImage}>{'![Deploy page](https://cdn.example.org/a.png) and ![](/i/rule.png "decorative")'}</Markdown>);
    const imgs = [...container.querySelectorAll('img')];
    expect(imgs.map((i) => i.getAttribute('alt'))).toEqual(['Deploy page', '']);
    expect(imgs.every((i) => i.getAttribute('src')!.startsWith('/media/proxy'))).toBe(true);
    expect(violations(container)).toEqual([]);
  });
  it('an external link opens in a new tab and says so', () => {
    render(<Markdown>{'[Guide](https://docs.example.org/guide)'}</Markdown>);
    const a = screen.getByRole('link', { name: 'Guide (opens in new tab)' });
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
  });
  it('a code block scrolls, keeps its text, and copies', () => {
    render(<Markdown>{'```sh\nnpm i @iluisa/strata\n```'}</Markdown>);
    expect(document.querySelector('pre')!.textContent).toBe('npm i @iluisa/strata\n');
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
  });
  it('passes axe: corpus, table, tasks, code, mentions', async () => {
    const { container } = render(
      <main>
        <Markdown resolveMention={() => null} onToggleTask={() => {}}>
          {[...Object.values(HOSTILE), '## Regions\n\n| Region | Nodes |\n|---|---|\n| eu | 4 |', '- [ ] Ship it', '```\ncode\n```', '[@x](iluisa:person/abc)'].join('\n\n')}
        </Markdown>
      </main>,
    );
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('planted regressions', () => {
  it('a script that gets through is caught', () => {
    const { container } = render(<Markdown>plain</Markdown>);
    container.firstElementChild!.appendChild(document.createElement('script'));
    expect(violations(container)).toContain('<script>');
  });
  it('a javascript: link that gets through is caught', () => {
    const { container } = render(<Markdown>{'[x](/ok)'}</Markdown>);
    container.querySelector('a')!.setAttribute('href', 'JaVaScRiPt:alert(1)');
    expect(violations(container)).toEqual(['href=JaVaScRiPt:alert(1)']);
  });
  it('a third-party picture that gets through is caught', () => {
    const { container } = render(<Markdown>plain</Markdown>);
    const img = document.createElement('img');
    img.setAttribute('src', 'https://third-party.example/pixel.png');
    container.firstElementChild!.appendChild(img);
    expect(violations(container)).toEqual(['src=https://third-party.example/pixel.png']);
  });
  it('an event handler or a new tab without noopener is caught', () => {
    const { container } = render(<Markdown>{'[Guide](https://docs.example.org/)'}</Markdown>);
    const a = container.querySelector('a')!;
    a.setAttribute('onclick', 'x');
    a.setAttribute('rel', 'noreferrer');
    expect(violations(container)).toEqual(['a[onclick]', 'target=_blank without noopener noreferrer']);
  });
});
