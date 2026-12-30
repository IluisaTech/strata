// @vitest-environment jsdom
/**
 * The Docs follow-up: Enter that sends (`submitOnEnter`, for a chat box), a
 * document's word count without its title, the text-style label before the first
 * caret, and a viewer without Resolve.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mountRich, press } from '../testutil/richShell';
import { recognizers } from './recognizers';
import { mentionDateLabel } from '../markdownSafe';
import { formatDate } from '../dates';
import { makeAnchor } from './rich/anchor';
import { readFileSync } from 'node:fs';
import { EditorState } from '@codemirror/state';
import { inFence } from './engine';
import { join } from 'node:path';

describe('submitOnEnter (a chat box)', () => {
  it('Enter sends; Shift+Enter starts a new line and does not send', async () => {
    const sent = vi.fn();
    const m = await mountRich({ initial: 'hello', onSubmit: sent, submitOnEnter: true, toolbar: false });
    m.select(6);
    press(m.content, 'Enter');
    expect(sent).toHaveBeenCalledTimes(1);
    press(m.content, 'Shift-Enter');
    expect(sent).toHaveBeenCalledTimes(1);
    expect(m.view.state.doc.childCount).toBe(2);
  });

  it('an input method composing keeps its Enter', async () => {
    const sent = vi.fn();
    const m = await mountRich({ initial: 'nihao', onSubmit: sent, submitOnEnter: true, toolbar: false });
    m.select(6);
    Object.defineProperty(m.view, 'composing', { configurable: true, get: () => true });
    press(m.content, 'Enter');
    expect(sent).not.toHaveBeenCalled();
  });

  it('in a code block Enter is a new line, also the Enter right after typing ``` (no send)', async () => {
    const sent = vi.fn();
    const m = await mountRich({ initial: '', onSubmit: sent, submitOnEnter: true, toolbar: false });
    m.select(1);
    m.type('```');
    press(m.content, 'Enter');
    m.type('npm run build');
    press(m.content, 'Enter');
    m.type('npm test');
    expect(sent).not.toHaveBeenCalled();
    expect(m.view.state.doc.firstChild!.type.name).toBe('code_block');
    // ``` made the block with the caret on its first line: that Enter adds no blank line above the code.
    expect(m.view.state.doc.firstChild!.textContent).toBe('npm run build\nnpm test');
  });

  it('Shift+Enter is always a new line: in a code block too (never a send, never out of the block)', async () => {
    const sent = vi.fn();
    const m = await mountRich({ initial: '', onSubmit: sent, submitOnEnter: true, toolbar: false });
    m.select(1);
    m.type('```');
    m.type('npm ci');
    press(m.content, 'Shift-Enter');
    m.type('npm run build');
    expect(sent).not.toHaveBeenCalled();
    expect(m.view.state.doc.childCount).toBe(1);
    expect(m.view.state.doc.firstChild!.type.name).toBe('code_block');
    expect(m.view.state.doc.firstChild!.textContent).toBe('npm ci\nnpm run build');
    // Mod+Enter sends from inside the block.
    press(m.content, 'Mod-Enter');
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('a burst "```npm ci⏎npm run build" keeps its line break (read from the state, not a late selection event)', async () => {
    const sent = vi.fn();
    const m = await mountRich({ initial: '', onSubmit: sent, submitOnEnter: true, toolbar: false });
    m.select(1);
    m.type('```npm ci');
    press(m.content, 'Enter');
    m.type('npm run build');
    expect(sent).not.toHaveBeenCalled();
    expect(m.view.state.doc.firstChild!.textContent).toBe('npm ci\nnpm run build');
  });

  it('a closing ``` line then Enter: the fence goes, the block ends and the message is sent', async () => {
    const sent = vi.fn();
    const seen: string[] = [];
    const m = await mountRich({ initial: '```\nnpm test\n```', onSubmit: () => sent(seen.at(-1)), spy: (v) => seen.push(v), submitOnEnter: true, toolbar: false });
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'Enter');
    m.type('```');
    press(m.content, 'Enter');
    expect(sent).toHaveBeenCalledTimes(1);
    expect(m.view.state.doc.firstChild!.textContent).toBe('npm test');
    expect(sent.mock.calls[0][0]).toMatch(/^```\nnpm test\n```\s*$/);
  });

  it('in a document, a closing ``` line then Enter leaves the block for a new paragraph', async () => {
    const m = await mountRich({ initial: '```\nnpm test\n```', variant: 'document', toolbar: false });
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'Enter');
    m.type('```');
    press(m.content, 'Enter');
    const doc = m.view.state.doc;
    expect(doc.firstChild!.textContent).toBe('npm test');
    expect(doc.childCount).toBe(2);
    expect(doc.lastChild!.type.name).toBe('paragraph');
    expect(m.view.state.selection.$from.parent).toBe(doc.lastChild);
  });

  it('off (the default): Enter is a new paragraph, Mod+Enter submits', async () => {
    const sent = vi.fn();
    const m = await mountRich({ initial: 'hello', onSubmit: sent, toolbar: false });
    m.select(6);
    press(m.content, 'Enter');
    expect(sent).not.toHaveBeenCalled();
    press(m.content, 'Mod-Enter');
    expect(sent).toHaveBeenCalledTimes(1);
  });
});

describe('inFence (the Markdown source view)', () => {
  const at = (doc: string, line: number) => {
    const s = EditorState.create({ doc });
    return inFence(EditorState.create({ doc, selection: { anchor: s.doc.line(line).to } }));
  };
  it('the opening fence and the lines inside are in it; the closing fence and after are not', () => {
    const doc = 'Text\n```ts\nconst a = 1;\n```\nAfter\n~~~\nopen';
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => at(doc, n))).toEqual([false, true, true, false, false, true, true]);
  });
});

describe('a document', () => {
  it('counts its words without the "# Title" line', async () => {
    await mountRich({ initial: '# Beta launch plan\n\nWe open the beta.', variant: 'document', showCount: true });
    expect(await screen.findByText(/4 words/)).toBeTruthy();
  });

  it('a field counts every line', async () => {
    await mountRich({ initial: '# Beta launch plan\n\nWe open the beta.', showCount: true });
    expect(await screen.findByText(/7 words/)).toBeTruthy();
  });

  it('the text-style label rests on "Normal text" until there is a caret, then names its block', async () => {
    const m = await mountRich({ initial: '# Beta launch plan\n\nWe open the beta.', variant: 'document' });
    expect(screen.getByRole('button', { name: 'Text style: Normal text' })).toBeTruthy();
    act(() => { m.content.focus(); });
    m.select(2);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Text style: Heading 1' })).toBeTruthy());
  });
});

/** The rail once its chunk is in. */
const loaded = () => waitFor(() => {
  const el = screen.getByRole('complementary', { name: 'Comments' });
  if (!el.querySelector('[data-rail-card]')) throw new Error('rail not loaded');
  return el;
}, { timeout: 15000 });

