# ReadoutSplit

> A list on the left and the chosen row's readout on the right, so the list stays in view.

Import: `import { ReadoutSplit } from '@iluisa/strata/kit';` · Core component. · Category: Layout and containers.

## When to use it
- Nodes, members or routes, where a row needs a few more facts than its columns.
- Pair it with DataTable selectedKey and arrowKeys, so the readout can be walked.

## Use something else when
- For editing; a form belongs on the thing's page or in a drawer. → `Drawer` ([card](drawer.md))
- For a row's details in a dialog. → `Dialog` ([card](dialog.md))

## Variants
- `selection`: The selected row's key: below `lg`, opening the readout or picking another row scrolls the readout into view (a plain-text `title` stands in when omitted).
- `open`: The readout is shown; the list narrows to make room and is boxed to match the readout card. Closed, the list is a standalone table and runs full bleed.
- `title + status + tag`: The chosen thing's name and state at the head of the readout.
- `actions`: The chosen thing's verbs, after the readout.

## States
- Closed (list at full width)
- Open with a readout
- Open with actions
- Stacked under the list at 390 px

## Do
- Keep the readout to what the row cannot say; the page is one click away.
- Use `arrowKeys` on the table so the readout can be walked.

## Don't
- Open a modal for a row's details; the readout keeps the list in view.
- Put a form in the readout; editing belongs on the thing's page.
- Box the list yourself; the split boxes it while the readout is open and leaves it full bleed otherwise.

## Accessibility
- The readout is a complementary region named by `label` or its title.
- Close is a labelled button ("Close the readout"); focus stays in the list when the row changes.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ReadoutSplit | `children` (required) | `ReactNode` |  | The table, usually a `DataTable` with `selectedKey` and `arrowKeys`. |
| ReadoutSplit | `open` (required) | `boolean` |  | A row is selected. |
| ReadoutSplit | `title` | `ReactNode` |  | The selected row's name: the panel's h3. |
| ReadoutSplit | `status` | `ReactNode` |  | One line under it: "2 of 3 replicas ready · Degraded since 13:58". |
| ReadoutSplit | `tag` | `ReactNode` |  | A `StatusTag` beside the title. |
| ReadoutSplit | `actions` | `ReactNode` |  | The readout's own actions: "Roll back to 2.0.2", "Open". |
| ReadoutSplit | `readout` | `ReactNode` |  | The readout body: a `UnitGrid`, or facts in a `Surface frame="sunken"`. |
| ReadoutSplit | `onClose` | `(() => void)` |  | Clears the selection; draws a Close button. |
| ReadoutSplit | `label` | `string` |  | The readout region's name when there is no title. |
| ReadoutSplit | `className` | `string` | `''` |  |
| ReadoutSplit | `selection` | `string \| null` |  | The selected row's key. Below `lg` the readout sits under the table, so opening it — or picking another row while it is open — scrolls it into view; pass the key so a change of row counts too. |
| ReadoutSplit | `scrollReadout` | `boolean` | `false` | Desktop-only independent body scroll; the selected title and Close stay visible. |

## Example

The code the site runs on its ReadoutSplit page (`#/readout-split`), which has 1 more.

```tsx
import { useState } from 'react';
import {
  Button,
  DataTable,
  KeyValue,
  KeyValues,
  ReadoutSplit,
  StatusTag,
  type StatusState,
} from '@iluisa/strata/kit';

interface Node {
  id: string;
  name: string;
  state: StatusState;
  zone: string;
  gpus: number;
}

const nodes: Node[] = [
  { id: 'n1', name: 'gpu-node-1', state: 'running', zone: 'us-central1-b', gpus: 8 },
  { id: 'n2', name: 'gpu-node-2', state: 'running', zone: 'us-central1-b', gpus: 8 },
  { id: 'n3', name: 'gpu-node-3', state: 'failed', zone: 'us-central1-c', gpus: 8 },
];

export default function AListAndItsReadout() {
  const [picked, setPicked] = useState<string | null>('n3');
  const node = nodes.find((n) => n.id === picked);
  return (
    <ReadoutSplit
      open={!!node}
      selection={picked}
      title={node?.name}
      tag={node && <StatusTag state={node.state} />}
      onClose={() => setPicked(null)}
      readout={
        node && (
          <KeyValues variant="rows">
            <KeyValue label="Zone">{node.zone}</KeyValue>
            <KeyValue label="GPUs">{node.gpus}</KeyValue>
          </KeyValues>
        )
      }
      actions={node && <Button size="sm">Open node</Button>}
    >
      <DataTable
        caption="Nodes"
        rows={nodes}
        rowKey={(n) => n.id}
        selectedKey={picked}
        onRowClick={(n) => setPicked(n.id)}
        arrowKeys
        columns={[
          { key: 'name', header: 'Name', flex: true, render: (n) => n.name },
          {
            key: 'state',
            header: 'State',
            width: '8rem',
            render: (n) => <StatusTag state={n.state} />,
          },
        ]}
      />
    </ReadoutSplit>
  );
}
```
