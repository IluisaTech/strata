import { TOKENS, TOKEN_META, type TokenName } from '@iluisa/strata/tokens';
import semantic from '@iluisa/strata/tokens/semantic.tokens.json';
import { TYPE_SCALE, RADII, SPACING_STEPS, LAYOUT_RULES } from '@iluisa/strata/kit/gallery';
import { Callout, COLLAPSE_RAIL_WIDTHS, DataTable, FOLD_HYSTERESIS, PANE_COLLAPSE_BELOW, PageHeading, Section, type Column } from '@iluisa/strata/kit';
import { inline, ruleLinks } from '../site/Markdown';
import { classOf, contrastOf, groundOf, hasAlpha } from './colour';
import { StateAndLinks } from './StateAndLinks';

export const FOUNDATIONS = [
  { page: 'colour', title: 'Colour', summary: 'The colour roles, from the package tokens, in both themes.' },
  { page: 'type', title: 'Type', summary: 'One type scale, chosen by role.' },
  { page: 'spacing', title: 'Spacing and radius', summary: 'Four spacing steps and four radii, each chosen by what it separates or rounds.' },
  { page: 'collapsing', title: 'Collapsing', summary: 'How a row of actions and a side pane give way when the box they sit in is narrow.' },
  { page: 'state-and-links', title: 'State and links', summary: 'What goes in the address, what is kept for the person, and what stays on the screen.' },
] as const;

const NAMES = Object.keys(TOKEN_META) as TokenName[];
const GROUP_TITLE: Record<string, string> = {
  surface: 'Surfaces', edge: 'Edges', ink: 'Ink', accent: 'Accent', action: 'Action', tone: 'Status tones',
  console: 'Log and command block', chart: 'Chart series', overlay: 'Overlay',
};

interface Row { name: TokenName }

/** What each tone means, from the tokens' own descriptions (`tone.<name>.$description`). */
const TONE_MEANING: Record<string, string> = Object.fromEntries(
  Object.entries((semantic as unknown as { tone: Record<string, { $description?: string }> }).tone)
    .filter(([k, v]) => !k.startsWith('$') && typeof v === 'object' && v.$description)
    .map(([k, v]) => [k, v.$description as string]),
);
const TONE_PART: Record<string, string> = {
  fg: 'text and the dot',
  bg: 'the tint behind a tag or a callout',
  border: 'the hairline of a tinted block',
};

