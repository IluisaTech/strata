import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'CommandBlock',
  components: ['CommandBlock', 'CopyCommandButton'],
  summary: 'A command or a DNS record to copy (connect a cluster, add a domain, a first publish). The text is the server\'s; the block draws it on a dark command surface with Copy (clipboard, then a fallback) and an optional Download.',
  variants: [
    { name: 'copy={false} + CopyCommandButton', use: 'The page puts Copy on its own control row; the block draws the command only. Use `CopyButton variant="text"` there (it folds `CopyCommandButton`), with the same "Copied" announcement.' },
    { name: 'command', use: 'A command, multi-line allowed, with Copy.' },
    { name: 'copy="corner"', use: 'Copy as one glyph button inside the block\'s top-right corner, in the dark pane\'s own tones, instead of a row below: for a tight layout. Name it with `copyWhat` ("Copy the clone URL"); `download` and `note` still sit on the row below.' },
    { name: 'wrap="words"', use: 'Wrap at spaces only: a long token (a URL, a flag value) stays whole and the block scrolls sideways.' },
    { name: 'record', use: 'A DNS record: type, name and value, each with Copy.' },
    { name: 'download', use: 'A file beside Copy: text saved as the file (`text`, with its `type`), a link (`href`) or a fetch (`onClick`).' },
    { name: 'note', use: 'One muted line: how long it works, where to run it.' },
  ],
  states: ['Command', 'Copy in the corner', 'Command with Download and a note', 'DNS record', 'Copied', 'Copy failed'],
  do: [
    'Say where to run it in `label`.',
    'Use the server\'s text exactly; never assemble a command in the page.',
  ],
  dont: [
    'Put secrets in a command that stays on screen; hand them over once.',
    'Truncate a command; it wraps.',
  ],
  a11y: [
    'The command is focusable so it can be selected by keyboard.',
    'Copy says "Copied" to assistive technology; a failure says to select and copy.',
    'The corner Copy is named "<copyLabel> <copyWhat>" (default "Copy the command"); its glyph is 7.5:1 on the dark pane and its focus ring is the pane\'s foreground.',
  ],
};
