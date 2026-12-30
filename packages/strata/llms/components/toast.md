# Toast

> A passing acknowledgement, bottom end on a desktop by default, at most three, the newest in front: success and info leave after six seconds, a failure stays.

Import: `import { useNotice, pushToast, ToastRegion, Toast, ToastList } from '@iluisa/strata/kit';` · Core component. · Category: Feedback and states.

## When to use it
- Something already happened: "Saved", "Token revoked", with an Undo where it can be undone.
- Raise it with `useNotice()` (`success`, `info`, `failure`) or `pushToast`; mount one `ToastRegion` at the app root.
- `ToastRegion` sits bottom end on a desktop (bottom right in a left-to-right page), inset by the page gutter, where it covers nothing a person is working on; on a list page it is the placement to use. `placement` takes six places, top or bottom at the start, centre or end, mirrored in a right-to-left page; set the app's once with `KitConfig.toastPlacement`. A top placement lies over the page's content and is for pages whose top band is empty under the heading: it sits under the heading row and below any row you mark `data-toast-avoid`. On a phone the stack stays at the top, away from a form's submit.
- The newest toast is in front and the older ones tuck behind it; a pointer or focus on the stack spreads them out and holds their timers. Swipe one towards its edge to dismiss it.
- For work the person starts and can leave running, `useNotice().promise` shows one toast with a spinner and turns it into the success or the failure in the same place.
- The `useNotice()` table below lists what it returns: `success` and `info` leave after six seconds; `failure` takes the thrown value and stays.

## Use something else when
- For a question or a form. → `Dialog` ([card](dialog.md))
- For a failure the page already shows in place. → `StateMessage` ([card](state-message.md))

## It replaces
- A hand-rolled toast container or notice hook: raise toasts with `useNotice()` or `pushToast` and mount one `ToastRegion`.

## Variants
- `kind="success" | "info" | "neutral"`: Leaves after six seconds; a neutral toast replaces the last one.
- `kind="failure"`: Stays until dismissed, with the evidence behind Details; said assertively.
- `kind="loading" (useNotice().promise, promiseToast)`: One toast for one piece of work: a spinner while it runs, then its success or failure in the same place.
- `placement="top-start" … "bottom-end"`: Top or bottom, at the start, centre or end; logical, so a right-to-left page mirrors it. `bottom-right` and `top-right` are the old names. A phone keeps the top.
- `action / also / undo`: One link out, a second link, or a reversal.
- `detail`: A quieter second line.

## States
- one line
- card (detail, facts or two actions)
- tucked
- spread (hover or focus)
- swiping
- leaving
- reduced motion

## Do
- Use it for something that already happened, or for work the person started and can leave running (`promise`).
- Raise a failure with `useNotice().failure(error)` so its sentence is the error contract's.
- Pick one placement for the app (`KitConfig.toastPlacement`); a top placement only where the band under the heading is empty.
- Mark fixed bottom UI (a chat composer, a sticky action bar) with `data-toast-avoid-bottom`: a bottom stack rises above it instead of covering it.

## Don't
- Put a question or a form in a toast.
- Repeat a failure that the page already shows inline.
- Give one page its own placement: the stack moving around the app is harder to notice.

## Accessibility
- Two hidden live lines say the newest toast once: polite (`role="status"`) for most kinds, assertive (`role="alert"`) for a failure. The stack itself is not live.
- Escape on a toast dismisses it; Dismiss is a named button. Swiping is a shortcut, never the only way.
- Timers stop while a pointer or focus is on the stack or the window is hidden, and start again in full (WCAG 2.2.1).
- While a modal is open the toast region is inert like the rest of the page: a toast raised then is said through the kit's announcer, and its Dismiss is reachable once the modal closes.

