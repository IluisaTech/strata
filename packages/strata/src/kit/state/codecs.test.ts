/**
 * The codecs and the query writer: a value round-trips, unreadable text reads
 * as `undefined` (the default shows), and parameters the kit does not own are
 * kept byte for byte.
 */
import { describe, expect, it } from 'vitest';
import { getParam, parseQuery, setParams, url } from './codecs';

describe('codecs', () => {
  it('round-trip each kind', () => {
    expect(url.string.read(url.string.write('a b'))).toBe('a b');
    expect(url.number().read('2.5')).toBe(2.5);
    expect(url.number({ integer: true }).read('2.5')).toBeUndefined();
    expect(url.number({ min: 1, max: 3 }).read('4')).toBeUndefined();
    expect(url.number().read('')).toBeUndefined();
    expect(url.number().read('Infinity')).toBeUndefined();
    expect(url.page.read('0')).toBeUndefined();
    expect(url.page.read('3')).toBe(3);
    expect(url.boolean.read('true')).toBe(true);
    expect(url.boolean.read('yes')).toBeUndefined();
    const tab = url.enum(['overview', 'runs'] as const);
    expect(tab.read('runs')).toBe('runs');
    expect(tab.read('settings')).toBeUndefined();
    expect(url.date.read('2026-02-29')).toBeUndefined();
    expect(url.date.read('2028-02-29')).toBe('2028-02-29');
    expect(url.sort(['name']).read('-name')).toEqual({ key: 'name', dir: 'desc' });
    expect(url.sort(['name']).read('cost')).toBeUndefined();
    expect(url.sort().read('a b')).toBeUndefined();
    expect(url.sort().write(null)).toBe('');
    expect(url.sort().read('')).toBeNull();
    expect(url.mapView.write({ lng: 1.123456789, lat: -2.000001, zoom: 3.14159 })).toBe('1.12346,-2,3.14');
    expect(url.mapView.read('200,0,1')).toBeUndefined();
    expect(url.mapView.read('1,2')).toBeUndefined();
  });

  it('an array item may hold the separator', () => {
    const c = url.array(url.string);
    const text = c.write(['a,b', '100%', 'c']);
    expect(c.read(text)).toEqual(['a,b', '100%', 'c']);
    // Through the query writer and back.
    const q = setParams('', { tags: text });
    expect(c.read(getParam(q, 'tags')!)).toEqual(['a,b', '100%', 'c']);
  });

  it('an array drops items that do not parse', () => {
    expect(url.array(url.enum(['open', 'failed'] as const)).read('open,bogus,failed')).toEqual(['open', 'failed']);
  });

  it('keeps parameters it does not own, in place, byte for byte', () => {
    const q = setParams('?utm=a%2Fb&q=old&x', { q: 'new value', page: '2' });
    expect(q).toBe('?utm=a%2Fb&q=new+value&x&page=2');
    expect(setParams(q, { q: null, page: null })).toBe('?utm=a%2Fb&x');
    expect(setParams('?q=a', { q: null })).toBe('');
  });

  it('keeps a link readable', () => {
    expect(setParams('', { status: 'open,failed', at: '2026-11-03', who: 'a@b:c/d' })).toBe('?status=open,failed&at=2026-11-03&who=a@b:c/d');
    expect(setParams('', { q: 'a&b=c#d' })).toBe('?q=a%26b%3Dc%23d');
    expect(getParam('?q=a%26b%3Dc%23d', 'q')).toBe('a&b=c#d');
  });

  it('a malformed escape reads as written, never throws', () => {
    expect(parseQuery('?q=%E0%A4%A')[0].value).toBe('%E0%A4%A');
  });
});
