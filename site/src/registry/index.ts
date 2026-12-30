import { CATEGORIES, type Category, type ComponentEntry } from './types';

/**
 * The components index. Each category's entries live in `cat-<category>.tsx`
 * (one file per category); order within a file is
 * the order on the page.
 */
const files = import.meta.glob<{ entries: ComponentEntry[] }>('./cat-*.tsx', { eager: true });

export const ENTRIES: ComponentEntry[] = Object.values(files)
  .flatMap((m) => m.entries)
  .sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));

export const entryFor = (slug: string) => ENTRIES.find((e) => e.slug === slug);

export const byCategory = (): { category: Category; entries: ComponentEntry[] }[] =>
  CATEGORIES.map((category) => ({ category, entries: ENTRIES.filter((e) => e.category === category) }))
    .filter((g) => g.entries.length > 0);
