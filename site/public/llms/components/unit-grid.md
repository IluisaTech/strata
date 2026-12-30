# UnitGrid

> Every node, GPU or slot of a set, each in its state's tone, with a legend that counts them.

Import: `import { UnitGrid } from '@iluisa/strata/kit';` · Core component. · Category: Status.

## When to use it
- The units are few enough to show one by one (up to a few hundred) and which one matters.
- Use size="cell" with labels for a rack or switch group; the strip for a run's nodes.

## Use something else when
- When only the counts matter. → `StatusBar` ([card](status-bar.md))
- For a list of records with names and actions. → `DataTable` ([card](data-table.md))

## Variants
- `size="strip"`: A row of short bars, one per node of a run.
- `size="cell"`: Labelled squares: a rack, a switch group, a node's GPUs.
- `state "empty" | "other"`: A dashed slot (not yet, a spare) and a hatched one (someone else's); neither has a tone.
- `the grid colour rule`: Running and in-progress units are healthy (green), finished ones neutral, transitions violet, warnings amber, failures red; a cell is a tint with a border, a strip a solid fill.
- `words`: This grid's words for a state: `{ running: 'Training' }`.
- `onSelect + selectedId`: Each unit becomes a button; the chosen one has the accent outline.

## States
- All six tones
- Empty and other slots
- Selectable with one chosen
- Strip of 20 at 390 px

## Do
- Draw every unit; a count alone hides which one failed.
- Give units names ("Node 7") so each is read as "Node 7, failed".

## Don't
- Colour a unit from the chart palette; a state is a status tone.
- Use it for more than a few hundred units; summarise with `StatusBar` instead.

## Accessibility
- The grid is a group named with its counts: "Nodes in this run: 17 training, 2 joining, 1 not yet of 20".
- Each unit is an image (or a button with `aria-pressed` when selectable) named with its state.
- The legend repeats the counts for the eye and is hidden from assistive technology.
- No transition under reduced motion.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| UnitGrid | `units` (required) | `Unit[]` |  | One entry per unit, in display order. Each unit's `state` picks its tone; `empty`, `spare` and `other` draw blank cells. |
| UnitGrid | `label` (required) | `string` |  | The group's name: "Nodes in this run". The counts are added to it. |
| UnitGrid | `size` | `'strip' \| 'cell'` | `'strip'` | `strip` (default) draws a row of short bars, such as a run's nodes; `cell` draws labelled squares, such as a rack. |
| UnitGrid | `columns` | `number` |  | Units per row. Default: all of them in a strip up to 24, else 16; 8 cells. |
| UnitGrid | `legend` | `boolean` | `true` | Draws the legend of states and counts under the grid. Defaults to `true`; the counts stay in the grid's accessible name either way. |
| UnitGrid | `words` | `Partial<Record<string, string>>` |  | Better words than the state's for this grid: `{ running: 'Training' }`. |
| UnitGrid | `onSelect` | `((id: string) => void)` |  | Makes each unit a button. |
| UnitGrid | `selectedId` | `string` |  | The `id` of the chosen unit, outlined and pressed. Use it with `onSelect`. |
| UnitGrid | `className` | `string` | `''` |  |

## Taste rules that name it
- T-42 Aim for the instrument look: Aim for dense but calm instrument panels: a run header with a status pill and elapsed time, fact rows, node grids, a step rail, cost tables, and curves with bands and markers. Keep the copy discipline (T-33) and the neutral accent (T-02).

## Example

The code the site runs on its UnitGrid page (`#/unit-grid`), which has 1 more.

```tsx
import { UnitGrid, type Unit } from '@iluisa/strata/kit';

const nodes: Unit[] = Array.from({ length: 20 }, (_, i) => ({
  id: `n${i + 1}`,
  name: `Node ${i + 1}`,
  state: i < 17 ? 'running' : i < 19 ? 'joining' : 'empty',
}));

export default function Strip() {
  return (
    <div className="page-content-read">
      <UnitGrid label="Nodes in this run" units={nodes} words={{ running: 'Training' }} />
    </div>
  );
}
```
