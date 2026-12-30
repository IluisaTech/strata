/**
 * The Markdown link rule (`safeHref`): what may be a link, read the way a
 * browser reads it. The golden corpus here is the policy half of the M1 safety
 * gate; `markdown.safety.test.tsx` runs the same corpus through the renderer.
 */
import { describe, expect, it } from 'vitest';
import { isMentionDate, markdownUrlTransform, mentionDateLabel, mentionOf, safeHref, unknownMention } from './markdownSafe';

const ORIGIN = 'https://console.example.com';
const kept = (h: string) => safeHref(h, ORIGIN) !== null;

/** Must never be a link (each a way a real renderer has been fooled). */
const REFUSED = [
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  ' javascript:alert(1)',
  'java\tscript:alert(1)',
  'java\nscript:alert(1)',
  'java\u0000script:alert(1)',
  '\u0001javascript:alert(1)',
  'javascript\u007f:alert(1)',
  'vbscript:msgbox(1)',
  'data:text/html,<script>alert(1)</script>',
  'DATA:text/html;base64,PHNjcmlwdD4=',
  'data:image/svg+xml,<svg onload=alert(1)>',
  'blob:https://console.example.com/1',
  'file:///etc/passwd',
  'http://example.com',
  '//evil.example',
  '/\\evil.example',
  '\\\\evil.example',
  '\\/evil.example',
  ' //evil.example',
  'https://user:pass@evil.example',
  'https://user@evil.example',
  'https:evil.example',
  'https:/evil.example',
  'https://',
  'iluisa:person/',
  'iluisa:person/<script>',
  'iluisa:secret/abc',
  'iluisa://person/abc',
  'mailto:',
  'a:b/c',
  '',
  '   ',
];

/** Must stay a link. */
const KEPT = [
  'https://docs.example.org/guide',
  'HTTPS://docs.example.org',
  'https://console.example.com/app/repos',
  'mailto:ada@example.com',
  '/app/repos',
  'repos/payments',
  './a',
  '../a',
  '#section-2',
  '?tab=files',
  'iluisa:person/7c1d6a3e-2f7b-4a6e-9a51-1d2e3f4a5b6c',
  'iluisa:resource/ri.repo.main.abc123',
];

describe('safeHref', () => {
  it('refuses every unsafe address in the corpus', () => {
    expect(REFUSED.filter(kept)).toEqual([]);
  });
  it('keeps every safe address in the corpus', () => {
    expect(KEPT.filter((h) => !kept(h))).toEqual([]);
  });
  it('marks an https link on another origin external, and this origin internal', () => {
    expect(safeHref('https://docs.example.org/x', ORIGIN)).toEqual({ href: 'https://docs.example.org/x', external: true, platform: false });
    expect(safeHref('https://console.example.com/x', ORIGIN)!.external).toBe(false);
    expect(safeHref('/x', ORIGIN)!.external).toBe(false);
    expect(safeHref('iluisa:person/abc', ORIGIN)).toEqual({ href: 'iluisa:person/abc', external: false, platform: true });
  });
  it('keeps the address as written (trimmed), never the normalised one', () => {
    expect(safeHref('  /a b  ', ORIGIN)!.href).toBe('/a b');
  });
  it('refuses non-strings', () => {
    expect(safeHref(undefined)).toBeNull();
    expect(safeHref(null)).toBeNull();
    expect(safeHref(42 as unknown as string)).toBeNull();
  });
});

describe('mentions', () => {
  it('keeps a resource reference that points inside its resource, and no other fragment', () => {
    expect(safeHref('iluisa:resource/b1#card=3c4d-ef', ORIGIN)).toEqual({ href: 'iluisa:resource/b1#card=3c4d-ef', external: false, platform: true });
    expect(safeHref('iluisa:person/abc#card=1', ORIGIN)).toBeNull();
    expect(safeHref('iluisa:resource/b1#<script>', ORIGIN)).toBeNull();
    expect(safeHref('iluisa:resource/b1#', ORIGIN)).toBeNull();
    expect(mentionOf('iluisa:resource/b1#card=1')).toBeNull();
  });
  it('reads iluisa:<kind>/<id> for the four kinds only', () => {
    expect(mentionOf('iluisa:person/abc-1')).toEqual({ kind: 'person', id: 'abc-1' });
    expect(mentionOf('iluisa:resource/ri.repo.x')).toEqual({ kind: 'resource', id: 'ri.repo.x' });
    expect(mentionOf('iluisa:team/abc')).toBeNull();
    expect(mentionOf('iluisa:person/a b')).toBeNull();
    expect(mentionOf('https://x/person/abc')).toBeNull();
  });
  it('says who is unknown, never the stale name', () => {
    expect(unknownMention('person')).toBe('Unknown person');
    expect(unknownMention('resource')).toBe('Unknown resource');
  });
  it('reads a date mention from its id, and only a real calendar date', () => {
    expect(mentionOf('iluisa:date/2026-11-03')).toEqual({ kind: 'date', id: '2026-11-03' });
    expect(mentionOf('iluisa:date/2026-02-30')).toBeNull();
    expect(mentionOf('iluisa:date/tomorrow')).toBeNull();
    expect(isMentionDate('2024-02-29')).toBe(true);
    expect(isMentionDate('2026-13-01')).toBe(false);
    expect(safeHref('iluisa:date/2026-11-03', ORIGIN)?.platform).toBe(true);
    expect(safeHref('iluisa:date/2026-02-30', ORIGIN)).toBeNull();
  });
  it('labels a date from the id, with the year only when it is not this year', () => {
    const now = new Date(2026, 10, 3);
    expect(mentionDateLabel('2026-11-03', now, 'en-US')).toBe('Nov 3');
    expect(mentionDateLabel('2027-01-05', now, 'en-US')).toBe('Jan 5, 2027');
    expect(unknownMention('agent')).toBe('Unknown agent');
  });
});

describe('markdownUrlTransform', () => {
  it('passes a kept address and empties a refused one', () => {
    expect(markdownUrlTransform(' /a ')).toBe('/a');
    expect(markdownUrlTransform('javascript:alert(1)')).toBe('');
    expect(markdownUrlTransform('//evil.example')).toBe('');
  });
});

describe('planted regressions', () => {
  it('a rule that only checks the lower-case scheme is caught', () => {
    const naive = (h: string) => !h.startsWith('javascript:') && !h.startsWith('data:') && !h.startsWith('//');
    expect(REFUSED.filter(naive).length).toBeGreaterThan(0);
  });
  it('a rule that forgets the browser strips tabs and newlines is caught', () => {
    const noStrip = (h: string) => { const m = /^([a-z][a-z0-9+.-]*):/i.exec(h.trim()); return !m || /^(https|mailto|iluisa)$/i.test(m[1]); };
    expect(REFUSED.filter((h) => noStrip(h) && /java|vbscript|data|blob|file/i.test(h))).toContain('java\tscript:alert(1)');
  });
  it('a rule that lets a backslash host through is caught', () => {
    const slashOnly = (h: string) => !h.trim().startsWith('//');
    expect(['/\\evil.example', '\\\\evil.example'].every(slashOnly)).toBe(true);
    expect(['/\\evil.example', '\\\\evil.example'].some(kept)).toBe(false);
  });
});
