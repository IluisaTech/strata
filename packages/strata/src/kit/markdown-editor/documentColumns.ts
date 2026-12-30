/**
 * A document's columns (`variant="document"`), as Word and Google Docs lay them out: the outline against the start
 * edge and the comment rail against the end edge, each its width plus the kit's page gutter (`--page-gutter`), and
 * the measure centred in the space between them. A wider window widens the space either side of the measure, not
 * the measure. A side that is not docked takes no room. The CSS puts the outline in column 1, the text in 3 and the
 * rail in 5, with logical margins, so a right-to-left page mirrors it. Where room is short the measure gives way
 * first; the space beside a docked side keeps at least `--strata-md-margin-gap` (1.5rem), so a rail card never
 * touches the text.
 */
export const PAGE_GUTTER = 'var(--page-gutter, 1rem)';
/** The least space between the text and a docked outline or rail. */
export const MARGIN_GAP = 'var(--strata-md-margin-gap, 1.5rem)';

export function documentColumns(outlineWidth: number | null, railWidth: number | null): string {
  const side = (w: number | null) => (w == null ? '0px' : `calc(${w}px + ${PAGE_GUTTER})`);
  const space = (w: number | null) => (w == null ? 'minmax(0, 1fr)' : `minmax(${MARGIN_GAP}, 1fr)`);
  return `${side(outlineWidth)} ${space(outlineWidth)} minmax(0, var(--strata-md-measure, 44rem)) ${space(railWidth)} ${side(railWidth)}`;
}
