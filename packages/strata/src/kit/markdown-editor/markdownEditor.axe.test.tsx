// @vitest-environment jsdom
/**
 * The rich editor: names, and axe (WCAG 2.2 AA tags; serious and critical
 * fail) over every state `richDoc.states` lists that jsdom can draw, in light
 * and in `.dark`. Layout halves (contrast of the drawn page, focus rings) are
 * in the 1280 shots.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axeCheck } from '../testing';
import { doc as richDoc } from './MarkdownEditor.docs';
import { mountRich, press } from '../testutil/richShell';
import { recognizers } from './recognizers';
import * as Y from 'yjs';
import { createLocalCollab } from './collab';

const describedText = (el: Element) => (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? `#${id}?`).join(' | ');
const RICH = '# Title\n\n**b** _i_ ~~s~~ `c` [link](https://example.com)\n\n> quote\n\n- one\n  - nested\n1. first\n\n- [ ] task\n- [x] done\n\n---\n\n```sh\nls\n```\n\n| a | b |\n| --- | --- |\n| 1 | 2 |';
const never = () => new Promise<{ src: string }>(() => {});
const DIRECTORY = { search: async () => [{ kind: 'person' as const, id: 'u1', label: 'Ana Ruiz', detail: 'ana@example.com' }, { kind: 'agent' as const, id: 'a1', label: 'Triage bot' }] };
const COMMENTED = 'The quick brown fox';
const ME = { id: 'u1', name: 'Ana Ruiz' };
const OUTLINED = '# Launch\n\nWhy.\n\n## Plan\n\nFriday.\n\n## Rollback\n\nThe batch job.';
/** Gives the editor a narrow container (jsdom has no layout), then lets the collapse rule see it. */
function narrow(root: HTMLElement, width = 600) {
  root.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 400, right: width, width, height: 400, toJSON: () => ({}) }) as DOMRect;
  act(() => { window.dispatchEvent(new Event('resize')); });
}
const THREADS = {
  threads: [{ id: 't1', anchor: { exact: 'quick', prefix: 'The ', suffix: ' brown fox', start: 4, end: 9 }, resolved: false, comments: [
    { id: 'c1', author: { id: 'a1', name: 'Triage bot', kind: 'agent' as const }, createdAt: 0, body: 'Is **quick** right?' },
    { id: 'c2', author: ME, createdAt: 0, body: 'Yes.' },
  ] }],
  currentUser: ME, onCreate: () => {}, onReply: () => {}, onResolve: () => {}, onReopen: () => {}, onEdit: () => {}, onDelete: () => {},
};

