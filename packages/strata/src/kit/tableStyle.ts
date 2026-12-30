/**
 * How a table draws, shared by `DataTable` and the tables in `Markdown` and
 * `MarkdownEditor` (their `tableStyle`): one look, four choices. The
 * styles are plain CSS (`table.css`), read from `data-table-*` attributes on
 * the table's frame (`DataTable`) or on the prose root (`Markdown`, the
 * editor's text).
 */
export type TableRules = 'rows' | 'grid' | 'none';
export type TableDensity = 'compact' | 'default' | 'comfortable';
export type TableHeader = 'plain' | 'tinted';

export interface TableStyle {
  /**
   * The lines between cells. `rows` (default): a hairline under each row.
   * `grid`: column lines too, for a sheet of figures read across and down.
   * `none`: only the header's line, for a short list that reads as text.
   */
  rules?: TableRules;
  /** A quiet fill on every other row, for a wide row the eye must follow across. Default `false`. */
  striped?: boolean;
  /** Row height: `compact` 32 px, `default` 36 px, `comfortable` 44 px. */
  density?: TableDensity;
  /** `tinted`: the header row on a faint band, for a long table whose header must read as apart. Default `plain`. */
  header?: TableHeader;
}

/**
 * The attributes `table.css` reads, for the element that carries a table's
 * style. A default is left off, so a table with no style draws as before.
 */
export function tableStyleAttrs(style: TableStyle | undefined): Record<string, string> {
  const a: Record<string, string> = {};
  if (!style) return a;
  if (style.rules === 'grid' || style.rules === 'none') a['data-table-rules'] = style.rules;
  if (style.striped) a['data-table-striped'] = '';
  if (style.density === 'compact' || style.density === 'comfortable') a['data-table-density'] = style.density;
  if (style.header === 'tinted') a['data-table-header'] = 'tinted';
  return a;
}
