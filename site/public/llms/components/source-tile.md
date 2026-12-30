# SourceTile

> One place data can come from, as a tile in the Add data picker; its state says what a pick does next.

Import: `import { SourceTile, SourceTileGrid } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- The first step of adding data or a connection: "From where?", one tile per source.
- Give each tile the state for this person: connected, connect, sign in, ask your admin, set up.
- Keep a source that is not ready in its place as coming-soon, with its reason.

## Use something else when
- For a choice between a few options that change a form (OptionCards). → `Slider` ([card](slider.md))
- For a file from this computer only. → `FileInput` ([card](file-input.md))

## It replaces
- A card with a separate Connect button: two targets for one choice; the tile is one button and says the next step.

## Variants
- `SourceTile state="ready"`: Always available (Upload files, Paste): no state line.
- `SourceTile state="connected"`: The person can pick from it now; statusLabel may name the account.
- `SourceTile state="connect" | "sign-in"`: A pick leads to connecting the source, or to signing in to the org's connection.
- `SourceTile state="ask-admin" | "set-up"`: The org has not trusted the provider: a request to the admin, or the admin's own set-up.
- `SourceTile state="coming-soon"`: Not built yet: keeps its place, says so, does nothing. Never a fake flow.
- `SourceTile selected`: A picker where the tile is chosen before a Next button.
- `SourceTileGrid`: The named group the tiles sit in, as many columns as fit.

## States
- Ready
- Connected
- Connect / Sign in / Ask your admin / Set up (action word with an arrow)
- Coming soon (aria-disabled, dashed)
- Checking (spinner, aria-busy)
- Error (a pick retries)
- Selected
- Hover
- Focus-visible

## Do
- Say the state in words; the connected dot never says it alone.
- Show coming soon for a source that is not built yet, rather than a flow that does nothing.

## Don't
- Explain the source on the tile: one short fact at most, and the docs carry the rest.
- Colour a picked tile with the accent or green: it takes the ink border.

## Accessibility
- Each tile is one button named by its name and its state; the glyph is decorative.
- A coming-soon or checking tile is aria-disabled but still focusable, and its reason is its description.
- A selectable tile carries aria-pressed; the grid is a group named by its question.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SourceTile | `name` (required) | `string` |  | The source, in sentence case ("Outlook mail"). |
| SourceTile | `icon` | `ReactNode` |  | Its glyph or mark (lucide, or `BrandMark`), drawn at 20 px. Decorative. |
| SourceTile | `state` | `SourceTileState` | `'ready'` | Default `ready` (always available, as Upload is). |
| SourceTile | `statusLabel` | `string` |  | Better words for the state, for this tile ("Connected as dana@example.com"). |
| SourceTile | `meta` | `string` |  | One short muted fact under the name ("3 connections"). Not an explanation: the docs carry that. |
| SourceTile | `selected` | `boolean` |  | Marks the picked tile (`aria-pressed`). Leave unset on a tile that opens the next step directly. |
| SourceTile | `onSelect` | `(() => void)` |  | The pick. Not called while `coming-soon` or `checking`. |
| SourceTile | `reason` | `string` |  | Why it cannot be picked, read on focus. `coming-soon` defaults to "Not available yet". |
| SourceTile | `className` | `string` | `''` |  |
| SourceTileGrid | `label` (required) | `string` |  | The group's name ("From where?"), read when focus enters it. |
| SourceTileGrid | `children` (required) | `ReactNode` |  |  |
| SourceTileGrid | `className` | `string` | `''` |  |

## Example

The code the site runs on its SourceTile page (`#/source-tile`), which has 1 more.

```tsx
import { useState } from 'react';
import { Database, FolderOpen, HardDrive, Mail, Plug, Sheet, UploadCloud } from 'lucide-react';
import { SourceTile, SourceTileGrid } from '@iluisa/strata/kit';

/** Add data, step 1: "From where?". Each tile says what a pick does next for this person. */
export default function AddData() {
  const [picked, setPicked] = useState('upload');
  const pick = (id: string) => () => setPicked(id);
  return (
    <SourceTileGrid label="From where?">
      <SourceTile name="Upload files" icon={<UploadCloud />} meta="CSV, Excel, Parquet, JSON" selected={picked === 'upload'} onSelect={pick('upload')} />
      <SourceTile name="OneDrive & SharePoint" icon={<FolderOpen />} state="connected" statusLabel="Connected as dana@example.com" selected={picked === 'onedrive'} onSelect={pick('onedrive')} />
      <SourceTile name="Outlook mail" icon={<Mail />} state="connected" selected={picked === 'outlook'} onSelect={pick('outlook')} />
      <SourceTile name="A connection" icon={<Plug />} state="connect" meta="Postgres, MySQL, S3, REST" selected={picked === 'connection'} onSelect={pick('connection')} />
      <SourceTile name="A table you have" icon={<Database />} meta="3 datasets" selected={picked === 'table'} onSelect={pick('table')} />
      <SourceTile name="Gmail" icon={<Mail />} state="ask-admin" selected={picked === 'gmail'} onSelect={pick('gmail')} />
      <SourceTile name="Google Sheets" icon={<Sheet />} state="sign-in" selected={picked === 'sheets'} onSelect={pick('sheets')} />
      <SourceTile name="Google Drive" icon={<HardDrive />} state="coming-soon" />
    </SourceTileGrid>
  );
}
```
