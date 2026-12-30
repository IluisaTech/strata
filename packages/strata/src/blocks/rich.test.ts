import { describe, expect, it } from 'vitest';
import { renderRich, richText } from './rich';

describe('renderRich', () => {
  it('renders the allowed subset', () => {
    expect(renderRich('Run **anything**, *anywhere*. [Docs](/docs)')).toBe('<p>Run <strong>anything</strong>, <em>anywhere</em>. <a href="/docs">Docs</a></p>');
    expect(renderRich('- a\n- b\n\n1. c', { blocks: ['paragraph', 'list'] })).toBe('<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>');
    expect(renderRich('### Head', { blocks: ['paragraph', 'heading3'] })).toBe('<h3>Head</h3>');
  });
  it('escapes everything else', () => {
    expect(renderRich('<img src=x onerror=alert(1)> & "q"')).toBe('<p>&lt;img src=x onerror=alert(1)&gt; &amp; &quot;q&quot;</p>');
    expect(renderRich('[x](javascript:alert(1))')).toBe('<p>x</p>');
    expect(renderRich('[x](//evil.example)')).toBe('<p>x</p>');
    expect(renderRich('[x](/a" onclick="b)')).not.toContain('onclick="');
  });
  it('drops what the prop does not allow, keeping the words', () => {
    expect(renderRich('**b** [l](/x) - not a list', { marks: ['italic'] })).toBe('<p>b l - not a list</p>');
    expect(renderRich('- a', { blocks: ['paragraph'] })).toBe('<p>- a</p>');
    expect(renderRich('# Title')).toBe('<p># Title</p>');
  });
  it('reads prosemirror-markdown escapes', () => {
    expect(renderRich('2 \\* 3 \\[x\\]')).toBe('<p>2 * 3 [x]</p>');
    expect(renderRich('snake_case_name')).toBe('<p>snake_case_name</p>');
  });
  it('richText gives the words', () => {
    expect(richText('**A** & [b](/b)')).toBe('A & b');
  });
});
