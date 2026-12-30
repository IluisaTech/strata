/**
 * The token codemod's mapping, tested before it is ever run on the tree.
 *
 * A class codemod fails silently — a wrong mapping produces valid Tailwind that
 * renders the wrong colour, and nothing type-checks it — so the mapping is the
 * artefact under test, not the run.
 */
import { describe, it, expect } from 'vitest';
import {
  mapClassName, mapSource, scanRawTokens, resolveClass, looksLikeClassList, blankComments,
  PAIR_MAP, SINGLE_MAP, TYPE_MAP, UNDECIDED, RESOLVED,
} from '../../scripts/codemod-tokens.mjs';

describe('the token codemod — pairs', () => {
  it('rewrites a light/dark pair as one decision, not two halves', () => {
    expect(mapClassName('text-gray-500 dark:text-gray-400').value).toBe('text-ink-muted');
    expect(mapClassName('bg-white dark:bg-surface-900').value).toBe('bg-panel');
    expect(mapClassName('border-gray-200 dark:border-surface-700/70').value).toBe('border-edge');
  });

  it('resolves the pair before the singles, so the halves cannot disagree', () => {
    // `text-gray-500` alone maps to `text-ink-muted` and `text-gray-400` alone
    // is undecidable. If the singles ran first the pair would become
    // "text-ink-muted dark:text-gray-400" — one token and one raw class.
    const { value } = mapClassName('text-gray-500 dark:text-gray-400');
    expect(value).not.toMatch(/gray-400/);
    expect(value.split(' ')).toHaveLength(1);
  });

  it('keeps the variant prefix on a hover pair', () => {
    expect(mapClassName('hover:bg-gray-50 dark:hover:bg-surface-800/50').value)
      .toBe('hover:bg-neutral-bg');
  });

  it('drops a dark: half that the token already answers', () => {
    expect(mapClassName('text-ink dark:text-ink').value).toBe('text-ink');
  });
});

describe('the token codemod — the two names for one colour', () => {
  it('collapses brand and primary, which are the same eleven hex values', () => {
    // tailwind.config.js:46-58 and :130-141 declare the same scale twice, 720
    // class uses between them, with the second commented "backwards compat".
    expect(mapClassName('bg-brand-600').value).toBe(mapClassName('bg-primary-600').value);
    expect(mapClassName('text-brand-700').value).toBe(mapClassName('text-primary-700').value);
  });

  it('collapses the five fills used as "primary" onto one, and it is the action, not the accent', () => {
    // the accent is identity (links, focus, the selected nav row) and an
    // action is not an identity.
    for (const fill of ['bg-brand-600', 'bg-primary-600', 'bg-gray-900', 'bg-blue-600', 'bg-brand-500']) {
      expect(mapClassName(fill).value, fill).toBe('bg-action');
    }
    // …and a brand *foreground* is still the accent, because a link is identity.
    expect(mapClassName('text-brand-600').value).toBe('text-accent');
    expect(mapClassName('focus:ring-brand-500').value).toBe('focus:ring-accent');
  });
});

describe('the token codemod — type', () => {
  it('maps arbitrary px literals onto the five named steps', () => {
    expect(mapClassName('text-[12.5px]').value).toBe('text-sm');
    expect(mapClassName('text-[10.5px]').value).toBe('text-xs');
    expect(mapClassName('text-[24px]').value).toBe('text-2xl');
  });

  it('never leaves an arbitrary size it claims to know', () => {
    for (const [from, to] of TYPE_MAP) {
      expect(mapClassName(from).value, from).toBe(to);
    }
  });

  it('retires the uppercase micro-label decoration wherever it appears', () => {
    expect(mapClassName('text-[10.5px] font-semibold uppercase tracking-[0.08em] text-gray-500').value)
      .toBe('text-xs font-semibold text-ink-muted');
  });
});