## Functions
- `useNotice(): NoticeApi`: Toasts from a component: success, info, failure (the thrown value), promise (one toast for a piece of work), clear (its own).
- `pushToast(toast: Omit<ToastData, "id">): number`: Raises a toast from anywhere (outside a component too) and returns its id, for `dismissToast(id)`. In a component, `useNotice()` is the shorter way. Needs a `ToastRegion` mounted once.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| useNotice() | `success` | `(message: string, extra?: Pick<ToastData, 'action' \| 'undo' \| 'detail' \| 'undoLabel' \| 'key'> \| undefined) => number` |  | Succeeded. Leaves after six seconds. Returns the toast's id, for `dismissToast(id)`. |
| useNotice() | `info` | `(message: string, extra?: Pick<ToastData, 'action' \| 'detail' \| 'key'> \| undefined) => number` |  | Neutral progress or state. Leaves after six seconds. Returns the toast's id. |
| useNotice() | `failure` | `(error: unknown, opts?: { fallback?: string \| undefined; } \| undefined) => number` |  | Failed. Takes the thrown value; stays, with the evidence behind Details. Returns the toast's id. Claims the value (`claimAnnouncement`), so a surface that checks the claim does not announce it again, and ties the toast to it (`resolveFailureToast(error)` takes it down on recovery). |
| useNotice() | `promise` | `<T>(promise: Promise<T>, messages: ToastPromiseMessages<T>) => number` |  | One toast for one piece of work: `loading` while the promise runs, then success (leaves on the timer) or failure (stays, with the app's facts behind Details), in the same place. Returns the toast's id; the promise is not changed, so `await` it as before. |
| useNotice() | `clear` | `() => void` |  | Dismisses the toasts this hook raised. |
| pushToast() | `kind` (required) | `'success' \| 'info' \| 'neutral' \| 'loading' \| 'failure'` |  | `success`, `info` and `neutral` leave after six seconds; `failure` and `loading` stay. |
| pushToast() | `message` (required) | `string` |  | The sentence. |
| pushToast() | `action` | `{ label: string; href: string; }` |  | One link out of the toast (app-relative; the caller validates it). |
| pushToast() | `address` | `{ url: string; shown: string; }` |  | An address on another origin, with Copy ("your app is live"). Opens in a new tab, never followed in the app. The caller validates it. |
| pushToast() | `undo` | `(() => Promise<unknown>)` |  | Reverses a completed mutation through its existing API. |
| pushToast() | `detail` | `string` |  | A second, quieter line under the sentence. |
| pushToast() | `facts` | `ErrorFacts` |  | Evidence behind the Details disclosure. Failures only. |
| pushToast() | `also` | `{ label: string; href: string; }` |  | A second link beside it. |
| pushToast() | `undoLabel` | `string` |  | The reversal's name when "Undo" says less than the act ("Restore"). |
| pushToast() | `sticky` | `boolean` |  | Stays until dismissed, on the page it arrived on: following its link dismisses it, and `settleStickyToasts` (a `ToastRegion` given `pathname`) ends the stickiness on the next navigation. |
| pushToast() | `onFollow` | `(() => void)` |  | Called when one of the toast's links is followed (the notification it announced is then read). |
| pushToast() | `key` | `string` |  | One subject, one toast: a toast with the same key replaces the earlier one. |
| ToastRegion | `className` | `string` | `''` |  |
| ToastRegion | `placement` | `'top-start' \| 'top-center' \| 'top-end' \| 'bottom-start' \| 'bottom-center' \| 'bottom-end' \| 'bottom-right' \| 'top-right'` |  | Where the stack sits on a desktop. Defaults to the app's `KitConfig.toastPlacement`, else `'bottom-end'`. A top placement sits below the heading and any `data-toast-avoid` row. `'bottom-right'` and `'top-right'` are the old names of `'bottom-end'` and `'top-end'`. Written out (it is `ToastPlacement`) so the props table lists every value. |
| ToastRegion | `pathname` | `string` |  | The page's path, from your router (`useLocation().pathname`). When it changes, a sticky toast stops being sticky, and one whose link pointed here goes (`settleStickyToasts`). Absent, sticky toasts stay until dismissed. |
| Toast | `toast` (required) | `ToastData` |  | The toast to draw, as raised with `useNotice()` or `pushToast` (its kind, message, detail and actions). |
| Toast | `onDismiss` | `(() => void)` |  | What Dismiss does. Defaults to removing the toast from the app's stack (`dismissToast`); pass it for a toast you hold yourself. |
| Toast | `ghost` | `boolean` | `false` | Draws an inert copy, for a toast that is leaving: its Undo is disabled and it carries no `data-toast-id` or `data-kind`. Off by default. |
| ToastList | `toasts` (required) | `ToastData[]` |  | The toasts to draw, newest first (`useToasts()` gives the live stack). |
| ToastList | `live` | `boolean` | `true` | `true` (the default): a new toast is read, through a live line that holds the newest toast only (polite, or assertive for a failure). `false` for a stack drawn as a picture or a static example, which must not announce itself when the page loads. |
| ToastList | `onDismiss` | `((id: number) => void)` |  | What a toast's Dismiss (and Escape on it) does, for a list you hold yourself. Defaults to `dismissToast`. |
| ToastList | `className` | `string` | `''` |  |
| ToastList | `style` | `CSSProperties` |  | Inline style for the stack's element, for a host that positions it. |
| ToastList | `regionRef` | `Ref<HTMLDivElement>` |  | The stack's element, for a host that measures it. |
| ToastList | `stack` | `'top' \| 'bottom'` |  | The edge the stack is pinned to, for a host that pins it (`ToastRegion` does): the toasts overlap, the newest in front and nearest that edge, the older ones tucked behind it, and spread out under a pointer or focus. Absent, they are a plain column (a docs example, a page's own list). |
| ToastList | `swipe` | `'start' \| 'end' \| 'up' \| 'down'` |  | The direction a swipe dismisses in (`ToastRegion`: towards its edge). Absent, no swipe. |

## Taste rules that name it
- T-18 Errors show the thrown value; no browser dialogs: Pass the caught value to `ErrorState` / `StateMessage kind="error"`. The trace id is on the error. A message literal is never the error. Never call `alert()`, `confirm()` or `prompt()` (see TASTE.md).

## Example

The code the site runs on its Toast page (`#/toast`), which has 2 more.

```tsx
import { Button, useNotice } from '@iluisa/strata/kit';

// The app root mounts one ToastRegion (Get started, step 5); any component
// under it raises toasts with useNotice.
export default function RunActions() {
  const notice = useNotice();
  return (
    <div className="flex gap-2">
      <Button onClick={() => notice.success('Token revoked', { undo: async () => {} })}>
        Success
      </Button>
      <Button onClick={() => notice.info('Queued behind 2 runs')}>Info</Button>
      <Button onClick={() => notice.failure(new Error('The deploy could not start.'))}>
        Failure
      </Button>
    </div>
  );
}
```
