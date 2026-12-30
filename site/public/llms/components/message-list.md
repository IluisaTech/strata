# MessageList

> A conversation's scrolling timeline: a live log of message rows with day dividers and a "New" pill above the first unread one.

Import: `import { MessageList } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- The timeline of a channel, a direct message or a thread.
- Pass newFrom with the first unread message's key to draw the "New" pill.
- Use prev from the render context to fold compact rows.

## Use something else when
- While the first page loads; draw MessageSkeleton. → `MessageSkeleton` ([card](message-skeleton.md))

## It replaces
- messages.map(…) with hand-made date headers: misses the live log, the separator names and the joined New divider.

## Variants
- `MessageList`: A channel or a direct message: items in time order, oldest first, each drawn by `renderItem`.
- `MessageList newFrom`: The key of the first unread item: a divider with the "New" pill sits above it, joined with the day divider when both fall there.
- `MessageList head / foot`: Above the first item ("Load older messages", the start of the channel) and below the last.
- `renderItem context`: `prev` (to fold compact rows), `newDay` and `isNew` for each item.

## States
- Empty (head only: the start of the conversation)
- Ready (dividers by day)
- Unread (the "New" pill)
- Loading (render `MessageSkeleton` instead)

## Do
- Give it a label naming the conversation ("Messages in #design").
- Fold compact rows with `prev` from the render context, not by comparing indices yourself.
- Move `newFrom` only when the person reads on, so the pill does not jump.

## Don't
- Announce every row as it arrives with your own live region; the log is already polite.
- Colour the "New" divider in the accent; it is ink on the neutral line.
- Draw a divider for every message; one per day change.

## Accessibility
- The container is `role="log"` with `aria-live="polite"`, focusable, so it scrolls by keyboard and new messages are read without interrupting.
- Each divider is a `role="separator"` named with its day (and "New messages" with the pill), with a `<time>` inside.
- `dayLabel(value, now)` gives the same words outside the list.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| MessageList | `items` (required) | `T[]` |  | The messages, oldest first. |
| MessageList | `getKey` (required) | `(item: T) => string` |  | A stable key for a message (its id). |
| MessageList | `getTime` (required) | `(item: T) => DateInput` |  | When a message was posted, for the day dividers. |
| MessageList | `renderItem` (required) | `(item: T, ctx: MessageListContext<T>) => ReactNode` |  | Draws one message. |
| MessageList | `label` (required) | `string` |  | Names the log: "Messages in beta-launch". |
| MessageList | `newFrom` | `string` |  | The key of the first message the reader has not seen: the "New" pill sits above it. Unset, no pill. |
| MessageList | `newLabel` | `string` |  | The pill's text. Defaults to "New". |
| MessageList | `head` | `ReactNode` |  | Above the first message: the start of the conversation, or "Show older messages". |
| MessageList | `foot` | `ReactNode` |  | After the last message (a just-sent message's status, an empty line). |
| MessageList | `onScroll` | `UIEventHandler<HTMLDivElement>` |  |  |
| MessageList | `now` | `number` |  | Fixes "now" for "Today" and "Yesterday" (tests, snapshots). |
| MessageList | `className` | `string` |  |  |
| MessageList | `ref` | `ForwardedRef<HTMLDivElement>` |  |  |

## Example

The code the site runs on its MessageList page (`#/message-list`), which has 1 more.

```tsx
import { Avatar, MessageList, MessageRow } from '@iluisa/strata/kit';

type Msg = { id: string; who: { id: string; name: string }; at: string; text: string };
const ADA = { id: 'u-12', name: 'Ada Moss' };
const LEE = { id: 'u-41', name: 'Lee Wong' };
const ago = (days: number, h: number) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, 5, 0, 0); return d.toISOString(); };

const MESSAGES: Msg[] = [
  { id: 'm1', who: ADA, at: ago(1, 9), text: 'Kicking off the beta checklist.' },
  { id: 'm2', who: ADA, at: ago(1, 9), text: 'Owners are in the doc.' },
  { id: 'm3', who: LEE, at: ago(0, 8), text: 'Load test passed overnight.' },
  { id: 'm4', who: ADA, at: ago(0, 9), text: 'Great. Opening the beta at noon.' },
];

export default function AChannelTimeline() {
  return (
    <div className="-mx-6 flex h-80 flex-col">
      <MessageList
        label="Messages in beta-launch"
        items={MESSAGES}
        getKey={(m) => m.id}
        getTime={(m) => m.at}
        newFrom="m3"
        head={<p className="px-5 pb-2 text-small text-ink-muted">This is the start of #beta-launch.</p>}
        renderItem={(m, { prev, newDay }) => (
          <MessageRow
            messageId={m.id}
            compact={!newDay && prev?.who.id === m.who.id}
            author={{ name: m.who.name, avatar: <Avatar person={m.who} size="lg" /> }}
            time={m.at}
          >
            <p>{m.text}</p>
          </MessageRow>
        )}
      />
    </div>
  );
}
```