const sentence = (s: string) => {
  const t = s.replace(/`/g, '').trim().replace(/[;,]$/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** A token's role in one plain sentence. Status tones read their tone's meaning and the part they colour. */
function roleOf(name: TokenName): string {
  const tone = /^--tone-([a-z]+)-(fg|bg|border)$/.exec(name);
  if (tone) return `${sentence(TONE_MEANING[tone[1]] ?? tone[1])}: ${TONE_PART[tone[2]]}.`;
  if (name === '--chart-8') return 'Green, for a chart series only (T-48); never a status or an accent.';
  const d = TOKEN_META[name].description;
  if (!d) return '';
  const first = d.split(/(?<=\.)\s/)[0];
  return sentence(first).replace(/([^.])$/, '$1.');
}

/** A checker under a colour with alpha, so a translucent token does not read as opaque. */
const CHECKER = 'repeating-conic-gradient(var(--border-strong) 0 25%, var(--bg-surface) 0 50%) 0 0 / 8px 8px';

function Swatch({ value, theme }: { value: string; theme: string }) {
  const alpha = hasAlpha(value);
  return (
    <span
      title={`${theme}: ${value}${alpha ? ' (translucent, over a checker)' : ''}`}
      data-swatch-alpha={alpha || undefined}
      className="inline-block h-6 w-6 rounded-sm border border-edge-control align-middle"
      style={{ background: alpha ? `linear-gradient(${value}, ${value}), ${CHECKER}` : value }}
    />
  );
}

const ratio = (n: number | undefined) => (n === undefined ? '' : n.toFixed(1));

const colourColumns: Column<Row>[] = [
  { key: 'swatch', header: 'Swatch', width: '5.5rem', render: (r) => <span className="flex gap-1"><Swatch value={TOKENS.light[r.name]} theme="Light" /><Swatch value={TOKENS.dark[r.name]} theme="Dark" /></span> },
  {
    key: 'name', header: 'Token and class', width: '12.5rem',
    render: (r) => (
      <span className="flex flex-col gap-0.5">
        <code className="whitespace-nowrap font-mono text-xs text-ink">{r.name}</code>
        {classOf(r.name) && <code className="whitespace-nowrap font-mono text-xs text-ink-muted" data-token-class>{classOf(r.name)}</code>}
      </span>
    ),
  },
  { key: 'role', header: 'Role', flex: true, render: (r) => <span className="text-small text-ink-muted">{ruleLinks(roleOf(r.name))}</span> },
  { key: 'light', header: 'Light', width: '7.5rem', render: (r) => <code className="break-all font-mono text-xs text-ink-muted">{TOKENS.light[r.name]}</code> },
  { key: 'dark', header: 'Dark', width: '7.5rem', render: (r) => <code className="break-all font-mono text-xs text-ink-muted">{TOKENS.dark[r.name]}</code> },
  {
    key: 'contrast', header: 'Contrast', width: '7.5rem', align: 'right',
    render: (r) => (groundOf(r.name)
      ? <span className="whitespace-nowrap font-mono text-xs tabular-nums text-ink-muted" title={`Against ${groundOf(r.name)}, light · dark`} data-contrast>{ratio(contrastOf(r.name, 'light'))} · {ratio(contrastOf(r.name, 'dark'))}</span>
      : null),
  },
];

function Colour() {
  const groups = Object.keys(GROUP_TITLE).map((g) => ({
    g, rows: NAMES.filter((n) => TOKEN_META[n].group === g && TOKEN_META[n].type === 'color').map((name) => ({ name })),
  })).filter((x) => x.rows.length > 0);
  return (
    <div className="space-y-section">
      <div data-colour-rule>
        <Callout tone="info" title="Colour is a role, never a hue">
          The accent is the chrome colour, ink on light and silver on dark: focus rings, the selected row, a selected segment. Links use <code className="font-mono text-xs">--link</code>.
          {' '}{ruleLinks('Status uses six tones, chosen by meaning (T-03), and green means status only (T-02). Chart series take their own fixed palette (T-48).')}
        </Callout>
      </div>
      {groups.map(({ g, rows }) => (
        <Section key={g} title={GROUP_TITLE[g]} count={rows.length}>
          <DataTable caption={GROUP_TITLE[g]} columns={colourColumns} rows={rows} rowKey={(r) => r.name} dense height="auto" />
        </Section>
      ))}
    </div>
  );
}

/** The scale's rows as the page shows them: a name set in its own style, what it is for, the spec and the classes. */
const TYPE_ROWS = TYPE_SCALE.map((s, i) => {
  const [name, rest = ''] = s.role.split(' — ');
  // Meta's "role" is a run of examples: those are its sample, and the role is said in words.
  const meta = name === 'Meta';
  const code = name === 'Code';
  return {
    i,
    cls: s.cls,
    spec: s.spec,
    sample: meta ? '2026-10-03 14:05 · 1,284' : code ? 'kubectl get pods' : name,
    name,
    role: sentence(meta ? 'times, counts, versions and ids, in tabular figures' : rest),
  };
});

function Classes({ cls }: { cls: string }) {
  return (
    <span className="flex flex-wrap gap-x-1.5 gap-y-0.5">
      {cls.split(' ').map((c) => <code key={c} className="whitespace-nowrap font-mono text-xs text-ink-muted">{c}</code>)}
    </span>
  );
}

function Type() {
  return (
    <DataTable
      caption="Type scale"
      rows={TYPE_ROWS}
      rowKey={(s) => String(s.i)}
      height="auto"
      valign="top"
      columns={[
        { key: 'sample', header: 'Sample', width: '15rem', render: (s) => <span className={`${s.cls} text-ink`}>{s.sample}</span> },
        { key: 'role', header: 'Role', flex: true, render: (s) => <span className="text-small text-ink-muted"><span className="font-medium text-ink">{s.name}.</span> {s.role}</span> },
        { key: 'spec', header: 'Size / line, weight', width: '10rem', render: (s) => <span className="text-meta text-ink-muted">{s.spec}</span> },
        { key: 'cls', header: 'Classes', width: '15rem', render: (s) => <Classes cls={s.cls} /> },
      ]}
    />
  );
}

const tokenOr = (name: string, fallback: string) => (name in TOKENS.light ? TOKENS.light[name as TokenName] : fallback);

/** The distance itself: two blocks with the step between them. */
function Gap({ value }: { value: string }) {
  return (
    <span className="inline-flex items-center" aria-hidden>
      <span className="h-5 w-3 rounded-sm bg-ink-faint" />
      <span className="h-5 border-y border-dashed border-edge-strong bg-accent-weak" style={{ width: value }} />
      <span className="h-5 w-3 rounded-sm bg-ink-faint" />
    </span>
  );
}

/** A radius at true size on a 48 px square, and its corner at four times. */
function Corner({ name }: { name: string }) {
  const shapes: Record<string, string> = {
    '--radius-sm': 'rounded-sm',
    '--radius-md': 's-corner-control',
    '--radius-lg': 's-corner-surface',
    'rounded-full': 'rounded-full',
  };
  const sample = `inline-block h-12 w-12 border border-edge-strong bg-panel ${shapes[name]}`;
  return (
    <span className="flex items-center gap-3" aria-hidden>
      <span className={sample} />
      {name !== 'rounded-full' && (
        <span className="relative inline-block h-12 w-12 overflow-hidden">
          <span className={`absolute left-0 top-0 ${sample}`} style={{ transform: 'scale(4)', transformOrigin: 'top left' }} />
        </span>
      )}
    </span>
  );
}

function Spacing() {
  return (
    <div className="space-y-section">
      <Section title="Spacing" count={SPACING_STEPS.length}>
        <DataTable
          caption="Spacing"
          rows={SPACING_STEPS}
          rowKey={(s) => s.name}
          height="auto"
          columns={[
            { key: 'bar', header: 'Distance', width: '9rem', render: (s) => <Gap value={tokenOr(s.name, s.value)} /> },
            { key: 'name', header: 'Token', width: '12rem', render: (s) => <code className="font-mono text-xs text-ink">{s.name}</code> },
            { key: 'value', header: 'Value', width: '7rem', render: (s) => <span className="text-meta text-ink-muted">{tokenOr(s.name, s.value)}</span> },
            { key: 'role', header: 'Role', flex: true, render: (s) => <span className="text-small text-ink-muted">{sentence(s.role)}.</span> },
          ]}
        />
      </Section>
      <Section title="Radius" count={RADII.length}>
        <p className="mb-3 text-small text-ink-muted">Fields and panels use continuous corners where the browser supports them. Each sample shows the actual shape and a four-times enlargement.</p>
        <DataTable
          caption="Radius"
          rows={RADII}
          rowKey={(s) => s.name}
          height="auto"
          columns={[
            { key: 'shape', header: 'Shape', width: '9rem', render: (s) => <Corner name={s.name} /> },
            { key: 'name', header: 'Token', width: '12rem', render: (s) => <code className="font-mono text-xs text-ink">{s.name}</code> },
            { key: 'value', header: 'Base radius', width: '7rem', render: (s) => <span className="text-meta text-ink-muted">{s.name in TOKENS.light ? tokenOr(s.name, s.value) : s.value}</span> },
            { key: 'role', header: 'Role', flex: true, render: (s) => <span className="text-small text-ink-muted">{sentence(s.role)}.</span> },
          ]}
        />
      </Section>
    </div>
  );
}

/** The fold order, in the words `collapse.ts` (`foldOrder`, `planFold`) implements. */
const FOLD_ORDER = [
  { n: 1, step: 'What the row caps is in the menu at every width: a toolbar past `visible`, a breadcrumb trail past its limit.' },
  { n: 2, step: 'Then the item with the lowest `priority` (the default is 0; a higher number stays out longer).' },
  { n: 3, step: 'Among equal priorities, the later in the row first, so what stays reads in its order.' },
  { n: 4, step: 'A pinned item never folds. If even the pinned items and the ⋯ button do not fit, the row keeps them: chips take a second line rather than leave the container.' },
];

/** What each row keeps, and how a screen opts in. Each name links to its component page; `page: false` marks one without a page yet (README §4 has its row). */
const ROWS = [
  { name: 'Toolbar', keeps: 'The primary action and the row\'s own controls (a filter).', priority: '`ToolbarAction.priority`', on: '`overflow="menu"` (the default); `wrap` keeps every action on screen.' },
  { name: 'PageHeading', keeps: 'The primary. Secondaries fold to the room beside the title; the actions drop under the title only when the primary and ⋯ do not fit there.', priority: '`PageAction.priority`', on: 'Always, with `secondary`.' },
  { name: 'Tabs', keeps: 'The selected tab. Arrow keys skip a folded tab; choosing one from ⋯ selects it.', priority: '`TabItem.priority`', on: '`overflow="menu"` (the default scrolls).' },
  { name: 'Breadcrumbs', keeps: 'The current page, and the root with `overflow="menu-with-root"` (the default); the immediate parent folds last.', priority: 'Its place in the trail', on: 'Always, unless `overflow="wrap"`.' },
  { name: 'ToggleChips', keeps: 'Every pressed chip and Add.', priority: '`ToggleChip.priority`', on: '`overflow="menu"`.' },
  { name: 'CollapsiblePane', keeps: 'The content. The pane docks beside it, or is a button opening a drawer.', priority: 'None', on: 'Always.' },
  { name: 'SplitPane', keeps: 'The content. The side pane is a button opening a drawer.', priority: 'None', on: '`collapseBelow` (with `paneLabel`).' },
];

const WIDTHS = [
  { name: 'FOLD_HYSTERESIS', value: `${FOLD_HYSTERESIS} px`, role: 'A folded item comes back only once the row has this much more room than it needs, so a width on the line cannot flicker. Panes use the same dead band.' },
  { name: 'PANE_COLLAPSE_BELOW', value: `${PANE_COLLAPSE_BELOW} px`, role: 'Below this container width a side pane is a button that opens it in a drawer.' },
  { name: 'COLLAPSE_RAIL_WIDTHS', value: `${COLLAPSE_RAIL_WIDTHS[0]}–${COLLAPSE_RAIL_WIDTHS[COLLAPSE_RAIL_WIDTHS.length - 1]} px`, role: 'The container widths the test rail renders every row and pane at, in a 1280 px window: no overflow, no clipped focus ring, no folded primary, no item squeezed narrower than its one line.' },
];

const KEEPS_TRUE = [
  'The width is the container\'s, never the window\'s: a row beside an open side panel folds on a wide screen.',
  'Every overflow control is a kit menu button and names what it holds ("More actions: Run actions", "Project: 2 more tabs", "Hardware: 3 more", "Show 2 more pages in the path"). Enter or Space opens it, arrow keys move, Escape closes it and returns focus to it. Actions fold under ⋯; tabs and chips say "More" and "N more", as Primer\'s underline nav does.',
  'Focus that sat on an item as it folds moves to the row\'s overflow button; focus in a pane that changes form moves to the control that now stands for it, and a drawer open as its pane docks stays open, docked.',
  'A folded item is the same action in the menu, with the same name; nothing a row offers is lost by folding.',
  'Focus never lands on a folded item: Tab and the arrow keys reach only what is on screen.',
];

function Collapsing() {
  const rule = LAYOUT_RULES.find((r) => r.id === 'collapse');
  return (
    <div className="space-y-section">
      {rule && (
        <Section title={rule.title}>
          <p className="text-small text-ink-muted">{inline(rule.body)}</p>
        </Section>
      )}
      <Section title="The order">
        <DataTable
          caption="The fold order"
          rows={FOLD_ORDER}
          rowKey={(s) => String(s.n)}
          height="auto"
          columns={[
            { key: 'n', header: 'Step', width: '5rem', render: (s) => <span className="text-meta text-ink-muted">{s.n}</span> },
            { key: 'step', header: 'What folds', flex: true, render: (s) => <span className="text-small text-ink-muted">{inline(s.step)}</span> },
          ]}
        />
      </Section>
      <Section title="What each row keeps">
        <DataTable
          caption="What each row keeps"
          rows={ROWS}
          rowKey={(s) => s.name}
          height="auto"
          valign="top"
          columns={[
            { key: 'name', header: 'Component', width: '10rem', render: (s) => ('page' in s ? <code className="font-mono text-xs text-ink">{s.name}</code> : <a className="text-accent" href={`#/${s.name}`}><code className="font-mono text-xs">{s.name}</code></a>) },
            { key: 'keeps', header: 'Never folds', flex: true, render: (s) => <span className="text-small text-ink-muted">{inline(s.keeps)}</span> },
            { key: 'priority', header: 'Priority', width: '12rem', render: (s) => <span className="text-small text-ink-muted">{inline(s.priority)}</span> },
            { key: 'on', header: 'Folds', width: '13rem', render: (s) => <span className="text-small text-ink-muted">{inline(s.on)}</span> },
          ]}
        />
      </Section>
      <Section title="The widths">
        <DataTable
          caption="The widths"
          rows={WIDTHS}
          rowKey={(s) => s.name}
          height="auto"
          columns={[
            { key: 'name', header: 'Constant', width: '13rem', render: (s) => <code className="font-mono text-xs text-ink">{s.name}</code> },
            { key: 'value', header: 'Value', width: '8rem', render: (s) => <span className="text-meta text-ink-muted">{s.value}</span> },
            { key: 'role', header: 'Role', flex: true, render: (s) => <span className="text-small text-ink-muted">{s.role}</span> },
          ]}
        />
      </Section>
      <Section title="What stays true">
        <DataTable
          caption="What stays true"
          rows={KEEPS_TRUE.map((text, i) => ({ i, text }))}
          rowKey={(s) => String(s.i)}
          height="auto"
          columns={[
            { key: 'text', header: 'Guarantee', flex: true, render: (s) => <span className="text-small text-ink-muted">{inline(s.text)}</span> },
          ]}
        />
      </Section>
    </div>
  );
}

export function FoundationPage({ page }: { page: string }) {
  const f = FOUNDATIONS.find((x) => x.page === page) ?? FOUNDATIONS[0];
  return (
    <div className="space-y-section" data-foundation={f.page}>
      <PageHeading title={f.title} description={f.summary} explain="inline" />
      {f.page === 'colour' ? <Colour /> : f.page === 'type' ? <Type /> : f.page === 'state-and-links' ? <StateAndLinks /> : f.page === 'collapsing' ? <Collapsing /> : <Spacing />}
    </div>
  );
}
