import { CollapsiblePane, KeyValue, KeyValues } from '@iluisa/strata/kit';
import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'page-shell',
    name: 'PageShell',
    category: 'Layout and containers',
    summary: 'One routed screen inside your app\'s one main: a section that holds exactly one h1. StandalonePage is the main of a page drawn without the app frame.',
    usage: {
      when: [
        'Wrap every routed screen in PageShell, with its PageHeading first, inside the one <main> your app renders with the page gutter (Get started step 6).',
        'Give a screen with no visible heading srTitle, so it still has one h1.',
        'Use StandalonePage for sign-in, consent and other pages drawn without the app frame.',
      ],
      whenNot: [
        { text: 'For a section inside a page.', to: 'section' },
        { text: 'For a bordered plane inside a page.', to: 'surface' },
      ],
      useInsteadOf: [
        { name: 'A page with no PageShell or PageHeading', note: 'a hand-laid page top; the app renders main once, and each screen is a PageShell with one h1.' },
      ],
    },
    props: ['PageShell', 'StandalonePage'],
  },
  {
    slug: 'page-heading',
    name: 'PageHeading',
    category: 'Layout and containers',
    summary: 'The one header of a page: its title, one line of description, its meta and its actions.',
    usage: {
      when: [
        'At the top of every page, once.',
        'Put the page\'s one primary action in action; the rest in secondary, which folds into a ⋯ menu when space runs out.',
        'Keep the description to one line; if it needs two, it is content.',
      ],
      whenNot: [
        { text: 'For a heading inside the page.', to: 'section' },
        { text: 'For a menu of actions on a row.', to: 'menu' },
      ],
      useInsteadOf: [
        { name: 'A raw <h1> with classes', note: 'an off-scale page title; the heading level and size come with PageHeading.' },
        { name: 'PageActions on its own', note: 'folded in 0.2.0; PageHeading\'s action and secondary hold a page\'s actions.' },
      ],
    },
    props: ['PageHeading', 'PageActions'],
  },
  {
    slug: 'section',
    name: 'Section',
    category: 'Layout and containers',
    summary: 'A titled part of a page: heading, count, status and actions over its content. The level comes from where it sits; weight is how loud it is.',
    usage: {
      when: [
        'Every titled part of a page. Nest one inside another and the heading goes one level deeper.',
        'weight="group" inside a box, weight="legend" for a quiet label over a few facts; a group of fields is a FormSection.',
        'Pass state: loading keeps the real title; empty, error and denied replace the content.',
      ],
      whenNot: [
        { text: 'For a titled box.', to: 'surface' },
        { text: 'For the page\'s own title.', to: 'page-heading' },
        { text: 'For a part that opens and closes.', to: 'section-disclosure' },
      ],
      useInsteadOf: [
        { name: 'SectionTitle', note: 'folded in 0.2.0; action → actions.' },
        { name: 'DetailSection', note: 'folded in 0.2.0; ruled keeps the rule.' },
        { name: 'Raw <h2>/<h3> with classes', note: '`count` in `@iluisa/strata/rails` counts a raw heading.' },
      ],
    },
    props: ['Section'],
  },
  {
    slug: 'surface',
    name: 'Surface',
    category: 'Layout and containers',
    summary: 'A box: no frame, bordered or sunken, optionally titled, optionally the whole box as the target.',
    usage: {
      when: [
        'A bordered group on a page, a readout well (sunken), or a chromeless group (none).',
        'A card that opens something: onClick or href, with selected for the chosen one.',
        'flush when the content is a table, a chart or a map.',
      ],
      whenNot: [
        { text: 'For a titled part of a page with no box.', to: 'section' },
        { text: 'For records as rows.', to: 'list' },
      ],
      useInsteadOf: [
        { name: 'Card', note: 'folded in 0.2.0: frame="none".' },
        { name: 'Panel', note: 'folded in 0.2.0: title, status (was tag), actions.' },
        { name: 'Well', note: 'folded in 0.2.0: frame="sunken".' },
        { name: 'SectionCard', note: 'folded in 0.2.0; the icon goes (one header idiom).' },
        { name: 'ChartCard', note: 'folded in 0.2.0; the expand view is the caller\'s Dialog.' },
        { name: 'ClickableCard', note: 'folded in 0.2.0: onClick, selected, density.' },
        { name: 'ResourceCard', note: 'folded in 0.2.0: href, title, status.' },
        { name: 'rounded-lg border border-edge bg-panel', note: '`count` in `@iluisa/strata/rails` counts a hand-rolled box.' },
      ],
    },
    props: ['Surface'],
  },
  {
    slug: 'section-title',
    deprecated: { use: 'Section', to: 'section' },
    name: 'SectionTitle',
    category: 'Layout and containers',
    summary: 'The heading of a section inside a page, with an optional description and one action; DetailSection wraps it with its body.',
    usage: {
      when: [
        'Every section of a page: a 14px heading, at most one action, then the content.',
        'Use Section when the section has a body, so the landmark, spacing and heading level come with it.',
      ],
      whenNot: [
        { text: 'For the page\'s own title.', to: 'page-heading' },
        { text: 'For optional content that starts closed.', to: 'section-disclosure' },
        { text: 'For an instrument in its own bordered plane.', to: 'surface' },
        { text: 'For a group of fields in a form, use FormSection.', to: 'field' },
      ],
      useInsteadOf: [
        { name: 'Panel plain (as a heading)', note: 'a plane is not a heading; use Section.' },
        { name: 'The SectionCard heading', note: 'folded in 0.2.0; Section draws the heading.' },
        { name: 'Raw <h2>/<h3> with classes', note: 'the heading level and size come with Section.' },
        { name: 'Card (with a heading)', note: 'folded in 0.2.0; use Section.' },
      ],
    },
    props: ['SectionTitle', 'DetailSection'],
    note: 'Section replaces both names: SectionTitle is Section with a title and actions; DetailSection is Section ruled.',
  },
  {
    slug: 'panel',
    deprecated: { use: 'Surface', to: 'surface' },
    name: 'Panel',
    category: 'Layout and containers',
    summary: 'A bordered plane for an instrument: a run or a figure with its own controls, its readouts in a Well.',
    usage: {
      when: [
        'A live run, a figure with its controls, or a readout that needs its own plane.',
        'Put a status line under the title (status) and the state beside it (tag).',
        'Put readouts inside a Well.',
      ],
      whenNot: [
        { text: 'For a list of records; a top-level table is already boxed.', to: 'data-table' },
        { text: 'For a section of a detail or settings page.', to: 'section' },
        { text: 'For one headline figure.', to: 'stat-tile' },
        { text: 'For a card a person clicks to open or choose.', to: 'surface' },
        { text: 'Never use plain to make a heading.', to: 'section' },
      ],
      useInsteadOf: [
        { name: 'SectionCard', note: 'folded in 0.2.0; Surface with a title draws it.' },
        { name: 'ChartCard', note: 'folded in 0.2.0; a Surface with the chart inside.' },
        { name: 'Card', note: 'folded in 0.2.0; Surface frame="none", or Section when it has a heading.' },
        { name: 'rounded-lg border border-edge bg-panel', note: 'a hand-rolled box; the rails flag it (T-15).' },
      ],
    },
    props: ['Panel', 'Well'],
    note: 'Surface replaces this frame: Surface title=… status=… actions=… for Panel, frame="sunken" for Well.',
  },
  {
    slug: 'clickable-card',
    deprecated: { use: 'Surface onClick', to: 'surface' },
    name: 'ClickableCard',
    category: 'Layout and containers',
    summary: 'A card or row the whole of which is one press: open a destination or choose an option.',
    usage: {
      when: [
        'A choice whose facts need more than a label (a plan, a template).',
        'A short set of destinations a person opens.',
        'Use density="row" in a dense list; selected marks the chosen one.',
      ],
      whenNot: [
        { text: 'For a choice in a form that is only a label.', to: 'segmented-control' },
        { text: 'For a list of records with columns.', to: 'data-table' },
        { text: 'For a plane holding controls of its own.', to: 'surface' },
      ],
      useInsteadOf: [
        { name: 'ResourceCard', note: 'a destination card with its own anatomy (3 uses); one destination-card job.' },
        { name: 'StageCard', note: '0 product uses; same job.' },
        { name: 'AddCard', note: '1 use; an "Add" card is a ClickableCard with a label, or a Button.' },
      ],
    },
    props: ['ClickableCard'],
  },
  {
    slug: 'readout-split',
    name: 'ReadoutSplit',
    category: 'Layout and containers',
    summary: 'A list on the left and the chosen row\'s readout on the right, so the list stays in view.',
    usage: {
      when: [
        'Nodes, members or routes, where a row needs a few more facts than its columns.',
        'Pair it with DataTable selectedKey and arrowKeys, so the readout can be walked.',
      ],
      whenNot: [
        { text: 'For editing; a form belongs on the thing\'s page or in a drawer.', to: 'drawer' },
        { text: 'For a row\'s details in a dialog.', to: 'dialog' },
      ],
      useInsteadOf: [],
    },
    props: ['ReadoutSplit'],
  },
  {
    slug: 'collapsible-pane',
    name: 'CollapsiblePane',
    category: 'Layout and containers',
    summary: 'A pane of details docked beside the content while its container has room, and a button opening it in a drawer when it does not.',
    usage: {
      when: [
        'A run\'s or a service\'s facts beside its log or page, that the content can do without on a narrow screen.',
        'It folds by its own container\'s width, so it works the same in a split, a dialog or a full page.',
        'Give it persistKey when a person hides the pane and expects it hidden on the next visit.',
        'Use PaneSheet alone for a pane that is always a button.',
      ],
      whenNot: [
        { text: 'For a pane the person resizes; SplitPane has a separator and folds with collapseBelow.', to: 'split-pane' },
        { text: 'For a list and the chosen row\'s readout.', to: 'readout-split' },
        { text: 'For a form or a task over the page.', to: 'drawer' },
      ],
      useInsteadOf: [],
    },
    props: ['CollapsiblePane', 'PaneSheet'],
    preview: () => (
      <div className="h-28">
        <CollapsiblePane label="Details" pane={<KeyValues variant="rows"><KeyValue label="Run">4812</KeyValue></KeyValues>}>
          <p className="p-2 font-mono text-xs text-ink-muted">step 2/400 loss 2.871</p>
        </CollapsiblePane>
      </div>
    ),
  },
  {
    slug: 'split-pane',
    name: 'SplitPane',
    category: 'Layout and containers',
    summary: 'Content and a side pane with a separator the person drags or moves with the arrow keys.',
    usage: {
      when: [
        'Two working views side by side, such as a chat and its preview, where the person chooses the split.',
        'Give it storageKey so the chosen width holds on the next visit.',
        'Set collapseBelow, with paneLabel, so the side pane becomes a button opening a drawer in a narrow container.',
      ],
      whenNot: [
        { text: 'For details beside content at a fixed width.', to: 'collapsible-pane' },
        { text: 'For a list and the chosen row\'s readout.', to: 'readout-split' },
      ],
      useInsteadOf: [],
    },
    props: ['SplitPane'],
  },
  {
    slug: 'disclosure',
    name: 'Disclosure',
    category: 'Layout and containers',
    summary: 'The paragraph behind a page\'s one sentence, one click away and closed by default.',
    usage: {
      when: [
        'An explanation of a limit or a mechanism that only some readers want.',
        'Word the summary as what is inside ("How billing is counted"), in sentence case.',
        'Use heading when the summary heads a section.',
      ],
      whenNot: [
        { text: 'For a whole section that folds, with a title and a count.', to: 'section-disclosure' },
        { text: 'For a sentence everyone must read; say it in a Callout.', to: 'callout' },
      ],
      useInsteadOf: [
        { name: '<details><summary>…</summary></details>', note: 'a raw details with the platform triangle; Disclosure draws the kit chevron and the quiet label.' },
      ],
    },
    props: ['Disclosure'],
  },
  {
    slug: 'section-disclosure',
    name: 'SectionDisclosure',
    category: 'Layout and containers',
    summary: 'Optional detail behind a titled toggle; closed content is unmounted, so its reads start when it opens.',
    usage: {
      when: [
        'Diagnostics, history or occasional management, after the task and its next action.',
        'Title it with what is inside: "Build diagnostics", "Advanced settings".',
        'Use DisclosureToggle for content you place yourself ("2 more settings").',
      ],
      whenNot: [
        { text: 'Never hide required inputs or a known failure inside it.', to: 'callout' },
        { text: 'For views of one object.', to: 'tabs' },
        { text: 'For the paragraph behind a page\'s one sentence, with no section around it.', to: 'disclosure' },
      ],
      useInsteadOf: [
        { name: 'DisclosureToggle', note: 'the same toggle without the section; shown above.' },
        { name: 'DisclosureChevron', note: 'the chevron alone, for a <summary> nothing else can serve.' },
        { name: 'A hand-built toggle with a trailing "⌄"', note: 'reads as a dropdown next to selects.' },
      ],
    },
    props: ['SectionDisclosure', 'DisclosureToggle'],
  },
  {
    slug: 'app-frame',
    name: 'AppFrame',
    category: 'Layout and containers',
    summary: 'Another app shown inside this one, sandboxed, with only the permissions its owner approved.',
    usage: {
      when: [
        'Showing an app a person or team published, or a plugin\'s panel, inside a page of yours.',
        'Pass the address whole from the server; only https addresses are shown.',
        'Set KitConfig.frames once: the frames-only domain for third-party content and your own frame hosts for content="platform". Unset, it shows a disabled state instead of a frame.',
        'Use placement="inline" for a box in a page and the default fill for a whole pane.',
      ],
      whenNot: [
        { text: 'For a link to another app; a link opens it in its own tab.' },
      ],
      useInsteadOf: [
        { name: '<iframe>', note: 'a bare frame gets every permission the page has; AppFrame sandboxes it, names it and shows a reason when it cannot be shown.' },
      ],
    },
    props: ['AppFrame'],
  },
  {
    slug: 'slot',
    name: 'Slot',
    category: 'Layout and containers',
    summary: 'A named element whose text, link, image, option, visibility or order can be edited or A/B/N tested without a release; the children are the default.',
    usage: {
      when: [
        'Copy, a link, an image or a layout on a site that people will edit or test: a hero title, a call to action, the order of plans.',
        'kind="choice" with SlotOption to test whole layouts; kind="order" with SlotSection to test an order.',
      ],
      whenNot: [
        { text: 'For values that differ per signed-in user; that is app data, not a slot.' },
      ],
      useInsteadOf: [],
    },
    props: ['Slot', 'SlotOption', 'SlotSection', 'SlotProvider'],
  },
  {
    slug: 'page-blocks',
    name: 'Page blocks',
    category: 'Layout and containers',
    summary: 'Render a page and its shared parts from a registered set of blocks.',
    usage: {
      when: ['Use a page region for content unique to the route and a part for shared navigation.'],
      whenNot: [{ text: 'For a single editable value.', to: 'slot' }],
      useInsteadOf: [],
    },
    props: [],
  },
];