describe('the token codemod — what it refuses to do', () => {
  it('reports a palette class it has no rule for rather than leaving it silently', () => {
    const r = mapClassName('text-gray-650');
    expect(r.value).toBe('text-gray-650');
    expect(r.undecided).toEqual(['text-gray-650']);
  });

  it('does not match a shorter class inside a longer one', () => {
    // `text-gray-50` would be a substring of `text-gray-500`; a substring
    // rewrite would turn the latter into `text-ink-muted0`.
    expect(mapClassName('text-gray-500').value).toBe('text-ink-muted');
    expect(mapClassName('bg-gray-50').value).toBe('bg-neutral-bg');
  });

  it('records the answer it gave to each phase-A refusal, with a reason', () => {
    // answered all four; the answers live in the source next to the mapping so
    // "the codemod decided it" is never the reason.
    expect(Object.keys(RESOLVED).sort())
      .toEqual(['bg-gray-200', 'bg-gray-900', 'text-gray-300', 'text-gray-400']);
    for (const [, reason] of Object.entries(RESOLVED)) expect(reason.length).toBeGreaterThan(60);
    // The mechanism stays even though the set is empty, so the next invented
    // palette class lands here rather than in a silent wrong colour.
    expect(UNDECIDED.size).toBe(0);
  });

  it('leaves a className it has nothing to say about byte-identical', () => {
    const untouched = 'flex items-center gap-2 min-w-0 truncate';
    expect(mapClassName(untouched).value).toBe(untouched);
  });
});

describe('the token codemod — the rule behind the tables', () => {
  it('drops `dark:`, because a token is both themes', () => {
    // Keeping it would leave the light theme with no value at all.
    expect(resolveClass('dark:bg-surface-700')).toBe('bg-neutral-bg');
    expect(resolveClass('dark:border-surface-600')).toBe('border-edge');
  });

  it('keeps every other variant, in order', () => {
    expect(resolveClass('dark:hover:bg-surface-700')).toBe('hover:bg-neutral-bg');
    expect(resolveClass('focus-visible:ring-gray-900')).toBe('focus-visible:ring-accent');
    expect(resolveClass('group-hover:bg-gray-300')).toBe('group-hover:bg-neutral-border');
  });

  it('drops an opacity suffix, which is how one theme drifts from the other', () => {
    expect(resolveClass('border-gray-200/50')).toBe('border-edge');
    expect(resolveClass('dark:hover:bg-surface-700/50')).toBe('hover:bg-neutral-bg');
  });

  it('understands the dead Tailwind-v2 placeholder spelling as well as the live one', () => {
    // `placeholder-gray-400` does nothing in v3; 18 sites still carried it.
    expect(resolveClass('placeholder-gray-400')).toBe('placeholder:text-ink-faint');
    expect(resolveClass('placeholder:text-gray-400')).toBe('placeholder:text-ink-faint');
  });

  it('folds the seven hues onto the five tones, by meaning rather than by hue', () => {
    // `emerald` and
    // `green` for the same state, `purple` as an "accent" tone, `blue`
    // doubling as a primary fill in six files.
    expect(resolveClass('bg-emerald-500')).toBe('bg-success');
    expect(resolveClass('bg-green-500')).toBe('bg-success');
    expect(resolveClass('text-rose-600')).toBe('text-danger');
    expect(resolveClass('border-amber-200')).toBe('border-warning-border');
    expect(resolveClass('bg-indigo-500')).toBe('bg-info');
    // …and `blue-600`, which was one of the five "primary" fills, is the
    // action rather than a tone. The table wins over the rule.
    expect(mapClassName('bg-blue-600').value).toBe('bg-action');
  });

  it('says nothing about a class that is not a colour', () => {
    expect(resolveClass('flex')).toBeNull();
    expect(resolveClass('rounded-md')).toBeNull();
    expect(resolveClass('px-3.5')).toBeNull();
  });

  it('drops a hover that folds onto the value it hovers over', () => {
    // `bg-red-600 hover:bg-red-700` both become `bg-danger`; keeping the hover
    // half leaves a hover state that changes nothing.
    expect(mapClassName('bg-red-600 hover:bg-red-700 text-white px-3').value)
      .toBe('bg-danger text-action-fg px-3');
  });

  it('resolves a light/dark pair whose halves are four classes apart', () => {
    // `PrimaryButton`'s fill. `PAIR_MAP` never sees it, so both halves resolve
    // independently — and the dark half becomes a *light* class that lands
    // after the light half and wins the cascade. That is a white-on-white
    // primary button, and it is what this rule exists to stop.
    expect(mapClassName('bg-gray-900 hover:bg-gray-800 dark:bg-gray-100 dark:hover:bg-white text-white dark:text-gray-900').value)
      .toBe('bg-action hover:brightness-125 text-action-fg');
  });
});

