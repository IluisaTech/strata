# CollapsiblePane

> A pane of details docked beside the content while its container has room, and a button opening it in a drawer when it does not.

Import: `import { CollapsiblePane, PaneSheet } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- A run's or a service's facts beside its log or page, that the content can do without on a narrow screen.
- It folds by its own container's width, so it works the same in a split, a dialog or a full page.
- Give it persistKey when a person hides the pane and expects it hidden on the next visit.
- Use PaneSheet alone for a pane that is always a button.

## Use something else when
- For a pane the person resizes; SplitPane has a separator and folds with collapseBelow. → `SplitPane` ([card](split-pane.md))
- For a list and the chosen row's readout. → `ReadoutSplit` ([card](readout-split.md))
- For a form or a task over the page. → `Drawer` ([card](drawer.md))

## Variants
- `CollapsiblePane side="right"`: Default: details, a preview or properties beside the work.
- `CollapsiblePane side="left"`: An outline or a filter set before the work.
- `CollapsiblePane collapseBelow`: A pane whose content needs more or less room than the 720 px default before it docks.
- `CollapsiblePane persistKey`: Remembers whether the docked pane is shown, per person.
- `PaneSheet`: The folded form on its own: a button that opens a pane in a drawer (what `SplitPane collapseBelow` draws).

## States
- Docked
- Docked and hidden (a button shows it)
- Folded (a button opens a drawer)
- Drawer open

## Do
- Let the container decide: a pane beside an open side panel folds even on a wide window.
- Name the pane as a noun ("Details", "Preview"); the name is the button, the drawer title and the region.
- Use `SplitPane collapseBelow` when the pane must also be resizable.

## Don't
- Fold a pane on the viewport width (`usePhone`, a media query).
- Put the page's primary action only inside the pane.
- Nest a collapsible pane inside another one.

## Accessibility
- Docked, the pane is a region named by its label, with a "Hide <label>" button.
- Hiding moves focus to the button that shows it again; showing moves focus to the hide button.
- Folded, the button opens the kit Drawer: focus moves in, Tab is trapped, Escape closes and focus returns to the button.
- The switch between docked and folded has a 16 px dead band, so a width on the line cannot flicker.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CollapsiblePane | `label` (required) | `string` |  | The pane's name: the button's label, the drawer's title and the docked pane's region name. |
| CollapsiblePane | `pane` (required) | `ReactNode` |  | The pane's content. |
| CollapsiblePane | `children` (required) | `ReactNode` |  | The main content, which keeps the remaining width. |
| CollapsiblePane | `side` | `'left' \| 'right'` | `'right'` | Which edge the pane docks on, and the drawer comes in from. Default `right`. |
| CollapsiblePane | `paneWidth` | `number` | `320` | The docked pane's width in px. Default 320. |
| CollapsiblePane | `collapseBelow` | `number` | `PANE_COLLAPSE_BELOW` | Below this container width (px) the pane is a button and a drawer. Default `PANE_COLLAPSE_BELOW` (720). |
| CollapsiblePane | `persistKey` | `string` |  | Remembers whether the docked pane is shown (through `usePersistedOpen`). |
| CollapsiblePane | `defaultOpen` | `boolean` | `true` | Whether the docked pane starts shown. Default `true`. |
| CollapsiblePane | `className` | `string` | `''` |  |
| PaneSheet | `label` (required) | `string` |  |  |
| PaneSheet | `children` (required) | `ReactNode` |  |  |
| PaneSheet | `side` | `'left' \| 'right'` | `'right'` |  |
| PaneSheet | `open` | `boolean` |  | Controlled open state, so a pane that docks while its drawer is open can carry that over. |
| PaneSheet | `onOpenChange` | `((open: boolean) => void)` |  |  |

## Example

The code the site runs on its CollapsiblePane page (`#/collapsible-pane`), which has 2 more.

```tsx
import { useState } from 'react';
import { Button, CollapsiblePane, KeyValue, KeyValues, SegmentedControl, Surface } from '@iluisa/strata/kit';

type Frame = 'wide' | 'narrow';

const LINES = [
  '12:04:01 pulling image registry.local/train:4.2',
  '12:04:09 image ready (1.8 GB)',
  '12:04:10 scheduling on gpu-node-3',
  '12:04:12 step 1/400 loss 2.913',
  '12:04:18 step 2/400 loss 2.871',
];

export default function ADetailsPaneBesideARunLog() {
  // The pane folds by the width of its own container, not the window: narrow
  // the frame and the pane becomes a "Details" button that opens a drawer.
  const [frame, setFrame] = useState<Frame>('wide');
  return (
    <div className="space-y-4">
      <SegmentedControl
        label="Frame width"
        value={frame}
        onChange={setFrame}
        segments={[
          { value: 'wide', label: '840 px' },
          { value: 'narrow', label: '520 px' },
        ]}
      />
      <div style={{ width: frame === 'wide' ? 840 : 520, maxWidth: '100%', height: 260 }}>
        <Surface className="h-full">
        <CollapsiblePane
          className="h-full"
          label="Details"
          paneWidth={280}
          pane={
            <div className="space-y-3">
              <KeyValues variant="rows">
                <KeyValue label="Run">4812</KeyValue>
                <KeyValue label="Node">gpu-node-3</KeyValue>
                <KeyValue label="Started">12:04:01</KeyValue>
              </KeyValues>
              <Button size="sm" variant="secondary">Copy run id</Button>
            </div>
          }
        >
          <ol aria-label="Run 4812 log" className="space-y-1 font-mono text-xs text-ink-muted">
            {LINES.map((l) => <li key={l}>{l}</li>)}
          </ol>
        </CollapsiblePane>
        </Surface>
      </div>
    </div>
  );
}
```
