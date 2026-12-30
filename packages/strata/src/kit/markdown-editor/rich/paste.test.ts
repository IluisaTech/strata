// @vitest-environment jsdom
/**
 * Pastes, as a Word or Quip user makes them: structure kept (headings, bold,
 * italic, strikethrough, links, nested and numbered lists, checklists,
 * tables), fonts / colours / sizes / classes / styles dropped. Markdown-looking
 * text reads as Markdown; Mod+Shift+V pastes plain text.
 *
 * The planted checks prove the two detectors used here catch what they
 * claim: raw Word HTML fails `styleViolations`, and Markdown syntax shown as
 * text fails `syntaxViolations`.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { mk, clip, destroyAll } from '../../testutil/richEngine';
import * as F from '../../testutil/richMarkdown';
import { imageSourceAllowed } from '../../Image';
import { cleanPastedHtml as clean, pastedUrl } from './paste';
import { eqIgnoringIds } from '../../markdown-core/blockIds';

const cleanPastedHtml = (html: string) => clean(html, imageSourceAllowed);

afterEach(destroyAll);

/** Attributes and elements that carry a source's look rather than its structure. */
function styleViolations(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: string[] = [];
  for (const el of Array.from(doc.body.querySelectorAll('*'))) {
    for (const a of ['style', 'class', 'id', 'color', 'face', 'size', 'lang', 'width', 'height', 'dir', 'role']) if (el.hasAttribute(a)) out.push(`${el.tagName.toLowerCase()}[${a}]`);
    if (/^(FONT|SPAN|U|INS)$/.test(el.tagName) || el.tagName.includes(':')) out.push(el.tagName.toLowerCase());
  }
  if (/mso-|docs-internal-guid|<!--/.test(html)) out.push('office or docs markup');
  return out;
}
/** Markdown syntax a non-developer would see in the editing surface. */
function syntaxViolations(dom: HTMLElement): string[] {
  const text = Array.from(dom.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th')).map((e) => e.textContent ?? '').join('\n');
  const out: string[] = [];
  for (const [name, re] of [
    ['heading #', /^#{1,6}\s/m], ['bold **', /\*\*[^*]+\*\*/], ['strike ~~', /~~[^~]+~~/], ['code `', /`[^`]+`/],
    ['link [](', /\[[^\]]*\]\([^)]*\)/], ['bullet -', /^[-*+]\s/m], ['task [ ]', /^\[[ xX]\]\s/m], ['table |', /^\|.*\|$/m],
  ] as const) if (re.test(text)) out.push(name);
  return out;
}

const pasteHtml = (m: ReturnType<typeof mk>, html: string, plain = 'plain') => m.view.pasteHTML(html, clip({ 'text/html': html, 'text/plain': plain }));

describe('paste from Office, Google Docs, Quip and the web', () => {
  const cases: [string, string, string][] = [
    ['Word', F.WORD_HTML, F.WORD_MD],
    ['Outlook', F.OUTLOOK_HTML, F.OUTLOOK_MD],
    ['Google Docs', F.GDOCS_HTML, F.GDOCS_MD],
    ['Quip', F.QUIP_HTML, F.QUIP_MD],
    ['a web page', F.WEB_HTML, F.WEB_MD],
  ];
  for (const [name, html, md] of cases) {
    it(`${name}: structure kept, look dropped`, () => {
      const cleaned = cleanPastedHtml(html);
      expect(styleViolations(cleaned)).toEqual([]);
      const m = mk('');
      pasteHtml(m, html);
      expect(m.md()).toBe(md);
      expect(syntaxViolations(m.view.dom)).toEqual([]);
      // What was pasted reads back as the same document (block ids are each editor's own).
      const again = mk(m.md());
      expect(eqIgnoringIds(again.view.state.doc, m.view.state.doc)).toBe(true);
    });
  }
  it('Word and Outlook spacer paragraphs (`<o:p>&nbsp;</o:p>`) go', () => {
    expect(cleanPastedHtml('<p class=MsoNormal>a</p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p>b</p>')).toBe('<p>a</p><p>b</p>');
  });
  it('a numbered Word list starting at 3 keeps its start; a letter marker is numbered', () => {
    const m = mk('');
    pasteHtml(m, '<ol start="3"><li>c</li></ol>');
    expect(m.md()).toBe('3. c');
    const w = mk('');
    pasteHtml(w, `<p class=MsoListParagraph style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>a.<span>&nbsp; </span></span>Alpha</p>`);
    expect(w.md()).toBe('1. Alpha');
  });
  it('underline keeps its words; pictures from elsewhere become their description', () => {
    const m = mk('');
    pasteHtml(m, '<p><u>under</u> <img src="https://other.example/a.png" alt="A cat"> <img src="data:image/png;base64,AAAA" alt=""></p>');
    expect(m.md()).toBe('under A cat');
  });
  it('a merged table cell keeps its place, the merge goes', () => {
    const m = mk('');
    pasteHtml(m, '<table><tr><td colspan="2">wide</td></tr><tr><td>a</td><td>b</td></tr></table>');
    expect(m.md()).toBe('| wide |   |\n| --- | --- |\n| a | b |');
  });
});