describe('comments', () => {
  const ME = { id: 'u1', name: 'Ana Ruiz' };
  const TEXT = 'We open the beta.';
  const thread = { id: 't1', anchor: makeAnchor(TEXT, 12, 16), resolved: false, comments: [{ id: 'c1', author: ME, createdAt: 0, body: 'Which week?' }] };
  const comments = (canResolve?: boolean) => ({
    threads: [thread], currentUser: ME, onCreate: () => {}, onReply: () => {}, onResolve: () => {}, onReopen: () => {}, ...(canResolve === undefined ? {} : { canResolve }),
  });

  it('a viewer (canResolve: false) is not offered Resolve', async () => {
    await mountRich({ initial: 'We open the beta.', comments: comments(false) });
    const rail = await loaded();
    expect(within(rail).queryByRole('button', { name: 'Resolve' })).not.toBeTruthy();
  });

  it('by default Resolve is there', async () => {
    await mountRich({ initial: 'We open the beta.', comments: comments() });
    const rail = await loaded();
    expect(within(rail).getByRole('button', { name: 'Resolve' })).toBeTruthy();
  });
});

describe('one date format', () => {
  it('a date chip, inserted or turned from words, reads as the kit’s formatDate', () => {
    const now = new Date();
    const iso = `${now.getFullYear()}-11-16`;
    expect(mentionDateLabel(iso, now)).toBe(formatDate(iso, { noYear: true }));
    const chip = recognizers.date.chip!({ from: 0, to: 6, value: iso, text: '16 Nov' } as never, { now, timeZone: 'UTC' });
    expect(chip?.label).toBe(formatDate(iso, { noYear: true }));
    expect(mentionDateLabel('2024-03-05', now)).toBe(formatDate('2024-03-05'));
  });
});

describe('a person reads "@Name"', () => {
  it('in the editor and in a posted message, a person or an agent is "@" + name without the chip; a doc keeps its chip', () => {
    const editor = readFileSync(join(__dirname, 'MarkdownEditor.css'), 'utf8');
    const posted = readFileSync(join(__dirname, '..', 'markdown.css'), 'utf8');
    expect(editor).toMatch(/\.strata-md-rich-mention:is\(\[data-kind="person"\], \[data-kind="agent"\]\)::before \{ content: "@"/);
    expect(posted).toMatch(/\.strata-markdown__mention:is\(\[data-kind="person"\], \[data-kind="agent"\]\):not\(\[data-unknown\]\)::before \{ content: "@"/);
  });

  it('the "@" is drawn, not stored: the chip\'s text is the name alone', async () => {
    const m = await mountRich({ initial: 'Ask [Ana Ruiz](iluisa:person/u1) about it.', toolbar: false });
    const chip = m.content.querySelector('[data-kind="person"]')!;
    expect(chip.textContent).toBe('Ana Ruiz');
    expect(m.value()).toContain('(iluisa:person/u1)');
  });
});

describe('a view-only document', () => {
  it('its toolbar draws no "View only" beside each glyph (the reason is each tooltip\'s)', async () => {
    const m = await mountRich({ initial: '# Plan\n\nWords.', variant: 'document', readOnly: true });
    const bar = m.content.closest('.strata-md-editor')!.querySelector('[role="toolbar"]')!;
    expect(bar).toBeTruthy();
    expect(bar.querySelectorAll('[data-button-reason]').length).toBe(0);
    expect(bar.querySelector('button[aria-label="Bold"]')!.getAttribute('aria-disabled')).toBe('true');
  });
});
