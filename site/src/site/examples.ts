import type { ComponentType } from 'react';

/**
 * Every example, as a component and as its own source text: the same file
 * imported twice (`?raw`), so the code shown is the code running.
 * `examples/<slug>/<NN-title>.tsx`; the title comes from the file name.
 */
const modules = import.meta.glob<{ default: ComponentType }>('../examples/*/*.tsx', { eager: true });
const sources = import.meta.glob<string>('../examples/*/*.tsx', { eager: true, query: '?raw', import: 'default' });

export interface Example {
  /** `examples/<slug>/<file>` relative to `src`. */
  path: string;
  slug: string;
  file: string;
  title: string;
  Component: ComponentType;
  source: string;
  /** A whole page (its own main or h1): drawn in its own document. */
  isolated: boolean;
}

/** Examples that are a page of their own, drawn in a frame so this page keeps one main and one h1. */
const ISOLATED = new Set(['page-shell/02-a-page-titled-for-assistive-technology.tsx', 'page-shell/03-standalone-page.tsx']);

/** Titles a file name cannot spell (a comma, an acronym). */
const TITLES: Record<string, string> = { '02-number-date-and-search.tsx': 'Number, date and search', '08-us-counties-by-value.tsx': 'US counties by value' };

export function titleOf(file: string): string {
  if (TITLES[file]) return TITLES[file];
  const words = file.replace(/\.tsx$/, '').replace(/^\d+-/, '').replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const EXAMPLES: Example[] = Object.keys(modules)
  .sort()
  .map((key) => {
    const [, , slug, file] = key.split('/');
    return {
      path: key.replace(/^\.\.\//, ''),
      slug,
      file,
      title: titleOf(file),
      Component: modules[key].default,
      source: sources[key],
      isolated: ISOLATED.has(`${slug}/${file}`),
    };
  });

export const examplesFor = (slug: string): Example[] => EXAMPLES.filter((e) => e.slug === slug);
