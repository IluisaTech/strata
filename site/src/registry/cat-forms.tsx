import { Calendar, TimeRangePicker } from '@iluisa/strata/kit/datetime';
import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';
import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'field',
    name: 'Field',
    category: 'Forms',
    summary: 'A label, its control, help and an error, in one block; Input, Textarea and FileInput are the controls, TextField the common pair in one call.',
    usage: {
      when: [
        'Every form control sits in a Field, so its label, help and error line up and are wired to it.',
        'Help says a constraint or a consequence ("Lowercase, 3–63 characters"); concepts go to docs.',
        'Show error only after the person has touched the field or pressed submit.',
        'Use TextField for a plain controlled text input; reach for Field + Input when you need prefix, suffix or native attributes.',
        'Group related fields under a FormSection heading.',
      ],
      whenNot: [
        { text: 'For picking one value from a fixed list.', to: 'select' },
        { text: 'For picking from a long or searchable list.', to: 'search-select' },
        { text: 'For an on/off setting that takes effect at once.', to: 'switch' },
        { text: 'For the form\'s submit and cancel buttons.', to: 'form-actions' },
      ],
      useInsteadOf: [
        { name: '<input className="…">', note: 'a hand-spelled input with its own label markup; Field wires label, help and error (aria-describedby) for you.' },
      ],
    },
    props: ['Field', 'Input', 'TextField', 'Textarea', 'FileInput', 'FormSection'],
  },
  {
    slug: 'input',
    name: 'Input',
    category: 'Forms',
    summary: 'A one-line text or search box in the house style, inside a Field for its label, help and error.',
    usage: {
      when: [
        'Any single line of text: a name, a URL, a search.',
        'Put it in a Field; the Field gives it its label, help and error and wires them to it.',
        'Use prefix for a leading glyph (search) and suffix for a small trailing control (clear).',
      ],
      whenNot: [
        { text: 'For a label, help and error around it; that is the Field.', to: 'field' },
        { text: 'For one value from a short fixed list.', to: 'select' },
        { text: 'For a value from a long or loaded list.', to: 'search-select' },
        { text: 'For a number chosen by feel inside a range.', to: 'slider' },
        { text: 'For a number, with its unit and limits.', to: 'number-input' },
        { text: 'For a date, or a date and time.', to: 'date-input' },
        { text: 'For a period from one date to another.', to: 'date-range-input' },
        { text: 'For a time of day.', to: 'time-input' },
        { text: 'For a time zone.', to: 'time-zone-select' },
      ],
      useInsteadOf: [
        { name: '<input className="…">', note: 'a raw input with its own classes; Input carries the house height, focus, invalid look and adornments.' },
      ],
    },
    props: ['Input'],
  },
  {
    slug: 'select',
    name: 'Select',
    category: 'Forms',
    summary: 'One value from a short, fixed list: the kit\'s own button and list, never the operating system\'s popup, over a real select that submits, resets and validates with the form.',
    usage: {
      when: [
        'Up to about a dozen options that need no search or description.',
        'Put it in a Field for its label; give it aria-label when it stands alone in a toolbar.',
        'Use compact in a toolbar or a table header.',
        'Group options with optgroup; give a placeholder when nothing is chosen yet, and required to ask for a choice.',
      ],
      whenNot: [
        { text: 'For a long list, or options that need searching.', to: 'search-select' },
        { text: 'For two to four views of the same thing, all visible.', to: 'segmented-control' },
        { text: 'For a choice among options that each carry a hint, shown inline.', to: 'listbox' },
      ],
      useInsteadOf: [
        { name: '<select className="…">', note: 'a raw select opens the operating system\'s popup; Select opens the kit\'s list, with the house chevron, focus and compact size (native keeps the platform picker on purpose).' },
      ],
    },
    props: ['Select'],
  },
  {
    slug: 'checkbox',
    name: 'Checkbox',
    category: 'Forms',
    summary: 'A yes/no choice that is saved with the form, or one row of a multi-select list.',
    usage: {
      when: [
        'The choice takes effect when the form is submitted.',
        'Label it as the statement that is true when checked ("Require a review").',
        'Use indeterminate on a select-all box when only some rows are selected.',
      ],
      whenNot: [
        { text: 'For a setting that takes effect the moment it flips.', to: 'switch' },
        { text: 'For one choice out of a few, all visible.', to: 'radio' },
        { text: 'For filter chips above a list.', to: 'toggle-chips' },
      ],
      useInsteadOf: [],
    },
    props: ['Checkbox'],
  },
  {
    slug: 'radio',
    name: 'Radio',
    category: 'Forms',
    summary: 'One choice out of two to five, all visible, each with room for a line of help.',
    usage: {
      when: [
        'The options need a sentence each to be told apart.',
        'Give every Radio in a group the same name and wrap the group in a FormSection, whose title is its legend.',
        'Order the options by how often they are picked, the default first.',
      ],
      whenNot: [
        { text: 'For a short list where the labels say enough.', to: 'select' },
        { text: 'For switching the view of what is on screen.', to: 'segmented-control' },
      ],
      useInsteadOf: [],
    },
    props: ['Radio'],
  },
  {
    slug: 'radio-group',
    name: 'RadioGroup',
    category: 'Forms',
    summary: 'A set of radios named like a field label, with one help line and one error for the whole choice.',
    usage: {
      when: [
        'A choice of two to five inside a section whose heading is already louder than a legend.',
        'Leave each Radio\'s name unset; the group gives them one.',
        'Set error to the sentence that says what to pick ("Pick a recall mode").',
      ],
      whenNot: [
        { text: 'For a choice that is the section\'s whole subject; a FormSection title is its legend.', to: 'radio' },
        { text: 'For a short list where the labels say enough.', to: 'select' },
      ],
      useInsteadOf: [],
    },
    props: ['RadioGroup'],
  },
  {
    slug: 'switch',
    name: 'Switch',
    category: 'Forms',
    summary: 'An on/off setting that takes effect the moment it flips, with no Save button.',
    usage: {
      when: [
        'The change applies at once and can be flipped back.',
        'Label it with the thing that is on ("Sleep when idle"), not with a question.',
        'Use help for the consequence ("Takes effect on the next deploy").',
      ],
      whenNot: [
        { text: 'For a choice saved with the rest of a form.', to: 'checkbox' },
        { text: 'For a change that needs confirmation, use a Button that opens a Dialog.', to: 'dialog' },
      ],
      useInsteadOf: [],
    },
    props: ['Switch'],
  },
  {
    slug: 'setting-row',
    name: 'SettingRow',
    category: 'Forms',
    summary: 'One setting on a settings page: name, help and "Now: value · source" on the left, the control on the right, flush or boxed.',
    usage: {
      when: [
        'A settings page where a value can be inherited; say what is in force now and where it comes from.',
        'SettingRows variant="boxed" for a group in a bordered box; flush beside Switch rows.',
        'Pass a function child and spread the given ids on the control.',
      ],
      whenNot: [
        { text: 'For an on/off setting that applies at once.', to: 'switch' },
      ],
      useInsteadOf: [
        { name: 'a hand-built flex row of label and control', note: 'SettingRow names and describes the control, and stacks by its own width.' },
      ],
    },
    props: ['SettingRow', 'SettingRows'],
  },
  {
    slug: 'slider',
    name: 'Slider',
    category: 'Forms',
    summary: 'A number chosen by feel inside a range, with the exact number, − and + beside it (SliderField); Slider is the track alone.',
    usage: {
      when: [
        'A size or a count where the range matters more than the exact digit: GPUs, replicas, disk.',
        'Use SliderField: it gives the label, the track and an editable number in one element.',
        'Pass steps when only some values are allowed (1, 2, 4, 8); the track spaces them evenly.',
        'Pass unit so assistive technology reads "8 GPUs per node", not "8".',
        'Use variant="compact" only inside a panel that explores a what-if.',
      ],
      whenNot: [
        { text: 'For a number typed exactly, with no sense of range.', to: 'input' },
        { text: 'For one option that needs facts per choice (a GPU type).', to: 'radio' },
      ],
      useInsteadOf: [
        { name: '<input type="range">', note: 'a native range with no number beside it; SliderField pairs the track with the exact value and steps.' },
      ],
    },
    props: ['SliderField', 'Slider', 'OptionCards'],
  },
  {
    slug: 'file-input',
    name: 'FileInput',
    category: 'Forms',
    summary: 'A file handed to the product: one drop well that is the native file input, with a preview of what was chosen.',
    usage: {
      when: [
        'An upload of one file: a logo, a certificate, a key file.',
        'Say the accepted types and size in help ("PNG or SVG, 64 KB or smaller") and pass accept to match.',
        'Pass onClear so the person can remove what they chose.',
        'Pass previewSrc for an image, so the choice is shown, not just named.',
      ],
      whenNot: [
        { text: 'For pasted text such as a JSON document; use a Textarea in a Field.', to: 'field' },
      ],
      useInsteadOf: [
        { name: '<input type="file" hidden> + <button>', note: 'two controls for one action; FileInput is one tab stop, a real file input named by its label.' },
      ],
    },
    props: ['FileInput'],
  },
  {
    slug: 'source-tile',
    name: 'SourceTile',
    category: 'Forms',
    summary: 'One place data can come from, as a tile in the Add data picker; its state says what a pick does next.',
    usage: {
      when: [
        'The first step of adding data or a connection: "From where?", one tile per source.',
        'Give each tile the state for this person: connected, connect, sign in, ask your admin, set up.',
        'Keep a source that is not ready in its place as coming-soon, with its reason.',
      ],
      whenNot: [
        { text: 'For a choice between a few options that change a form (OptionCards).', to: 'slider' },
        { text: 'For a file from this computer only.', to: 'file-input' },
      ],
      useInsteadOf: [
        { name: 'A card with a separate Connect button', note: 'two targets for one choice; the tile is one button and says the next step.' },
      ],
    },
    props: ['SourceTile', 'SourceTileGrid'],
  },
  {
    slug: 'search-select',
    name: 'SearchSelect',
    category: 'Forms',
    summary: 'A searchable picker for one value from a long or loaded list; MultiSearchSelect picks several.',
    usage: {
      when: [
        'More options than fit in a Select, or options loaded from the server.',
        'Show loading while options load and an empty message when the search matches nothing.',
        'Use MultiSearchSelect for people, labels or repositories picked together.',
      ],
      whenNot: [
        { text: 'For a dozen fixed options.', to: 'select' },
        { text: 'For a short list whose options carry a hint or an icon.', to: 'listbox' },
      ],
      useInsteadOf: [],
    },
    props: ['SearchSelect', 'MultiSearchSelect'],
  },
  {
    slug: 'person-filter',
    name: 'PersonFilter',
    category: 'Forms',
    summary: 'A filter chip for one person ("From: anyone") that opens a people search, beside the other filter chips.',
    usage: {
      when: [
        'A search or list filtered by one person: From, Author, Assignee.',
        'Return recent people for an empty text, so most picks need no typing.',
      ],
      whenNot: [
        { text: 'For a person field in a form.', to: 'search-select' },
      ],
      useInsteadOf: [
        { name: 'a full-width SearchSelect in a filter row', note: 'a field reads as a form; the chip reads its state in the row of filters.' },
      ],
    },
    props: ['PersonFilter'],
  },
  {
    slug: 'listbox',
    name: 'Listbox',
    category: 'Forms',
    summary: 'A button that opens a list of options that are more than their labels: a hint, an icon, a disabled reason.',
    usage: {
      when: [
        'An option needs more than its label: a hint that tells options apart (roles, region latency, size), an icon, or a disabled option kept in view.',
        'In a form, inside a Field like any control; the trigger takes the Field\'s label, so no ariaLabel is needed there.',
        'Use compact and quiet in a toolbar or a side panel (a time range, a branch).',
      ],
      whenNot: [
        { text: 'For a value whose options are only labels, in a form or anywhere: Select.', to: 'select' },
        { text: 'For a long list the person searches.', to: 'search-select' },
        { text: 'For actions rather than values.', to: 'menu' },
      ],
      useInsteadOf: [],
    },
    props: ['Listbox'],
  },
  {
    slug: 'toggle-chips',
    name: 'ToggleChips',
    category: 'Forms',
    summary: 'A row of chips that filter a list; several can be on, or exactly one with single.',
    usage: {
      when: [
        'Filtering a list by a small set of values (level, state, owner).',
        'Keep the chips above the list they filter, and the count of matches in view.',
        'Use onAdd when the person can add their own value.',
      ],
      whenNot: [
        { text: 'For switching between views of the same data.', to: 'segmented-control' },
        { text: 'For a yes/no choice saved with a form.', to: 'checkbox' },
      ],
      useInsteadOf: [],
    },
    props: ['ToggleChips'],
  },
  {
    slug: 'number-input',
    name: 'NumberInput',
    category: 'Forms',
    summary: 'A number with its unit and limits, typed or stepped with the arrow keys.',
    usage: {
      when: [
        'A count, a size, a duration, a price or a share a person types.',
        'Give it the unit (duration, bytes, percent, or a word such as cores) so the value is stored in one unit and written in the one a person reads.',
        'Set min and max; a value outside them is brought inside on blur, or kept and explained with commit="validate".',
      ],
      whenNot: [
        { text: 'For a number chosen by feel inside a range.', to: 'slider' },
        { text: 'For text that happens to hold digits (an ID, a port list).', to: 'input' },
      ],
      useInsteadOf: [
        { name: '<Input type="number">', note: 'a native number field steps on the wheel and has no unit; NumberInput carries both.' },
      ],
    },
    props: ['NumberInput'],
  },
  {
    slug: 'date-input',
    name: 'DateInput',
    category: 'Forms',
    summary: 'A date typed by segment or picked from a calendar; the value is an ISO date.',
    usage: {
      when: [
        'Any date a person enters: an expiry, a start, a cut-off.',
        'Put it in a Field. Import it from @iluisa/strata/kit/datetime, which loads only where it is used.',
        'Set minValue and maxValue; a date outside them is kept and explained, never moved.',
      ],
      whenNot: [
        { text: 'For a date a person reads; that is a Timestamp.', to: 'timestamp' },
        { text: 'For a from–to period.', to: 'date-range-input' },
        { text: 'For a page or panel whose job is choosing a day (a schedule, a booking); draw the grid in the page.', to: 'calendar' },
      ],
      useInsteadOf: [
        { name: '<Input type="date">', note: 'the browser\'s field differs in every browser and cannot mark unavailable days; DateInput is the same everywhere.' },
      ],
    },
    props: ['DateInput'],
  },
  {
    slug: 'date-range-input',
    name: 'DateRangeInput',
    category: 'Forms',
    summary: 'A from–to period, typed or picked on two months, with presets; the value is two ISO dates.',
    usage: {
      when: [
        'Any period a person enters: a report range, a billing period, a maintenance window.',
        'Put it in a Field. Import it from @iluisa/strata/kit/datetime.',
        'Use presets="past" for history and "future" for plans; set maxSpan when the period has a limit, and longer presets are disabled with the reason.',
        'Use allowOpenEnd for a period that may run until further notice.',
      ],
      whenNot: [
        { text: 'For a single day.', to: 'date-input' },
        { text: 'For a period a person reads; that is two Timestamps.', to: 'timestamp' },
      ],
      useInsteadOf: [
        { name: 'two DateInputs side by side', note: 'nothing checks the end against the start or limits the span; DateRangeInput does both and says why.' },
      ],
    },
    props: ['DateRangeInput'],
  },
  {
    slug: 'time-input',
    name: 'TimeInput',
    category: 'Forms',
    summary: 'A time of day typed by segment; the value is HH:mm, or HH:mm:ss with seconds.',
    usage: {
      when: [
        'A time of day with no date: a daily backup, office hours, a quiet period.',
        'Put it in a Field. Import it from @iluisa/strata/kit/datetime.',
        'Set hourCycle to match how your people read times; set minValue and maxValue for a window.',
      ],
      whenNot: [
        { text: 'For a moment on a given day; use DateInput with granularity="minute".', to: 'date-input' },
        { text: 'For the zone the time is read in.', to: 'time-zone-select' },
      ],
      useInsteadOf: [
        { name: '<Input type="time">', note: 'the browser\'s field differs in every browser and its hour cycle follows the device, not your app.' },
      ],
    },
    props: ['TimeInput'],
  },
  {
    slug: 'time-zone-select',
    name: 'TimeZoneSelect',
    category: 'Forms',
    summary: 'An IANA time zone, found by city or by offset.',
    usage: {
      when: [
        'Any zone a person picks: a schedule\'s clock, a person\'s home zone, a report\'s day boundary.',
        'Put it in a Field. Import it from @iluisa/strata/kit/datetime.',
        'Store what onChange gives you: the current IANA id. An old stored name is shown as its current one.',
      ],
      whenNot: [
        { text: 'For a time of day.', to: 'time-input' },
      ],
      useInsteadOf: [
        { name: 'a Select with a hand-made zone list', note: 'the list goes stale, misses offsets and old names; TimeZoneSelect reads the runtime\'s own list.' },
      ],
    },
    props: ['TimeZoneSelect'],
  },
  {
    slug: 'calendar',
    name: 'Calendar',
    category: 'Forms',
    summary: 'One month of days to pick one from, drawn in the page; the value is an ISO date.',
    usage: {
      when: [
        'A page or panel whose job is choosing a day: a schedule, a booking, an on-call rota.',
        'Import it from @iluisa/strata/kit/datetime; mark days that cannot be picked with isDateUnavailable.',
      ],
      whenNot: [
        { text: 'For a date in a form; DateInput opens this calendar from its field.', to: 'date-input' },
        { text: 'For a period.', to: 'date-range-input' },
      ],
      useInsteadOf: [
        { name: 'a grid of buttons built by hand', note: 'it misses the arrow keys, the week start of the reader\'s locale and the reason a day is unavailable.' },
      ],
    },
    // The tile shows the first weeks of the month: a whole month is taller than a tile.
    preview: () => <div className="h-40 overflow-hidden"><Calendar value="2026-06-17" onChange={() => {}} firstDayOfWeek="mon" /></div>,
    props: ['Calendar'],
  },
  {
    slug: 'time-range-picker',
    name: 'TimeRangePicker',
    category: 'Forms',
    summary: 'The time window of logs, metrics, traces or analytics: quick ranges, now-6h or exact instants, the zone and auto-refresh.',
    usage: {
      when: [
        'Every time window over minutes to days: logs, metrics, traces, analytics, audit.',
        'Import it from @iluisa/strata/kit/datetime. Keep the value as given in the URL, and call resolveRange each time you fetch.',
        'Use variant="windows" for a small view with a fixed set of windows.',
        'The kit binds no keyboard shortcuts. To give people t then an arrow, bind them in your app to shiftRange and zoomOut and show them with Kbd.',
      ],
      whenNot: [
        { text: 'For a period of whole days in a form.', to: 'date-range-input' },
        { text: 'For a single moment.', to: 'date-input' },
      ],
      useInsteadOf: [
        { name: 'a Select of "Last hour" … "Last 7 days"', note: 'it cannot take exact instants, name the zone or refresh; TimeRangePicker does all three and keeps relative ranges relative.' },
      ],
    },
    preview: () => <TimeRangePicker value={{ from: 'now-1h', to: 'now' }} onChange={() => {}} zone="UTC" />,
    props: ['TimeRangePicker', 'resolveRange', 'shiftRange', 'zoomOut'],
  },
  {
    slug: 'markdown-editor',
    name: 'MarkdownEditor',
    category: 'Forms',
    summary: 'A word processor whose document is Markdown: people write as in Word or Google Docs and never see the syntax; the value is the Markdown text.',
    usage: {
      when: [
        'Any field where people write more than a line and formatting helps: a description, a comment, release notes.',
        'Import it from @iluisa/strata/kit/markdown-editor; the editor engine loads only when one is shown.',
        'Pass a smaller toolbar for a comment, and onSubmit so the shortcut sends it.',
        'Pass onUploadImage where pictures belong; each needs a description before it is saved.',
        'Set maxLength when the backend has one; text over it is kept and marked, never cut.',
        'The value is always Markdown, unedited text kept exactly; sourceView adds an "Edit as Markdown" toggle for people who write it.',
        'Notes people share: pass mentions so "@" finds people, AI agents and dates, and comments for threads on selected words beside the text. Right-click gives the editor\'s menu; Shift+right-click the browser\'s, with spelling.',
      ],
      whenNot: [
        { text: 'For plain text with no formatting; use a Textarea in a Field.', to: 'field' },
        { text: 'For showing what was written.', to: 'markdown' },
      ],
      useInsteadOf: [
        { name: 'a Textarea with Write / Preview tabs', note: 'it has no toolbar or shortcuts, the preview is a mode switch away, and it drifts from how the text is shown.' },
      ],
    },
    preview: () => <MarkdownEditor label="Comment" value="Reads finished runs and writes **one line** per run." onChange={() => {}} toolbar={['bold', 'italic', 'link', 'bullet']} rows={2} />,
    props: ['MarkdownEditor'],
  },
  {
    slug: 'format-bar',
    name: 'FormatBar',
    category: 'Forms',
    summary: 'Format selected words or link them to a page.',
    usage: {
      when: ['Mount a rich text field and pass its editor view to the toolbar.'],
      whenNot: [{ text: 'For a full document editor.', to: 'markdown-editor' }],
      useInsteadOf: [],
    },
    props: ['FormatBar'],
  },
];
