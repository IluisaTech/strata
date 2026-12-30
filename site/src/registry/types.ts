import type { ComponentType, ReactNode } from 'react';

/** The plain categories of the components index. */
export const CATEGORIES = [
  'Actions',
  'Forms',
  'Status',
  'Data display',
  'Layout and containers',
  'Feedback and states',
  'Overlays',
  'Navigation',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** A sibling page this one points at ("use X instead"). */
export interface Pointer {
  /** What to do, one short sentence. */
  text: string;
  /** The slug of the page that does it, when the site has one. */
  to?: string;
}

/** A component folded into this page's canonical one. */
export interface Folded {
  name: string;
  /** Why it folds, and what replaces it. */
  note: string;
}

export interface ComponentEntry {
  /** URL slug and examples folder: `examples/<slug>/`. Lower kebab case. */
  slug: string;
  /** The component's export name. */
  name: string;
  category: Category;
  /** One sentence. */
  summary: string;
  usage: {
    when: string[];
    whenNot: Pointer[];
    /** The duplicates this page replaces; empty when none fold here. */
    useInsteadOf: Folded[];
  };
  /** Export names whose props tables are shown, from the package's api.generated.json. */
  props: string[];
  /** The small live preview on the index card. Defaults to the first example. */
  preview?: ComponentType;
  /** A note shown under the props tables. */
  note?: ReactNode;
  /**
   * Folded in 0.2.0: the page stays (the export still works) but
   * the overview lists it under "Folded in 0.2.0" and the page leads with the
   * replacement.
   */
  deprecated?: { use: string; to: string };
}
