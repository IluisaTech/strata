import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'LogView',
  components: ['LogView'],
  summary: 'One log reader for run logs, CI logs and app logs: live (follows the tail, Jump to latest) or a range, the first error pinned, level, search (text, `/regex/`, `key:value`) and facet chips. The caller owns the reading; `parseLogText()` turns a streamed text into lines.',
  variants: [
    { name: 'initialFacets', use: 'Chips on at first render (`{ replica: \'web-2\' }`) when the view opens from one replica; read once.' },
    { name: 'live + streaming', use: 'Following a stream; the tag says Live or Reconnecting.' },
    { name: 'modes', use: 'The caller\'s modes as one control: Live · Last hour · Range.' },
    { name: 'facets', use: 'Chips per facet (replica, container) and `key:value` in search.' },
    { name: 'pinned', use: 'Pin a chosen line; `null` pins nothing; omitted pins the first error.' },
    { name: 'limit', use: 'Draw only the last N matching lines.' },
  ],
  states: ['Live and following', 'Scrolled up with Jump to latest', 'A range', 'First error pinned', 'Filtered with no matches', 'Invalid pattern', 'Loading', 'Failed', 'Empty'],
  do: [
    'Pass the server\'s level when it sends one; the words are a fallback.',
    'Keep lines on the log view\'s own dark surface; it is dark in both themes.',
  ],
  dont: [
    'Colour log text with page tones; mark the line in the gutter instead.',
    'Fetch inside it; the page holds the stream or the query.',
  ],
  a11y: [
    'The lines are a `log` region, focusable for keyboard scrolling. In live mode a screen reader hears a polite summary at most every 5 seconds ("3 new lines, 1 error. Latest: …"), so a busy stream does not drown out the page; `announce="lines"` reads every line (a quiet stream) and `announce="off"` reads none. A range announces nothing.',
    'Error and warning lines say so to assistive technology, not only by the gutter mark.',
    'An invalid pattern is an alert under the search box.',
  ],
};
