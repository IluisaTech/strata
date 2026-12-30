# CommandBlock

> A command (or a DNS record) to run elsewhere, with Copy, an optional download and a note.

Import: `import { CommandBlock } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A step the person does outside the product: a CLI login, a kubectl apply, a DNS record to add.
- label says where to run it; note says what happens next.
- When Copy belongs elsewhere on the page, set copy={false} and draw a `CopyButton` there.
- In a tight layout, copy="corner" puts one Copy glyph inside the block instead of a row below; wrap="words" keeps a long URL whole.

## Use something else when
- For an ID on its own. → `IdMeta` ([card](id-meta.md))
- For output to read, not a command to run. → `LogView` ([card](log-view.md))

## It replaces
- Local `<pre>` with a copy button: wrapping, the ID rule (allowId) and copy feedback are CommandBlock.

## Variants
- `command`: A command, multi-line allowed, with Copy.
- `copy="corner"`: Copy as one glyph button inside the block's top-right corner, in the dark pane's own tones, instead of a row below: for a tight layout. Name it with `copyWhat` ("Copy the clone URL"); `download` and `note` still sit on the row below.
- `wrap="words"`: Wrap at spaces only: a long token (a URL, a flag value) stays whole and the block scrolls sideways.
- `record`: A DNS record: type, name and value, each with Copy.
- `download`: A file beside Copy: text saved as the file (`text`, with its `type`), a link (`href`) or a fetch (`onClick`).
- `note`: One muted line: how long it works, where to run it.

## States
- Command
- Copy in the corner
- Command with Download and a note
- DNS record
- Copied
- Copy failed

## Do
- Say where to run it in `label`.
- Use the server's text exactly; never assemble a command in the page.

## Don't
- Put secrets in a command that stays on screen; hand them over once.
- Truncate a command; it wraps.

## Accessibility
- The command is focusable so it can be selected by keyboard.
- Copy says "Copied" to assistive technology; a failure says to select and copy.
- The corner Copy is named "<copyLabel> <copyWhat>" (default "Copy the command"); its glyph is 7.5:1 on the dark pane and its focus ring is the pane's foreground.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CommandBlock | `wrap` | `boolean \| 'words'` | `true` | Long lines wrap by default, anywhere. `'words'` wraps only at spaces, so a long token (a URL, a flag value) stays whole and scrolls sideways. `false` keeps each line whole (a clone URL must not soft-wrap mid-token, or a triple-click copies a broken line); the block scrolls sideways instead. |
| CommandBlock | `allowId` | `boolean` | `false` | The command carries an ID that is the point of it (a git remote), so the kit's rails checks do not flag it as a raw ID shown as text. Default `false`. |
| CommandBlock | `copy` | `boolean \| 'corner'` | `'corner'` | `'corner'` (default): one glyph button inside the block's top-right corner, in the dark pane's own tones. `true`: a Copy button on the row below. `false`: no Copy button here (the page draws a `CopyButton` elsewhere). |
| CommandBlock | `copyWhat` | `string` |  | What is copied, for assistive technology: the corner button is named "<copyLabel> <copyWhat>". Default `'the command'`; left out when `copyLabel` already says what ("Copy script"). |
| CommandBlock | `command` | `string` |  | The command, as the server rendered it. Multi-line is fine. |
| CommandBlock | `record` | `DnsRecord` |  | A DNS record instead of a command. |
| CommandBlock | `label` | `ReactNode` |  | What to do with it: "Run this where kubectl reaches the cluster". |
| CommandBlock | `copyLabel` | `string` |  | The Copy button's visible label. Default `'Copy command'`; in the corner, its name, default `'Copy the command'`. |
| CommandBlock | `download` | `{ label: string; href?: string \| undefined; filename?: string \| undefined; onClick?: (() => void) \| undefined; text?: string \| undefined; type?: string \| und…` |  | A file to download beside Copy: a join file, a manifest. `text` saves that text as `filename`, typed `type` (default `text/plain`); `href` is a link to the file; `onClick` fetches it. |
| CommandBlock | `note` | `ReactNode` |  | One muted line after the buttons: "The join file works once, for 1 hour." |
| CommandBlock | `className` | `string` | `''` |  |

## Example

The code the site runs on its CommandBlock page (`#/command-block`), which has 4 more.

```tsx
import { CommandBlock } from '@iluisa/strata/kit';

export default function Command() {
  return (
    <CommandBlock
      label="Run this on the cluster's control node"
      command="curl -sSL https://get.example.com/agent | sh -s -- --join tok_3f9a…"
      note="The token works once and expires in 1 hour."
    />
  );
}
```
