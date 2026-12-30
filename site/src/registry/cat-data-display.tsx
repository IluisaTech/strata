import { Markdown } from '@iluisa/strata/kit/markdown';
import { GeoMap, worldBasemap } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';
import type { ComponentEntry } from './types';

/** The overview tile's map: three places on the world basemap. */
const TILE_SITES = [
  { name: 'Lisbon: healthy', lat: 38.72, lon: -9.14, state: 'healthy' },
  { name: 'Paris: degraded', lat: 48.86, lon: 2.35, state: 'degraded' },
  { name: 'Warsaw: down', lat: 52.23, lon: 21.01, state: 'failed' },
];

export const entries: ComponentEntry[] = [
  {
    slug: 'data-table',
    name: 'DataTable',
    category: 'Data display',
    summary: 'Records in rows and columns: sort, select, open, with loading, empty and error built in.',
    usage: {
      when: [
        'A set of records a person compares across the same fields: services, invoices, runs.',
        'Lead each row with NameCell (the name, then one muted line); put states in a StatusTag column.',
        'Let a row open its record (onRowClick); mark the open one with selectedKey.',
        'Pass state (loading, empty, error) to the table itself, so the frame stays put while the data changes; give empty the next step, or an empty-filtered message when a filter emptied it.',
        'Put row actions in a last ghost Menu column, and a Pager under a long list.',
      ],
      whenNot: [
        { text: 'For facts about one record.', to: 'key-values' },
        { text: 'For the few records that need someone now.', to: 'list' },
        { text: 'For records as cards a person picks from.', to: 'surface' },
      ],
      useInsteadOf: [
        { name: 'Hand-built <table> markup', note: 'sorting, every state and row focus come with DataTable.' },
        { name: 'TableFrame', note: 'folded in 0.2.0.' },
        { name: 'loading ? <Skeleton/> : <DataTable/>', note: 'pass state; the table draws its header and placeholder rows (codemod-states).' },
      ],
    },
    props: ['DataTable', 'Column', 'NameCell', 'formatUsd'],
  },
  {
    slug: 'data-grid',
    name: 'DataGrid',
    category: 'Data display',
    summary: 'A sheet of cells over a whole dataset: drawn a window at a time, edited in place, saved together.',
    usage: {
      when: [
        'Rows a person reads and edits cell by cell: a dataset, a table, a synced mailbox.',
        'Edits stage until one Save; pass onSave and return which rows saved, conflicted or failed. Conflicted rows stay staged.',
        'Give every read-only column, or the whole grid, its reason (readOnly), so an edit attempt says why.',
        'Pass views and the view handlers for saved filters; filterMode="server" when the rows are a server page.',
      ],
      whenNot: [
        { text: 'For records a person opens, sorts and picks from, not edits.', to: 'data-table' },
        { text: 'For facts about one record.', to: 'key-values' },
      ],
      useInsteadOf: [
        { name: 'A spreadsheet library on a canvas', note: 'cells here are DOM, so screen readers, find in page and browser zoom work.' },
        { name: 'DataTable with inputs in its cells', note: 'one tab stop per input and no staged save; DataGrid has one tab stop and the edit bar.' },
      ],
    },
    props: ['DataGrid'],
  },
  {
    slug: 'list',
    name: 'List',
    category: 'Data display',
    summary: 'Records as rows with one action each. Presets fill the lead for attention, checks, diffs and feeds; it groups, reorders and draws its own states.',
    usage: {
      when: [
        'Scanning down one column and acting on one row: what needs you, checks, a plan, activity.',
        'Pick the preset for the lead; give every row at most one action.',
        'Pass state for loading, empty, error and denied; it draws them in its own frame.',
      ],
      whenNot: [
        { text: 'For comparing records across fields.', to: 'data-table' },
        { text: 'For one record\'s facts.', to: 'key-values' },
      ],
      useInsteadOf: [
        { name: 'AttentionList', note: 'folded in 0.2.0: preset="attention".' },
        { name: 'CheckList', note: 'folded in 0.2.0: preset="checks" (state → check, detail → meta).' },
        { name: 'DiffRows', note: 'folded in 0.2.0: preset="diff".' },
        { name: 'ReorderList', note: 'folded in 0.2.0: reorderable onReorder.' },
        { name: 'OfferList', note: 'folded in 0.2.0: facts in meta, the pick in action.' },
        { name: 'Local inbox and feed rows', note: 'preset="feed" and grouped.' },
      ],
    },
    props: ['List'],
  },
  {
    slug: 'key-values',
    name: 'KeyValues',
    category: 'Data display',
    summary: 'Facts about one thing, each a label and a value.',
    usage: {
      when: [
        'The details of one record: region, owner, created, an ID.',
        'variant="grid" (two to four columns) for a short set of facts at the top of a page; variant="rows" for a longer list read top to bottom; variant="sentence" for a few facts in one line.',
        'KeyValue span="full" for a long value that takes the row.',
        'Pass state: loading keeps the labels and draws bars for the values.',
        'A value can be a StatusTag, an IdMeta or a link; keep it to one line where you can.',
      ],
      whenNot: [
        { text: 'For many records compared across the same fields.', to: 'data-table' },
        { text: 'For a headline figure.', to: 'stat-tile' },
        { text: 'For two or three facts in one line under a name.', to: 'dot-facts' },
        { text: 'For a fact a person sets; that is a form.', to: 'field' },
      ],
      useInsteadOf: [
        { name: 'DetailGrid', note: 'folded in 0.2.0. The facts move to KeyValues and the columns to the page grid.' },
        { name: 'DetailGridFull', note: 'folded in 0.2.0: KeyValue span="full".' },
        { name: 'SentenceRows / Term', note: 'folded in 0.2.0: variant="sentence".' },
      ],
    },
    props: ['KeyValues', 'KeyValue', 'ActorLine'],
  },
  {
    slug: 'attention-list',
    deprecated: { use: 'List preset="attention"', to: 'list' },
    name: 'AttentionList',
    category: 'Data display',
    summary: 'The records that need someone now, each with its state, why, and the one action that fixes it.',
    usage: {
      when: [
        'A "Needs you" block: failed runs, expiring keys, a degraded service.',
        'Give each item the action that resolves it; a fix that takes one call can run in place (onClick returns a promise).',
        'Folded into List: use List preset="attention".',
      ],
      whenNot: [
        { text: 'For every record, not just those that need someone.', to: 'data-table' },
        { text: 'For one message about the whole page.', to: 'callout' },
        { text: 'For checks that gate a step.', to: 'list' },
        { text: 'When nothing needs anyone, say so with an empty state.', to: 'state-message' },
      ],
      useInsteadOf: [
        { name: 'Hand-rolled inbox / feed lists', note: 'a local list of records with a state and an action is a List with preset="attention".' },
      ],
    },
    props: ['AttentionList'],
  },
  {
    slug: 'check-list',
    deprecated: { use: 'List preset="checks"', to: 'list' },
    name: 'CheckList',
    category: 'Data display',
    summary: 'Checks that gate a step, each passed, failed, waived, checking or waiting.',
    usage: {
      when: [
        'Pre-run or pre-publish checks, read before the person goes on.',
        'Say why a failed check failed (detail); show a waived one as waived, not passed.',
        'OfferList is in the same family; it stays out of this index (no uses yet).',
      ],
      whenNot: [
        { text: 'For a sequence of steps the person moves through.', to: 'stepper' },
        { text: 'For records that need someone, with an action each.', to: 'list' },
        { text: 'For one long task in progress.', to: 'progress' },
      ],
      useInsteadOf: [],
    },
    props: ['CheckList'],
  },
  {
    slug: 'dot-facts',
    name: 'DotFacts',
    category: 'Data display',
    summary: 'Two to five short facts in one line, split by dots.',
    usage: {
      when: [
        'The line under a name: a kind, a region, an age.',
        'Lead with a StatusTag when the state matters most; empty facts drop out, so pass them as they are.',
        'wrap lets the line break inside a narrow card.',
      ],
      whenNot: [
        { text: 'For more facts, or facts that need labels.', to: 'key-values' },
        { text: 'For a kind shown as a tag.', to: 'type-tag' },
      ],
      useInsteadOf: [
        { name: 'Facts joined with " · " by hand', note: 'separators, empty facts and wrapping are handled once in DotFacts.' },
      ],
    },
    props: ['DotFacts'],
  },
  {
    slug: 'id-meta',
    name: 'IdMeta',
    category: 'Data display',
    summary: 'An ID in mono, shortened to fit, with a copy button.',
    usage: {
      when: [
        'An ID a person may need to paste: a resource ID, a commit, a key fingerprint.',
        'wrap for a value that must be read whole before pasting (a DNS record value).',
      ],
      whenNot: [
        { text: 'For a command to run.', to: 'command-block' },
        { text: 'For a name; names are labels, not IDs, and lead the row.', to: 'data-table' },
      ],
      useInsteadOf: [
        { name: 'Local copy-ID buttons', note: 'truncation, mono and the copy confirmation are IdMeta.' },
      ],
    },
    props: ['IdMeta', 'IdLink'],
  },
  {
    slug: 'command-block',
    name: 'CommandBlock',
    category: 'Data display',
    summary: 'A command (or a DNS record) to run elsewhere, with Copy, an optional download and a note.',
    usage: {
      when: [
        'A step the person does outside the product: a CLI login, a kubectl apply, a DNS record to add.',
        'label says where to run it; note says what happens next.',
        'When Copy belongs elsewhere on the page, set copy={false} and draw a `CopyButton` there.',
        'In a tight layout, copy="corner" puts one Copy glyph inside the block instead of a row below; wrap="words" keeps a long URL whole.',
      ],
      whenNot: [
        { text: 'For an ID on its own.', to: 'id-meta' },
        { text: 'For output to read, not a command to run.', to: 'log-view' },
      ],
      useInsteadOf: [
        { name: 'Local <pre> with a copy button', note: 'wrapping, the ID rule (allowId) and copy feedback are CommandBlock.' },
      ],
    },
    props: ['CommandBlock', 'CopyCommandButton'],
  },
  {
    slug: 'log-view',
    name: 'LogView',
    category: 'Data display',
    summary: 'Log lines with time, level and facets to filter by.',
    usage: {
      when: [
        'A run, a build or a pod log, read in order.',
        'Add facets (replica, step) when one log mixes several sources.',
      ],
      whenNot: [
        { text: 'For a command to copy.', to: 'command-block' },
        { text: 'For events as records to sort and open.', to: 'data-table' },
      ],
      useInsteadOf: [],
    },
    props: ['LogView'],
  },
  {
    slug: 'stat-tile',
    name: 'StatTile',
    category: 'Data display',
    summary: 'A headline figure with its label and one line of context.',
    usage: {
      when: [
        'Two to four figures at the top of a page: spend, uptime, open incidents.',
        'Set tone only when the number is a state, and onClick when the tile opens what it counts.',
        'Pass value={null} when it is not measured; never 0 for unknown.',
      ],
      whenNot: [
        { text: 'For a value against a limit.', to: 'meter' },
        { text: 'For a trend, add a sparkline.', to: 'sparkline' },
        { text: 'For labelled facts that are not headline figures.', to: 'key-values' },
      ],
      useInsteadOf: [],
    },
    props: ['StatTile'],
  },
  {
    slug: 'line-chart',
    name: 'LineChart',
    category: 'Data display',
    summary: 'Values over time or over a number line: one or many series, steps, areas, stacks, references and markers.',
    usage: {
      when: [
        'A measure over time (requests, latency, nodes held) or over a linear axis (an eval curve per checkpoint).',
        'curve="step" for counts that jump; area or stacked for parts of a whole; a reference series for a target or limit.',
        'Markers name the moments that explain a change (a deploy, a node lost).',
      ],
      whenNot: [
        { text: 'For totals per day or per category.', to: 'bar-chart' },
        { text: 'For a small trend beside a number.', to: 'sparkline' },
        { text: 'For one current value.', to: 'stat-tile' },
      ],
      useInsteadOf: [
        { name: 'TimeSeriesChart', note: 'LineChart does everything it does; TimeSeriesChart is a thin wrapper kept for existing code.' },
      ],
    },
    props: ['LineChart'],
  },
  {
    slug: 'bar-chart',
    name: 'BarChart',
    category: 'Data display',
    summary: 'Totals per day or per category, stacked or grouped, upright or across.',
    usage: {
      when: [
        'A total per period split by kind: spend by day by service.',
        'layout="grouped" to compare kinds side by side; orientation="horizontal" for ranked categories with long names.',
      ],
      whenNot: [
        { text: 'For a continuous measure over time.', to: 'line-chart' },
        { text: 'For one value against a limit.', to: 'meter' },
        { text: 'For a set counted by state.', to: 'status-bar' },
      ],
      useInsteadOf: [],
    },
    props: ['BarChart'],
  },
  {
    slug: 'sparkline',
    name: 'Sparkline',
    category: 'Data display',
    summary: 'A small trend, inline beside a number or a row label.',
    usage: {
      when: [
        'The shape of a measure where a full chart would crowd: a tile, a table row, a benchmark list.',
        'layout="row" with a lead for a list of measures; last shows the latest value.',
        'LineChart variant="spark" draws the same thing when the trend sits inside a chart layout.',
      ],
      whenNot: [
        { text: 'When the axes and values must be read.', to: 'line-chart' },
        { text: 'For one current figure.', to: 'stat-tile' },
      ],
      useInsteadOf: [],
    },
    props: ['Sparkline'],
  },
  {
    slug: 'timestamp',
    name: 'Timestamp',
    category: 'Data display',
    summary: 'When something happened: "3 min ago", with the exact time and zone on hover and focus.',
    usage: {
      when: [
        'Any time a person reads: a run finished, a key was made, a page was edited.',
        'Use format="date" or "datetime" where the exact day matters more than how long ago.',
        'Use format="elapsed" with since for a duration that is still running.',
      ],
      whenNot: [
        { text: 'For a date a person enters.', to: 'input' },
      ],
      useInsteadOf: [
        { name: '<span title={exact}>{ago}</span>', note: 'a title is not reachable by keyboard or touch; Timestamp shows the exact time on focus too.' },
        { name: '<time> built by hand', note: 'Timestamp writes the machine-readable dateTime and keeps the text current.' },
      ],
    },
    props: ['Timestamp'],
  },
  {
    slug: 'kbd',
    name: 'Kbd',
    category: 'Data display',
    summary: 'A keyboard shortcut drawn as keys (⌘K on a Mac, Ctrl+K elsewhere) and read as words.',
    usage: {
      when: [
        'Next to an action that has a shortcut, or in help text that names one.',
        'Write keys once in the kit notation (mod+k, shift+mod+p, g a); Kbd draws them for the reader\'s platform.',
        'Set decorative when the control already carries the shortcut in aria-keyshortcuts.',
      ],
      whenNot: [
        { text: 'For a shortcut on a menu item; MenuItem draws its own.', to: 'menu' },
      ],
      useInsteadOf: [
        { name: '<kbd>⌘K</kbd>', note: 'a hand-written symbol is wrong on Windows and Linux and reads as "K" aloud; Kbd draws and reads per platform.' },
      ],
    },
    props: ['Kbd'],
  },
  {
    slug: 'shortcut-list',
    name: 'ShortcutList',
    category: 'Data display',
    summary: 'The body of a "Keyboard shortcuts" sheet: groups of shortcuts, each a description and its keys, filterable.',
    usage: {
      when: [
        'Inside a Dialog titled "Keyboard shortcuts", opened from a menu row or shift+?.',
        'With a search field above it, passing what is typed as query.',
      ],
      whenNot: [
        { text: 'For one shortcut beside an action; that is Kbd.', to: 'kbd' },
      ],
      useInsteadOf: [
        { name: 'a table of keys', note: 'ShortcutList groups by place, draws keys per platform, filters and says when nothing matches.' },
      ],
    },
    props: ['ShortcutList'],
  },
  {
    slug: 'label-chip',
    name: 'LabelChip',
    category: 'Data display',
    summary: 'A label a person put on something: a coloured dot and its name on a quiet chip, in nine named colours.',
    usage: {
      when: [
        'For labels people make and colour themselves (a card\'s, a task\'s, a pull request\'s).',
        'LabelChips for a row of them, folding the rest into "+N".',
      ],
      whenNot: [
        { text: 'For a state; that is StatusTag.', to: 'status-tag' },
        { text: 'For a kind of thing; that is TypeTag.', to: 'type-tag' },
      ],
      useInsteadOf: [
        { name: 'a hand-coloured span', note: 'LabelChip keeps the colour on the kit\'s tokens in both themes and in forced colours.' },
      ],
    },
    props: ['LabelChip', 'LabelChips'],
  },
  {
    slug: 'action-row',
    name: 'ActionRow',
    category: 'Data display',
    summary: 'A list row that opens something, with its own small actions beside the target (Open and Unpin), never inside it.',
    usage: {
      when: [
        'A list of pinned, saved or recent items where each row opens and has one or two actions of its own.',
      ],
      whenNot: [
        { text: 'For a row with many actions; give it a row menu.', to: 'menu' },
        { text: 'For a plain list of links or facts.', to: 'list' },
      ],
      useInsteadOf: [
        { name: 'a button inside a clickable card', note: 'nested interactive content; ActionRow keeps the target and its actions as siblings.' },
      ],
    },
    props: ['ActionRow'],
  },
  {
    slug: 'link-row',
    name: 'LinkRow',
    category: 'Data display',
    summary: 'One linked item on one line: icon, title in ink, muted facts, status at the end, a remove button outside the link.',
    usage: {
      when: [
        'A task\'s links, blockers, sub-tasks or due-outs, where each item opens and can be unlinked.',
        'Pass href, onOpen, or both: a plain click opens in place and a modified click follows the address.',
      ],
      whenNot: [
        { text: 'For a row with its own several actions.', to: 'action-row' },
        { text: 'For a mention inside running text.', to: 'markdown-editor' },
      ],
      useInsteadOf: [
        { name: 'a link with a remove button inside it', note: 'nested interactive content; LinkRow keeps remove a sibling of the link.' },
      ],
    },
    props: ['LinkRow'],
  },
  {
    slug: 'avatar',
    name: 'Avatar',
    category: 'Data display',
    summary: 'A person, or an agent acting for a person, as a picture or initials beside their name.',
    usage: {
      when: [
        'Beside a person\'s name: an author, an owner, an assignee, who is in a review.',
        'Use agent with for when an agent acted: the agent\'s mark with the person\'s initials, so every action names both.',
        'Use empty with a label for a slot nobody holds yet ("Unassigned"); AvatarGroup for several people.',
      ],
      whenNot: [
        { text: 'For a list of people with their roles; a List row carries the avatar.', to: 'list' },
      ],
      useInsteadOf: [
        { name: '<div className="rounded-full">{initials}</div>', note: 'a hand-made circle tints by name and has no fallback; Avatar tints by id and falls back to initials.' },
      ],
    },
    props: ['Avatar', 'AvatarGroup'],
  },
  {
    slug: 'image',
    name: 'Image',
    category: 'Data display',
    summary: 'A picture from this app\'s own media: a fixed shape while it loads, a dark version, a caption.',
    usage: {
      when: [
        'Any picture in content: a diagram in a guide, a screenshot, a cover.',
        'Give width and height, or a ratio, so the page does not move as it loads.',
        'Give darkSrc and tone="diagram" for a drawing with its own dark version.',
        'Write alt as what the picture shows; mark a picture that adds nothing decorative.',
      ],
      whenNot: [
        { text: 'For a person or an agent.', to: 'avatar' },
        { text: 'For a picture inside written content; Markdown draws it with Image.', to: 'markdown' },
      ],
      useInsteadOf: [
        { name: '<img>', note: 'an img from any address can track viewers and shifts the page as it loads; Image takes only this origin\'s media and keeps its shape.' },
      ],
    },
    props: ['Image'],
  },
  {
    slug: 'markdown',
    name: 'Markdown',
    category: 'Data display',
    summary: 'Written content in the house type: a README, a description, a comment.',
    usage: {
      when: [
        'Any text people write in Markdown: a README, a pull request description, a comment, a note.',
        'Import it from @iluisa/strata/kit/markdown, which loads only where it is used.',
        'Use density="compact" in a comment or a card.',
        'Pass resolveMention for mentions and resolveImage for pictures; links pass the same safety check as the rest of the kit.',
        'Pass onToggleTask to make task boxes live.',
      ],
      whenNot: [
        { text: 'For a short message about the page; that is a Callout.', to: 'callout' },
      ],
      useInsteadOf: [
        { name: 'react-markdown with your own styles', note: 'its links, pictures and raw HTML are not checked, and its type does not match the page; Markdown does both.' },
        { name: 'dangerouslySetInnerHTML', note: 'it runs whatever the author wrote.' },
      ],
    },
    preview: () => <Markdown density="compact">{'**Billing worker** reads finished runs.\n\n- [x] Staging is green\n- [ ] Notes are written'}</Markdown>,
    props: ['Markdown'],
  },
  {
    slug: 'geo-map',
    name: 'GeoMap',
    category: 'Data display',
    summary: 'Places and areas on a map, reached by keyboard and screen reader through Find and a summary of the view.',
    usage: {
      when: [
        'Setup, three parts (development logs each one missing): import @iluisa/strata/css/geomap.css once; pass workerUrl (with Vite, import workerUrl from maplibre-gl/dist/maplibre-gl-worker.mjs?url); and choose a basemap, worldBasemap(url) or "none". Without the worker or the sheet the map is a blank box.',
        'When where something is matters: sites by state, incidents by region, routes between places.',
        'For areas you hold as shapes (US counties, sales territories) with values in a table of your own: kind "areas" joins them by id, and a county with no row says "No data".',
        'Import it from @iluisa/strata/kit/map; the map engine loads only when a map is shown.',
        'Name every feature with its facts; the name is its button on the map and what Find matches.',
        'The world basemap ships with the package: import @iluisa/strata/assets/basemap-world.pmtiles?url and pass basemap={worldBasemap(url)}; your bundler serves it from your origin. basemap="none" needs nothing served.',
        'No table on screen: Find reaches any feature and says its values, and a hidden summary says what is in view. For a list beside the map, compose a DataTable with selectedKey.',
      ],
      whenNot: [
        { text: 'For a value over time.', to: 'line-chart' },
        { text: 'When place adds nothing; a table reads faster.', to: 'data-table' },
      ],
      useInsteadOf: [
        { name: 'a map library with a hosted tile service', note: 'it sends every viewer\'s position to someone else and reads only by mouse; GeoMap stays on your origin and lists every feature.' },
      ],
    },
    preview: () => (
      <GeoMap
        title="Sites"
        hideTitle
        height="9rem"
        basemap={worldBasemap(worldUrl)}
        workerUrl={workerUrl}
        layers={[{ id: 'sites', kind: 'points', label: 'Sites', data: TILE_SITES, name: (s) => s.name ?? '', state: (s) => s.state }]}
      />
    ),
    props: ['GeoMap'],
  },
  {
    slug: 'event-calendar',
    name: 'EventCalendar',
    category: 'Data display',
    summary: 'Events on a day or week time grid, overlaps side by side and a line at now, or a month grid with "N more".',
    usage: {
      when: [
        'When the question is when things happen: meetings, on-call shifts, bookings, scheduled runs.',
        'Import it from @iluisa/strata/kit/datetime; you own the span, the day and the events, and fetch by onRangeChange.',
        'Pass onEventOpen to open an event and onSlotSelect to start one from an empty slot.',
      ],
      whenNot: [
        { text: 'To pick one date in a form.', to: 'date-input' },
        { text: 'For when several people are busy, without titles.', to: 'free-busy-strip' },
        { text: 'For work spread over weeks.', to: 'timeline-rows' },
      ],
      useInsteadOf: [
        { name: 'a calendar library with its own theme', note: 'it brings its own colours and focus rules and reads empty slots as hundreds of buttons; EventCalendar uses the tokens and gives empty slots one Tab stop.' },
      ],
    },
    props: ['EventCalendar'],
  },
  {
    slug: 'free-busy-strip',
    name: 'FreeBusyStrip',
    category: 'Data display',
    summary: 'When the people in a meeting are busy on one day, the chosen slot outlined and the times everyone is free to pick.',
    usage: {
      when: [
        'Under the time fields of a meeting form, so a pick fills them.',
        'Import it from @iluisa/strata/kit/datetime; freeSlots gives the suggestions, tentative counting as busy.',
      ],
      whenNot: [
        { text: 'For one person\'s day with titles.', to: 'event-calendar' },
      ],
      useInsteadOf: [
        { name: 'a list of everyone\'s events', note: 'it shares more than free/busy should and leaves the reader to find the gap.' },
      ],
    },
    props: ['FreeBusyStrip'],
  },
  {
    slug: 'timeline-rows',
    name: 'TimelineRows',
    category: 'Data display',
    summary: 'A timeline of dated items: a name column, a bar from start to end over the weeks, today marked.',
    usage: {
      when: [
        'A plan over weeks: tasks with start and due dates, releases, migrations.',
        'Import it from @iluisa/strata/kit/datetime; dates are calendar dates (YYYY-MM-DD), never shifted by zone.',
        'Use timelineLayout for the unscheduled items and draw them in a tray beside it.',
      ],
      whenNot: [
        { text: 'For times within a day.', to: 'event-calendar' },
        { text: 'When order matters more than dates; a table reads faster.', to: 'data-table' },
      ],
      useInsteadOf: [
        { name: 'a Gantt library', note: 'it brings drag editing, dependencies and its own theme you mostly do not need; TimelineRows reads the plan on the tokens and says cut edges in words.' },
      ],
    },
    props: ['TimelineRows'],
  },
  {
    slug: 'heat-overlay',
    name: 'HeatOverlay',
    category: 'Data display',
    summary: 'Where people clicked inside an element, drawn over it in one hue, with a table of regions one press away.',
    usage: {
      when: ['Clicks inside a slot or a section, per variant, on an experiment or analytics page.'],
      whenNot: [
        { text: 'For a distribution over time.', to: 'line-chart' },
      ],
      useInsteadOf: [],
    },
    props: ['HeatOverlay'],
  },
  {
    slug: 'effect-interval',
    name: 'EffectInterval',
    category: 'Data display',
    summary: 'A variant\u2019s effect against the control: the estimate, its interval and where it sits against no change, in words and on a line through zero.',
    usage: {
      when: ['An experiment result per variant, stacked on a shared range.'],
      whenNot: [
        { text: 'For one current value.', to: 'stat-tile' },
      ],
      useInsteadOf: [],
    },
    props: ['EffectInterval'],
  },
];
