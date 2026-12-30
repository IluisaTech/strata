/**
 * Every colocated `*.docs.ts` in the kit, collected (design-system library).
 * Used by the standalone gallery and `docs.test.ts` only — never at runtime by a consumer.
 */
import type { ComponentDoc } from './types';
import api from './api.generated.json';
// A package cannot rely on its consumer's bundler (no `import.meta.glob`),
// so the list is generated
// (`scripts/build-docs-registry.mjs`, checked by `npm test`).
import { DOC_MODULES } from './registry.generated';

export const DOCS: ComponentDoc[] = [...DOC_MODULES]
  .sort((a, b) => a.entry.localeCompare(b.entry));

export interface PropDoc { name: string; type: string; required: boolean; default?: string; doc?: string }
export interface ComponentApi { file: string; props: PropDoc[]; extends: string[] }
export const API = api as Record<string, ComponentApi>;

export const docFor = (entry: string): ComponentDoc | undefined => DOCS.find((d) => d.entry === entry);
