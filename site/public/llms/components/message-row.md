# MessageRow

> One message in a conversation: avatar, author, time and body, with a hover toolbar; follow-on messages fold into compact rows.

Import: `import { MessageRow } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A message in a channel, a direct message, a thread or a comment stream.
- Fold a follow-on message from the same author with compact; the author stays in the accessible text.
- Hang reactions, replies or files under the body with footer.
- Keep a message you sent in place while it goes, and after it fails, with state and status ("Not sent" with Retry and Delete).

## Use something else when
- For a log line from a machine; that is a log view. → `LogView` ([card](log-view.md))
- For an activity entry ("Ada merged #12"); a list row carries it. → `List` ([card](list.md))

## It replaces
- `<div className="msg">`{avatar}{name}{text}`</div>`: a hand-made row loses the author on compact rows and has no keyboard path to its tools; MessageRow keeps both.

## Variants
- `MessageRow`: The first message of a run: avatar, author line and body.
- `MessageRow compact`: A follow-on message from the same author within a few minutes: no avatar or author line; the time shows in the gutter on hover and the author stays in the accessible text.
- `MessageRow badge`: A short tag after the name ("AI agent", "Bot", "Guest").
- `MessageRow removed`: A removed message keeps its place with the given sentence ("This message was removed.") instead of the body.
- `MessageRow footer`: Under the body: a `ReactionBar`, a "3 replies" link, attachment chips.
- `MessageRow state`: A message you just wrote: `sending` is dimmed and busy; `failed` is marked and shows `status` ("Not sent" with Retry and Delete) under it. Neither shows the hover toolbar.
- `MessageRow tools`: The actions for one message (react, reply, edit, more), shown on hover, focus or while `active`.

## States
- Default
- Compact (follow-on)
- Hover / focus-within (sunken background, tools shown)
- Active (the thread open or a menu open on it)
- Edited ("(edited)" runs on after the last line)
- Removed
- Sending
- Failed (status with Retry)

## Do
- Fold consecutive messages from one author into compact rows.
- Render the body with `Markdown` and pass it as children.
- Keep the tools to three or four icon buttons with a "More" menu for the rest.

## Don't
- Draw a bubble or a coloured background per author; rows are flat lines.
- Hide the author from a compact row for screen readers; the row carries it visually hidden.
- Put a primary action in the hover toolbar that has no keyboard path.

## Accessibility
- The tools are a `role="toolbar"` named "Message actions" and are reachable by Tab: they show while focus is inside the row.
- A compact row carries the author name as visually hidden text, so each message reads with its author.
- The time is a `Timestamp` with a machine-readable `<time datetime>` and the exact time as its title.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| MessageRow | `author` (required) | `MessageRowAuthor` |  | Who wrote it. |
| MessageRow | `time` (required) | `DateInput` |  | When it was posted. |
| MessageRow | `children` | `ReactNode` |  | The message: usually `<Markdown density="compact">`, or an editor while editing. |
| MessageRow | `badge` | `ReactNode` |  | Beside the name: a short tag such as "AI agent". |
| MessageRow | `meta` | `ReactNode` |  | After the badge, before the time: "for Lee Wong". |
| MessageRow | `compact` | `boolean` | `false` | Folded under the previous message by the same author: no name or avatar, the time in the gutter on hover. |
| MessageRow | `active` | `boolean` | `false` | Highlighted: the message a link or a search hit opened, or the root of the open thread. |
| MessageRow | `removed` | `ReactNode` |  | The message was removed: its place stays with this sentence ("This message was removed."), under the author line unless compact. |
| MessageRow | `edited` | `boolean` | `false` | Writes "(edited)" after the body. |
| MessageRow | `state` | `'sending' \| 'failed'` |  | Where a message you just wrote stands: `sending` draws it dimmed while the server has not answered; `failed` marks it and shows `status` under it. Omitted for a posted message. |
| MessageRow | `status` | `ReactNode` |  | Under a `sending` or `failed` row: "Not sent" with Retry and Delete, or "Sending…". |
| MessageRow | `footer` | `ReactNode` |  | Under the body: files, link cards, a `ReactionBar`, the replies line. |
| MessageRow | `tools` | `ReactNode` |  | The actions toolbar (react, reply, more). Shown on hover, on focus inside the row, and while `active`. |
| MessageRow | `toolsLabel` | `string` | `'Message actions'` | Names the toolbar. Defaults to "Message actions". |
| MessageRow | `messageId` | `string` |  | Stamped as `data-message-id`, so a link can scroll to the row. |
| MessageRow | `now` | `number` |  | Fixes "now" for the time (tests, snapshots). |
| MessageRow | `className` | `string` | `''` |  |

## Example

The code the site runs on its MessageRow page (`#/message-row`).

```tsx
import { Avatar, MessageRow, ReactionBar, ReactionPicker, Button, type ReactionCount } from '@iluisa/strata/kit';
import { Reply } from 'lucide-react';
import { useState } from 'react';

const ADA = { id: 'u-12', name: 'Ada Moss' };
const AGENT = { id: 'a-7', name: 'Release agent' };
/** Your reaction added or taken back (the kit's `toggleReaction` does the same). */
function toggleIn(list: ReactionCount[], emoji: string): ReactionCount[] {
  const mine = list.find((r) => r.emoji === emoji);
  if (!mine) return [...list, { emoji, count: 1, mine: true }];
  return list
    .map((r) => (r.emoji === emoji ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : r))
    .filter((r) => r.count > 0);
}
const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

export default function ARunOfMessages() {
  const [reactions, setReactions] = useState<ReactionCount[]>([{ emoji: '👍', count: 2, who: 'Lee Wong, Ines Ruiz' }]);
  const toggle = (e: string) => setReactions((r) => toggleIn(r, e));
  const tools = (
    <>
      <ReactionPicker onPick={toggle} />
      <Button variant="ghost" size="icon-sm" aria-label="Reply in thread" icon={<Reply aria-hidden className="h-4 w-4" />} />
    </>
  );
  return (
    <div className="-mx-6">
      <MessageRow author={{ name: ADA.name, avatar: <Avatar person={ADA} size="lg" /> }} time={at(12)} tools={tools}
        footer={<ReactionBar reactions={reactions} onToggle={toggle} />}>
        <p>The staging deploy is green. Shipping to production after lunch.</p>
      </MessageRow>
      <MessageRow compact author={{ name: ADA.name }} time={at(11)} tools={tools} edited>
        <p>Release notes are in the doc.</p>
      </MessageRow>
      <MessageRow author={{ name: AGENT.name, avatar: <Avatar agent={AGENT} for={ADA} size="lg" /> }} badge="AI agent" meta="for Ada Moss" time={at(2)} tools={tools}>
        <p>Production rollout finished: 3 of 3 regions healthy.</p>
      </MessageRow>
      <MessageRow author={{ name: 'Lee Wong' }} time={at(1)} removed="This message was removed." />
    </div>
  );
}
```