describe('plain text', () => {
  it('Markdown-looking text reads as Markdown', () => {
    const m = mk('');
    m.view.pasteText(F.MARKDOWN_TEXT, clip({ 'text/plain': F.MARKDOWN_TEXT }));
    expect(m.md()).toBe('## Agenda\n\n- **Budget** review\n- [Doc](https://example.com/doc)\n\n1. one\n2. two');
    expect(syntaxViolations(m.view.dom)).toEqual([]);
  });
  it('ordinary text stays text', () => {
    const m = mk('');
    m.view.pasteText('Price: 5 * 3', clip({ 'text/plain': 'Price: 5 * 3' }));
    expect(m.view.state.doc.textContent).toBe('Price: 5 * 3');
  });
  it('Mod+Shift+V pastes plain text, even Markdown and even over HTML', () => {
    const m = mk('');
    m.key('Mod-Shift-v');
    m.view.pasteHTML(F.GDOCS_HTML, clip({ 'text/html': F.GDOCS_HTML, 'text/plain': '# not a heading\n**not bold**' }));
    expect(m.view.state.doc.child(0).type.name).toBe('paragraph');
    expect(m.view.state.doc.textContent).toContain('# not a heading');
    expect(m.md()).toBe('\\# not a heading\n\n\\*\\*not bold\\*\\*');
    // One paste only: the next one is rich again.
    m.view.pasteHTML('<p><strong>b</strong></p>', clip({ 'text/html': '<p><strong>b</strong></p>', 'text/plain': 'b' }));
    expect(m.md()).toMatch(/\*\*b\*\*$/);
    const n = mk('');
    pasteHtml(n, '<h2>Rich</h2>');
    expect(n.md()).toBe('## Rich');
  });
  it('the editor’s own chips paste back as chips, without the drawn "AI (AI agent)" marks; a bad id keeps its words only', () => {
    const src = mk('[@Ada King](iluisa:person/u-1) asked [@Triage bot](iluisa:agent/a-1) by [@d](iluisa:date/2026-11-03).');
    const html = src.view.dom.innerHTML;
    expect(html).toContain('(AI agent)');
    const m = mk('');
    pasteHtml(m, html);
    const chips: string[] = [];
    m.view.state.doc.descendants((n) => { if (n.type.name === 'mention') chips.push(`${n.attrs.kind}/${n.attrs.id}/${n.attrs.label}`); });
    expect(chips).toEqual(['person/u-1/Ada King', 'agent/a-1/Triage bot', expect.stringMatching(/^date\/2026-11-03\//)]);
    expect(m.view.state.doc.textContent).not.toContain('AI agent');
    const bad = mk('');
    pasteHtml(bad, '<p><span data-mention="admin/../x" data-label="Root">Root</span> here</p>');
    expect(bad.md()).toBe('Root here');
  });
  it('an address on its own is recognised', () => {
    expect(pastedUrl('https://example.com/a')).toBe('https://example.com/a');
    expect(pastedUrl('www.example.com')).toBe('https://www.example.com');
    expect(pastedUrl('two words')).toBeNull();
  });
});

describe('planted regressions (the detectors catch what they claim)', () => {
  it('raw Word HTML, not cleaned, is caught by styleViolations', () => {
    expect(styleViolations(F.WORD_HTML).length).toBeGreaterThan(0);
    expect(styleViolations(F.GDOCS_HTML)).toContain('office or docs markup');
  });
  it('Markdown shown as text is caught by syntaxViolations', () => {
    const m = mk('');
    m.key('Mod-Shift-v');
    m.view.pasteText(F.MARKDOWN_TEXT, clip({ 'text/plain': F.MARKDOWN_TEXT }));
    expect(syntaxViolations(m.view.dom)).toEqual(expect.arrayContaining(['heading #', 'bold **', 'link [](', 'bullet -']));
  });
});
