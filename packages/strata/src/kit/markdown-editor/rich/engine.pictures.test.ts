// @vitest-environment jsdom
/**
 * Pictures in the rich engine: added by address (insert, paste, drop) only from where pictures may come from,
 * sized in the address's fragment, uploads with progress, and nothing from elsewhere going out on a copy.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageVerdict, pictureSizeOf } from '../../markdownSafe';
import { clip, destroyAll, mk } from '../../testutil/richEngine';
import { looksLikePicture } from './engine';

afterEach(destroyAll);
// jsdom has no hit testing; a drop lands at the caret.
if (!document.elementFromPoint) document.elementFromPoint = () => null;

const here = window.location.origin;
const allowed = (s: string) => imageVerdict(pictureSizeOf(s.trim()).src, ['https://cdn.example.com']).ok;
const imageAttrs = (m: ReturnType<typeof mk>) => {
  const out: Record<string, unknown>[] = [];
  m.view.state.doc.descendants((n) => { if (n.type.name === 'image') out.push({ ...n.attrs }); });
  return out;
};
const paste = (m: ReturnType<typeof mk>, data: Record<string, string>) =>
  !!m.view.someProp('handlePaste', (f) => f(m.view, clip(data), m.view.state.selection.content()));
const drop = (m: ReturnType<typeof mk>, uri: string) => {
  const ev = new Event('drop', { cancelable: true }) as DragEvent;
  Object.assign(ev, { clientX: 0, clientY: 0 });
  Object.defineProperty(ev, 'dataTransfer', { value: { files: [], getData: (t: string) => (t === 'text/uri-list' ? uri : '') } });
  const took = !!m.view.someProp('handleDrop', (f) => f(m.view, ev, m.view.state.selection.content(), false));
  return { took, prevented: ev.defaultPrevented };
};

describe('looksLikePicture', () => {
  it('is a picture file address, with or without a query or fragment', () => {
    for (const u of ['/a.png', 'https://cdn.example.com/x/y.JPG', '/b.webp?w=2', '/c.avif#size=small', '/d.gif']) expect(looksLikePicture(u)).toBe(true);
    for (const u of ['/a.svg', '/page', 'https://x.example/a.png.html', '']) expect(looksLikePicture(u)).toBe(false);
  });
});

describe('insertPicture / updatePicture', () => {
  it('inserts an allowed picture, selected, and writes it with its size', () => {
    const m = mk('a', { pictureAllowed: allowed });
    m.caretAtEnd();
    m.e.insertPicture({ src: '/media/a.png#size=small', alt: 'Chart', title: 'Q3' });
    expect(m.md()).toBe('a![Chart](/media/a.png#size=small "Q3")');
    expect(m.view.state.selection.constructor.name).toBe('NodeSelection');
    const pos = m.view.state.selection.from;
    m.e.updatePicture(pos, { src: '/media/a.png#size=medium' });
    expect(m.md()).toBe('a![Chart](/media/a.png#size=medium "Q3")');
  });
  it('refuses a picture from a place not allowed (nothing changes, no onChange)', () => {
    const m = mk('a', { pictureAllowed: allowed });
    for (const src of ['https://evil.example/x.png', 'javascript:alert(1)', '//evil.example/x.png', 'https://u:p@cdn.example.com/x.png', 'data:image/png;base64,AAAA']) {
      m.e.insertPicture({ src, alt: 'x', title: null });
    }
    expect(m.md()).toBe('a');
    expect(m.onChange).not.toHaveBeenCalled();
    m.caretAtEnd();
    m.e.insertPicture({ src: '/ok.png', alt: 'ok', title: null });
    m.e.updatePicture(m.view.state.selection.from, { src: 'https://evil.example/x.png' });
    expect(m.md()).toBe('a![ok](/ok.png)');
  });
});

describe('paste and drop of an address', () => {
  it('a lone allowed picture address pastes as a picture waiting for its words', () => {
    const onPictureAdded = vi.fn();
    const m = mk('', { pictureAllowed: allowed, onPictureAdded });
    expect(paste(m, { 'text/plain': 'https://cdn.example.com/p.png' })).toBe(true);
    expect(imageAttrs(m)).toMatchObject([{ src: 'https://cdn.example.com/p.png', status: 'describe' }]);
    expect(onPictureAdded).toHaveBeenCalledTimes(1);
    // Not written until it is described.
    expect(m.md()).toBe('');
  });
  it('a picture address from elsewhere pastes as a link, never a picture', () => {
    const m = mk('', { pictureAllowed: allowed });
    expect(paste(m, { 'text/plain': 'https://evil.example/p.png' })).toBe(true);
    expect(imageAttrs(m)).toEqual([]);
    expect(m.md()).toBe('<https://evil.example/p.png>');
  });
  it('a dropped allowed address is a picture; one from elsewhere is swallowed', () => {
    const m = mk('x', { pictureAllowed: allowed });
    expect(drop(m, '# from a page\nhttps://evil.example/p.png')).toEqual({ took: true, prevented: true });
    expect(imageAttrs(m)).toEqual([]);
    expect(drop(m, `${here}/media/p.png`)).toEqual({ took: true, prevented: true });
    expect(imageAttrs(m)).toMatchObject([{ src: `${here}/media/p.png`, status: 'describe' }]);
    // Not a picture address: left to the browser and ProseMirror.
    expect(drop(m, 'https://example.com/page').took).toBe(false);
  });
});

describe('typed Markdown with a picture from elsewhere', () => {
  it('is kept as written (the stored value is not rewritten) and copies out as its words', () => {
    const src = '![Logo](https://evil.example/l.png) and ![Ok](/ok.png)';
    const m = mk(src, { pictureAllowed: allowed });
    expect(m.md()).toBe(src);
    const ser = m.view.someProp('clipboardSerializer');
    expect(ser).toBeTruthy();
    const out = ser!.serializeFragment(m.view.state.doc.content, { document });
    const box = document.createElement('div');
    box.append(out);
    const imgs = Array.from(box.querySelectorAll('img')).map((i) => i.getAttribute('src'));
    expect(imgs).toEqual(['/ok.png']);
    expect(box.textContent).toContain('Logo');
  });
});

describe('upload progress', () => {
  it('reports progress on the picture without touching the value or the undo history', async () => {
    let tick!: (f: number) => void;
    let finish!: (v: { url: string; alt?: string }) => void;
    const refs: { progress?: unknown; status?: unknown; alt?: unknown }[] = [];
    const onPictureUploaded = vi.fn();
    const m = mk('', {
      pictureAllowed: allowed,
      onPictureUploaded,
      onUploadImage: (_f, ctx) => new Promise((r) => { tick = ctx.onProgress; finish = r; }),
      mountImage: (_h, r) => { refs.push(r); return { update: (n) => refs.push(n), destroy() {} }; },
    });
    m.e.insertPictures([new File(['x'], 'p.png', { type: 'image/png' })]);
    tick(0.4);
    expect(refs.at(-1)).toMatchObject({ status: 'uploading', progress: 0.4 });
    expect(m.onChange).not.toHaveBeenCalled();
    finish({ url: '/media/p.png', alt: 'Suggested words' });
    await vi.waitFor(() => expect(onPictureUploaded).toHaveBeenCalled());
    expect(imageAttrs(m)).toMatchObject([{ src: '/media/p.png', alt: 'Suggested words', status: 'describe' }]);
    expect(m.md()).toBe('');
  });
});

describe('a comment on a picture', () => {
  it('anchors to the picture alone and stays on it through an edit before it', () => {
    const m = mk('Before ![Chart](/c.png) after', { pictureAllowed: allowed });
    let at = -1;
    m.view.state.doc.descendants((n, p) => { if (n.type.name === 'image') at = p; });
    // Select the picture node (as a click or the arrow keys do).
    m.e.updatePicture(at, {});
    const sel = m.e.selectionAnchor()!;
    expect(sel.anchor.exact).toBe('￼');
    m.e.setComments([{ id: 't1', anchor: sel.anchor }]);
    m.view.dispatch(m.view.state.tr.insertText('Much more text. ', 1));
    const span = m.e.commentSpans()[0];
    expect(m.view.state.doc.nodeAt(span.from)?.type.name).toBe('image');
    expect(span.to - span.from).toBe(1);
  });
  it('pictures are neither words nor characters in the count', () => {
    const m = mk('One ![Chart](/c.png) two', { pictureAllowed: allowed, count: true });
    expect(m.e.state().count).toEqual({ words: 2, characters: 8 }); // 'One ' + ' two'
  });
});
