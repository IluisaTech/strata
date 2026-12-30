/**
 * Exports that need a browser: an SVG from `diagramToSvg` drawn to PNG (1x/2x/3x, optionally transparent, with
 * the diagram embedded so the file opens again as shapes), a one-page PDF, copy as image, and a download. No new
 * dependencies: the PDF is written by hand around a JPEG, which every reader decodes natively.
 */
import { pngWithDiagram, type DiagramJSON } from '../canvas-core';

/** Browsers refuse canvases past about 16k px a side or ~268M px in all; exports scale down to stay under. */
const MAX_SIDE = 16_384;
const MAX_AREA = 268_000_000;
/** PDF pages may not exceed 200 inches (14,400 pt) a side. */
const MAX_PT = 14_400;

/** The SVG's own size (its width/height attributes, else its viewBox). */
export function svgSize(svg: string): { w: number; h: number } {
  const attr = (n: string) => Number(new RegExp(`<svg[^>]*\\s${n}="([\\d.]+)"`).exec(svg)?.[1]);
  let w = attr('width');
  let h = attr('height');
  if (!(w > 0 && h > 0)) {
    const vb = /viewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/.exec(svg);
    w = Number(vb?.[1]) || 300;
    h = Number(vb?.[2]) || 150;
  }
  return { w, h };
}

/** The largest scale up to `want` whose canvas the browser will still allocate. */
export function safeScale(w: number, h: number, want: number): number {
  return Math.max(0.05, Math.min(want, MAX_SIDE / Math.max(w, 1), MAX_SIDE / Math.max(h, 1), Math.sqrt(MAX_AREA / Math.max(1, w * h))));
}

async function rasterize(svg: string, scale: number, background: string | null): Promise<HTMLCanvasElement> {
  const { w, h } = svgSize(svg);
  const k = safeScale(w, h, scale);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The diagram couldn’t be drawn as an image'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser can’t draw images');
    if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob>((resolve, reject) => {
  c.toBlob((b) => (b ? resolve(b) : reject(new Error('The image couldn’t be made'))), type, quality);
});

const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

/**
 * The SVG as a PNG at `scale` (1, 2 or 3). `background` defaults to white; null keeps it transparent. With
 * `diagram`, the PNG carries it (`pngWithDiagram`), so dropping the file on a board restores editable shapes.
 */
export async function svgToPng(svg: string, o: { scale?: 1 | 2 | 3; background?: string | null; diagram?: DiagramJSON } = {}): Promise<Blob> {
  const canvas = await rasterize(svg, o.scale ?? 2, o.background === undefined ? '#ffffff' : o.background);
  const png = await toBlob(canvas, 'image/png');
  if (!o.diagram) return png;
  return new Blob([pngWithDiagram(await bytesOf(png), o.diagram) as BlobPart], { type: 'image/png' });
}

/**
 * A one-page PDF around a JPEG: the page is `ptW` × `ptH` points and the image fills it. Pure (bytes in, bytes
 * out), so it is tested without a browser.
 */
export function jpegToPdf(jpeg: Uint8Array, px: { w: number; h: number }, pt: { w: number; h: number }): Uint8Array {
  const enc = new TextEncoder();
  const W = Math.round(pt.w * 100) / 100;
  const H = Math.round(pt.h * 100) / 100;
  const content = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q\n`);
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (b: Uint8Array | string) => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); length += u.length; };
  const obj = (n: number, body: string | Uint8Array[]) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    if (typeof body === 'string') push(body); else body.forEach(push);
    push('\nendobj\n');
  };
  push('%PDF-1.4\n%âãÏÓ\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [enc.encode(`<< /Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, enc.encode('\nendstream')]);
  obj(5, [enc.encode(`<< /Length ${content.length} >>\nstream\n`), content, enc.encode('endstream')]);
  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => `${String(offsets[n]).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(length);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** The SVG as a one-page PDF: drawn at 2x on white and embedded as a JPEG, the page the drawing's size in points. */
export async function svgToPdf(svg: string, o: { background?: string } = {}): Promise<Blob> {
  const { w, h } = svgSize(svg);
  const canvas = await rasterize(svg, 2, o.background ?? '#ffffff');
  const jpeg = await bytesOf(await toBlob(canvas, 'image/jpeg', 0.95));
  // CSS px are 0.75 pt; a page past the PDF limit shrinks to fit it, keeping its shape.
  let ptW = w * 0.75;
  let ptH = h * 0.75;
  const k = Math.min(1, MAX_PT / ptW, MAX_PT / ptH);
  ptW *= k; ptH *= k;
  return new Blob([jpegToPdf(jpeg, { w: canvas.width, h: canvas.height }, { w: ptW, h: ptH }) as BlobPart], { type: 'application/pdf' });
}

/** Put a PNG on the clipboard (Copy as image). Rejects with a sentence a person can read when the browser can't. */
export async function copyImageToClipboard(png: Blob): Promise<void> {
  const Item = (globalThis as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
  if (!Item || typeof navigator === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('This browser can’t copy images. Download a PNG instead.');
  }
  await navigator.clipboard.write([new Item({ 'image/png': png })]);
}

/** Save a blob as a file (an anchor click; the URL is revoked once the download has started). */
export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
