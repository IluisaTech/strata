// @vitest-environment jsdom
/** The editor's tables draw as the renderer's: `tableStyle` puts the same attributes on the text (`table.css`). */
import { describe, expect, it } from 'vitest';
import { mountRich } from '../testutil/richShell';

const DOC = '| Step | Accounts |\n| --- | ---: |\n| Canary | 10% |\n| Half | 50% |\n';
const STYLE = ['data-table-rules', 'data-table-striped', 'data-table-density', 'data-table-header'];

describe('MarkdownEditor tableStyle', () => {
  it('draws as before without it', async () => {
    const m = await mountRich({ initial: DOC });
    for (const a of STYLE) expect(m.content.hasAttribute(a), a).toBe(false);
    expect(m.content.querySelector('.strata-markdown__table > table')).not.toBeNull();
  });
  it('puts each choice on the text, around its tables', async () => {
    const m = await mountRich({ initial: DOC, tableStyle: { rules: 'grid', striped: true, density: 'comfortable', header: 'tinted' } });
    expect(m.content.classList.contains('strata-prose')).toBe(true);
    expect(m.content.getAttribute('data-table-rules')).toBe('grid');
    expect(m.content.hasAttribute('data-table-striped')).toBe(true);
    expect(m.content.getAttribute('data-table-density')).toBe('comfortable');
    expect(m.content.getAttribute('data-table-header')).toBe('tinted');
    expect(m.content.querySelector('.strata-markdown__table th')).not.toBeNull();
  });
});