describe('names', () => {
  it('the writing area is a named, multi-line textbox described by its help', async () => {
    const m = await mountRich({ description: 'What changed and why.' });
    const box = screen.getByRole('textbox', { name: 'Notes' });
    expect(box).toBe(m.content);
    expect(box.getAttribute('aria-multiline')).toBe('true');
    expect(describedText(box)).toBe('What changed and why.');
  });
  it('the placeholder is a hint, never the name', async () => {
    await mountRich({ placeholder: 'Start writing' });
    expect(screen.getByRole('textbox', { name: 'Notes' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Start writing' })).toBeNull();
  });
  it('the toolbar is named and controls the text; buttons say their shortcut and pressed state', async () => {
    const m = await mountRich({ initial: '**bold**' });
    const bar = screen.getByRole('toolbar', { name: 'Notes formatting' });
    expect(bar.getAttribute('aria-controls')).toBe(m.content.id);
    const bold = screen.getByRole('button', { name: 'Bold' });
    expect(bold.getAttribute('aria-keyshortcuts')).toBe('Control+B');
    m.select(2);
    await waitFor(() => expect(bold.getAttribute('aria-pressed')).toBe('true'));
  });
  it('a checklist box is named by its item', async () => {
    await mountRich({ initial: '- [ ] Book the room' });
    expect(screen.getByRole('checkbox', { name: 'Book the room' })).toBeTruthy();
  });
  it('a planted unnamed editor is caught', async () => {
    const m = await mountRich();
    m.content.removeAttribute('aria-labelledby');
    expect(screen.queryByRole('textbox', { name: 'Notes' })).toBeNull();
  });
  it('no live-region chatter while writing: the status stays empty', async () => {
    const m = await mountRich({ initial: 'x' });
    const status = m.container.querySelector('[role="status"]')!;
    m.select(2); m.type(' more'); press(m.content, 'Mod-b'); press(m.content, 'Mod-Shift-8');
    expect(status.textContent).toBe('');
  });
});

type Step = (m: Awaited<ReturnType<typeof mountRich>>) => Promise<void> | void;
const STATES: Array<[string, Parameters<typeof mountRich>[0], Step?]> = [
  ['empty, with a placeholder', { placeholder: 'Start writing', description: 'Notes for the team.' }],
  ['formatted text', { initial: RICH }],
  ['caret in a link (the card)', { initial: 'see [docs](https://example.com/d)' }, async (m) => {
    m.content.focus(); m.selectText('doc'); act(() => { m.content.dispatchEvent(new FocusEvent('focus')); });
    await screen.findByRole('group', { name: 'Link' });
  }],
  ['link popover', { initial: 'make this' }, async (m) => { m.selectText('this'); m.content.focus(); press(m.content, 'Mod-k'); await screen.findByRole('dialog', { name: 'Add link' }); }],
  ['text style menu open', { initial: 'x' }, async () => { fireEvent.click(screen.getByRole('button', { name: /^Text style/ })); await screen.findByRole('menu'); }],
  ['in a table', { initial: '| a | b |\n| --- | --- |\n| 1 | 2 |' }, async (m) => { m.selectText('1'); await screen.findByRole('button', { name: 'Table options' }); }],
  ['picture uploading', { initial: 'x', onUploadImage: never }, (m) => {
    const input = m.container.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
  }],
  ['picture failed', { initial: 'x', onUploadImage: () => Promise.reject(new Error('no')) }, async (m) => {
    fireEvent.change(m.container.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    await screen.findByText(/Couldn’t upload/);
  }],
  ['picture waiting for its description', { initial: 'x', onUploadImage: async () => ({ src: '/media/a.png' }) }, async (m) => {
    fireEvent.change(m.container.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    await screen.findByRole('button', { name: 'Describe this picture' });
  }],
  ['"Describe this picture"', { initial: 'x', onUploadImage: async () => ({ src: '/media/a.png' }) }, async (m) => {
    fireEvent.change(m.container.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Describe this picture' }));
    await screen.findByRole('dialog', { name: 'Describe this picture' });
  }],
  ['"Insert a picture" (by address)', { initial: 'x' }, async () => {
    fireEvent.click(screen.getByRole('button', { name: /^Picture/ }));
    await screen.findByRole('dialog', { name: 'Insert a picture' });
  }],
  ['a blocked picture', { initial: '![Status board](https://status.vendor.example/board.png)', resolveImage: ({ src }) => ({ src }) }, async (m) => {
    await waitFor(() => expect(m.content.textContent).toContain('status.vendor.example'));
  }],
  ['a picture with no description', { initial: '![](/media/a.png)', resolveImage: ({ src }) => ({ src }) }, async () => {
    await screen.findByText('No description');
  }],
  ['pictures small, medium and full width, captioned', { initial: '![A](/media/a.png#size=small "One")\n\n![B](/media/b.png#size=medium)\n\n![C](/media/c.png "Three")', resolveImage: ({ src }) => ({ src }) }],
  ['document view', { initial: OUTLINED, variant: 'document', comments: THREADS }],
  ['recognised words and their menu', { initial: 'Ship Friday', recognizers: [recognizers.date] }, async (m) => {
    await waitFor(() => expect(m.content.querySelector('.strata-md-entity')).not.toBeNull());
    act(() => { m.content.focus(); });
    m.select(8);
    press(m.content, 'Alt-Enter');
    await screen.findByRole('menu', { name: 'date' });
  }],
  ['a source chip', { initial: 'Text[^1]\n\n[^1]: A note.\n\n<div>raw</div>' }],
  ['edit as Markdown (source view)', { initial: '# Title', sourceView: true }, async (m) => {
    fireEvent.click(screen.getByRole('button', { name: 'Edit as Markdown' }));
    await waitFor(() => expect(m.container.querySelector('.cm-content')).not.toBeNull());
  }],
  ['read-only', { initial: RICH, readOnly: true }],
  ['disabled with its reason', { initial: 'x', disabled: true, disabledReason: 'Locked by Sam.' }],
  ['loading', { initial: 'x', state: 'loading' }],
  ['error', { error: 'Write the notes first.' }],
  ['over the limit', { initial: 'abcdef', maxLength: 3 }],
  ['with a footer and submit', { initial: 'x', onSubmit: () => {}, footer: <button type="button">Post</button> }],
  ['"@" list open', { initial: '', mentions: DIRECTORY }, async (m) => { m.type('@'); await screen.findByRole('listbox', { name: 'Mention' }); await screen.findByText('Triage bot', undefined, { timeout: 3000 }); }],
  ['"/" list open', { initial: '' }, async (m) => { m.type('/'); await screen.findByRole('listbox', { name: 'Insert' }); }],
  ['right-click menu open', { initial: 'make this' }, async (m) => { m.selectText('this'); press(m.content, 'Shift-F10'); await screen.findByRole('menu', { name: 'Text' }); }],
  ['comments panel, a draft open', { initial: COMMENTED, comments: THREADS, commentsView: 'panel' }, async (m) => {
    m.selectText('fox'); press(m.content, 'Mod-Alt-m');
    await screen.findByRole('group', { name: 'New comment' });
    await waitFor(() => expect(document.querySelector('.strata-md-comments .ProseMirror')).not.toBeNull());
  }],
  ['comments in the rail, a card active', { initial: COMMENTED, comments: THREADS }, async () => {
    // The rail's chunk replaces its placeholder: read the card once it is in.
    const card = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.strata-md-rail [data-thread-card="t1"]');
      if (!el) throw new Error('rail not loaded');
      return el;
    }, { timeout: 6000 });
    fireEvent.click(card);
  }],
  ['comments in the rail, the composer open', { initial: COMMENTED, comments: THREADS }, async (m) => {
    act(() => { m.content.focus(); });
    m.selectText('fox'); press(m.content, 'Mod-Alt-m');
    await screen.findByRole('group', { name: 'New comment' });
    await waitFor(() => expect(document.querySelector('.strata-md-rail .ProseMirror')).not.toBeNull());
  }],
  ['comments in the rail, resolved shown', { initial: COMMENTED, comments: { ...THREADS, threads: [...THREADS.threads, { ...THREADS.threads[0], id: 't2', resolved: true }] } }, async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Show resolved/ }));
    await waitFor(() => expect(document.querySelector('[data-rail-card="t2"]')).not.toBeNull());
  }],
  ['outline docked', { initial: OUTLINED }, async () => { await screen.findByRole('navigation', { name: 'Outline' }); }],
  ['outline in a drawer', { initial: OUTLINED }, async (m) => {
    narrow(m.container.querySelector<HTMLElement>('.strata-md-editor')!);
    fireEvent.click(await screen.findByRole('button', { name: 'Outline' }));
    await screen.findByRole('dialog', { name: 'Outline' });
  }],
  ['comments in the margin, a selection offering Comment', { initial: COMMENTED, comments: THREADS, commentsView: 'markers' }, async (m) => {
    act(() => { m.content.focus(); });
    m.selectText('fox');
    await screen.findByRole('button', { name: 'Comment' });
    await screen.findByRole('button', { name: '2 comments on “quick”' });
  }],
  ['comments in the margin, the composer open', { initial: COMMENTED, comments: THREADS, commentsView: 'markers' }, async (m) => {
    act(() => { m.content.focus(); });
    m.selectText('fox'); press(m.content, 'Mod-Alt-m');
    await screen.findByRole('group', { name: 'New comment' });
    await waitFor(() => expect(document.querySelector('.strata-md-pop .ProseMirror')).not.toBeNull());
  }],
  ['comments in the margin, a thread open', { initial: COMMENTED, comments: THREADS, commentsView: 'markers' }, async () => {
    fireEvent.click(await screen.findByRole('button', { name: '2 comments on “quick”' }));
    await screen.findByRole('dialog', { name: 'Comments on “quick”' });
  }],
  ['an unanchored comment', { initial: 'Nothing left.', comments: THREADS, commentsView: 'panel' }, async () => { await screen.findByRole('region', { name: 'Unanchored' }); }],
  ['find and replace open', { initial: 'cat cat' }, async (m) => { press(m.content, 'Mod-Shift-h'); await screen.findByRole('search'); }],
  ['keyboard shortcuts', { initial: 'x' }, async (m) => { press(m.content, 'Mod-/'); await screen.findByRole('dialog', { name: 'Keyboard shortcuts' }); }],
  ['word count', { initial: 'Two words', showCount: true }],
  ...((): Array<[string, Parameters<typeof mountRich>[0], Step?]> => {
    // Two people on one in-memory relay: Sam's caret is placed through the awareness, as the cursor plugin does.
    const withSam = () => {
      const r = createLocalCollab();
      const ana = r.join({ id: 'ana', name: 'Ana Ruiz' });
      const sam = r.join({ id: 'sam', name: 'Sam Lee' });
      return { ana, sam, collab: { doc: ana.doc, awareness: ana.awareness, user: ana.user, whenSynced: ana.whenSynced } };
    };
    const a = withSam();
    const b = withSam();
    return [
      ['with others: their caret, and who is editing in the outline', { initial: OUTLINED, variant: 'document', collab: a.collab }, async () => {
        await waitFor(() => expect(a.sam.doc.getXmlFragment('markdown').length).toBeGreaterThan(3));
        const para = a.sam.doc.getXmlFragment('markdown').get(3) as Y.XmlElement;
        const at = Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(para.get(0) as Y.XmlText, 3));
        act(() => { a.sam.awareness.setLocalStateField('user', { id: 'sam', name: 'Sam Lee', tint: 2 }); a.sam.awareness.setLocalStateField('cursor', { anchor: at, head: at }); });
        await waitFor(() => expect(document.querySelector('.strata-md-caret')).not.toBeNull());
        await waitFor(() => expect(document.querySelector('.strata-md-outline__who')).not.toBeNull());
      }],
      ['with others, offline (the chip)', { initial: OUTLINED, variant: 'document', collab: { ...b.collab, status: 'offline' } }, async () => {
        await screen.findByText('Offline · edits are kept here');
      }],
    ];
  })(),
];

describe('axe', () => {
  for (const theme of ['light', 'dark'] as const) {
    it.each(STATES)(`${theme}: %s`, async (_, props, step) => {
      if (theme === 'dark') document.documentElement.classList.add('dark');
      const m = await mountRich(props);
      await step?.(m);
      expect(await axeCheck(document.body)).toEqual([]);
    });
  }
  it('covers the documented states jsdom can draw', () => {
    // Engine loading and failing are the plain fallback textarea (markdownEditor.fallback / markdownEditor.shell).
    const skipped = ['Engine loading (nothing for a second, then a plain text box)', 'Engine failed (the plain text box stays)'];
    expect(STATES.length).toBeGreaterThanOrEqual(richDoc.states.length - skipped.length);
  });
});