describe('the token codemod — over a source file', () => {
  const SRC = [
    'export const A = () => <div className="bg-white dark:bg-surface-900 p-4">',
    '  <span className="text-[12.5px] text-gray-500 dark:text-gray-400">x</span>',
    '</div>;',
  ].join('\n');

  it('rewrites className literals and counts them', () => {
    const r = mapSource(SRC);
    expect(r.changed).toBe(2);
    expect(r.out).toContain('className="bg-panel p-4"');
    expect(r.out).toContain('className="text-sm text-ink-muted"');
  });

  it('sees a template literal, which is how most of this tree spells a className', () => {
    // A regex over `className="…"` sees the quoted form only.
    // run reported 3502 rewrites against a tree holding 13 001 raw tokens,
    // and this is the whole difference.
    const src = 'const x = <div className={`px-2 ${on ? \'bg-gray-100\' : \'bg-white\'} text-gray-500`} />;';
    const r = mapSource(src);
    expect(r.out).toContain('bg-neutral-bg');
    expect(r.out).toContain('bg-panel');
    expect(r.out).toContain('text-ink-muted');
    expect(r.out).toContain('${on ?');
    expect(r.out).toContain('px-2');
  });

  it('rewrites a class constant that is unambiguously a class list', () => {
    // `shared/ui.tsx` keeps its tone maps and control recipes in constants
    // outside any JSX; a codemod that only reads attributes cannot reach the
    // one file the design system is made of.
    const r = mapSource("const CONTROL = 'w-full rounded-md border border-gray-200 bg-white';");
    expect(r.out).toBe("const CONTROL = 'w-full rounded-md border border-edge bg-panel';");
  });

  it('touches no string that is prose rather than classes', () => {
    for (const src of [
      'const msg = "The bg-white setting is gone.";',
      'const q = "text-gray-500 is not a sentence but it has no other tokens";',
    ]) {
      expect(mapSource(src).out, src).toBe(src);
    }
    expect(looksLikeClassList('The bg-white setting is gone.')).toBe(false);
    expect(looksLikeClassList('w-full bg-gray-100')).toBe(true);
    // Nothing to change: a class list with no palette step and no arbitrary
    // size is already on the scale, so the codemod has no business in it.
    expect(looksLikeClassList('flex items-center')).toBe(false);
  });

  it('never rewrites, and never counts, a comment', () => {
    // times — becomes a violation of the rule it documents.
    const src = '// map text-gray-400 to text-ink-faint\nconst a = 1;';
    expect(mapSource(src).out).toBe(src);
    expect(scanRawTokens(src).palette).toEqual([]);
    expect(blankComments('/* bg-white */ x').trim()).toBe('x');
  });
});

describe('the raw-token scanner (what the guard counts)', () => {
  it('finds palette classes and arbitrary type sizes', () => {
    const hits = scanRawTokens('className="text-gray-400 bg-brand-600 text-[13px]"');
    expect(hits.palette).toEqual(['text-gray-400', 'bg-brand-600']);
    expect(hits.type).toEqual(['text-[13px]']);
  });

  it('finds nothing in a source that is entirely on tokens', () => {
    const hits = scanRawTokens('className="bg-panel text-ink-muted text-sm border-edge"');
    expect(hits.palette).toEqual([]);
    expect(hits.type).toEqual([]);
  });

  it('counts the variants too, because dark:text-gray-400 is still raw', () => {
    expect(scanRawTokens('dark:text-gray-400 hover:bg-gray-50').palette)
      .toEqual(['dark:text-gray-400', 'hover:bg-gray-50']);
  });

  it('counts a stacked variant and an opacity suffix, which is where they hid', () => {
    expect(scanRawTokens('dark:hover:bg-surface-700/50').palette)
      .toEqual(['dark:hover:bg-surface-700/50']);
  });
});

describe('the mapping is complete enough to be worth running', () => {
  it('has no entry that maps a class to itself', () => {
    for (const [from, to] of [...PAIR_MAP, ...SINGLE_MAP, ...TYPE_MAP]) {
      expect(to, from).not.toBe(from);
    }
  });

  it('maps every target onto a semantic token, never onto another palette step', () => {
    const raw = /-(?:gray|brand|primary|surface|tertiary)-(?:[0-9]{2,3}|light|dark)\b/;
    for (const [, to] of [...PAIR_MAP, ...SINGLE_MAP]) expect(to).not.toMatch(raw);
  });
});
