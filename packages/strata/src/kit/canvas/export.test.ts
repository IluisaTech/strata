import { describe, expect, it } from 'vitest';
import { jpegToPdf, safeScale, svgSize } from './export';

describe('browser exports (pure parts)', () => {
  it('reads an SVG size from its attributes or its viewBox', () => {
    expect(svgSize('<svg xmlns="x" viewBox="0 0 10 20" width="300" height="150.5">')).toEqual({ w: 300, h: 150.5 });
    expect(svgSize('<svg viewBox="-5 -5 640 480">')).toEqual({ w: 640, h: 480 });
  });
  it('keeps a canvas under the browser limits', () => {
    expect(safeScale(1000, 800, 2)).toBe(2);
    expect(safeScale(20000, 100, 2)).toBeCloseTo(16384 / 20000);
    expect(safeScale(12000, 12000, 3) * 12000).toBeLessThanOrEqual(16384);
  });
  it('writes a one-page PDF with the JPEG as an image and a valid xref', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const pdf = jpegToPdf(jpeg, { w: 20, h: 10 }, { w: 15, h: 7.5 });
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 15 7.5]');
    expect(text).toContain('/Filter /DCTDecode /Length 7');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    // Every xref offset points at its "n 0 obj".
    const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    const offs = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    offs.forEach((o, i) => expect(text.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  });
});
