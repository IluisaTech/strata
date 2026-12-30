/**
 * `@iluisa/strata/blocks`: pages as block trees. Code registers blocks with
 * typed props (`defineBlock`), pages and parts declare regions and a seed
 * (`definePage`, `definePart`), and `PageProvider` + `Region` draw the stored
 * tree. The wire shapes are in `./contract` (`@iluisa/strata/blocks/contract`,
 * no React).
 */
export * from './contract';
export * from './define';
export * from './react';
export { renderRich, richText, escapeHtml } from './rich';
export type { RichOptions } from './rich';

export { chart as articleChart, diagram as articleDiagram, figure as articleImage, prose as articleText } from './articleSections';
