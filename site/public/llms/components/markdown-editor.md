# MarkdownEditor

> A word processor whose document is Markdown: people write as in Word or Google Docs and never see the syntax; the value is the Markdown text.

Import: `import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- Any field where people write more than a line and formatting helps: a description, a comment, release notes.
- Import it from @iluisa/strata/kit/markdown-editor; the editor engine loads only when one is shown.
- Pass a smaller toolbar for a comment, and onSubmit so the shortcut sends it.
- Pass onUploadImage where pictures belong; each needs a description before it is saved.
- Set maxLength when the backend has one; text over it is kept and marked, never cut.
- The value is always Markdown, unedited text kept exactly; sourceView adds an "Edit as Markdown" toggle for people who write it.
- Notes people share: pass mentions so "@" finds people, AI agents and dates, and comments for threads on selected words beside the text. Right-click gives the editor's menu; Shift+right-click the browser's, with spelling.

## Use something else when
- For plain text with no formatting; use a Textarea in a Field. → `Field` ([card](field.md))
- For showing what was written. → `Markdown` ([card](markdown.md))

## It replaces
- a Textarea with Write / Preview tabs: it has no toolbar or shortcuts, the preview is a mode switch away, and it drifts from how the text is shown.

## Variants
- `MarkdownEditor label value onChange`: Default. Notes, a description, a page: the value is the Markdown text.
- `MarkdownEditor onSubmit footer`: A comment box: Mod+Enter submits, and the footer holds the buttons (the primary last).
- `MarkdownEditor onUploadImage`: Pictures from this computer too: Picture's "Upload from this computer…", pasted and dropped files, with progress. It resolves to `{ url, alt? }` (`alt` a suggested description). Each needs a description before it is saved.
- `MarkdownEditor imageOrigins resolveImage`: Pictures by address (Picture, a pasted or dropped address, typed `![words](address)`). Drawn only from this site and the origins listed (strings, or patterns tested on the origin), judged on what would be requested (`resolveImage`'s address, so an app's media proxy works). Anything else is never requested: a quiet box naming its host. `javascript:`, `data:` (but a picture being uploaded), `//host` and addresses with a user name are refused. Size (small, medium, full width) is kept in the address (`#size=small`), a caption in its title.
- `MarkdownEditor variant="document"`: A page that is one document (notes, a plan): no frame, the text in a centred measure (`--strata-md-measure`, 44rem), the outline against the start edge and the comment rail against the end edge (a page gutter, `--page-gutter`, in from each; right to left they swap), the measure centred between them, the toolbar flush and sticky (`--strata-md-sticky-top` under a page header), shown as the page scrolls or the text has focus. Explicit, not guessed from width: a wide description field stays a field.
- `MarkdownEditor onPasteText`: Pasted text read by the app first: return Markdown to insert instead (an app address → `[Plan](iluisa:resource/<id>)`, a chip), or null to paste as usual. Not for Mod+Shift+V, code or read-only. No paste listener on the page.
- `MarkdownEditor renderMention`: The app draws its own chip for a mention in the text (an icon, the current title, a status), the same one it draws outside the editor; null keeps the kit chip. A reference into a resource (`iluisa:resource/<id>#pr=42`) is a chip with `anchor`, written without "@".
- `MarkdownEditor recognizers onRecognizerAction onEntities`: Patterns noticed in the words, never changing them: `recognizers.date` ("Friday", "next Tuesday", "7 Nov" and ISO days, resolved against `recognizeContext.now` in the viewer's zone), `.time`, `.url`, or an app's own (`{ id, label, match: /INC-\d+/, actions, chip }`). A dotted underline; a click, Alt+Enter or the menu key opens the actions, "Turn into chip" (a date mention, `iluisa:date/YYYY-MM-DD`, or linked words) and "Ignore". `onEntities` gets everything found after edits settle (ids stay while the words do); `onRecognizerAction` gets a chosen action. Off while read-only unless `recognizeReadOnly`.
- `MarkdownEditor sourceView`: For people who also write Markdown: an "Edit as Markdown" toggle shows the source in a code editor.
- `MarkdownEditor toolbar={false}`: A small field where autoformat and the shortcuts are enough.
- `MarkdownEditor hideLabel`: A heading right above already names it; the label stays for assistive tech.
- `MarkdownEditor maxLength`: A limit that is counted and announced; text over it is marked, never cut.
- `MarkdownEditor mentions resolveMention`: Notes people share: "@" finds people, AI agents (and groups or resources, by `mentions.kinds`) and dates; the text keeps `iluisa:<kind>/<id>`, `resolveMention` names it when shown.
- `MarkdownEditor comments`: Review: select words, then Comment (or Mod+Alt+M, or right-click › Comment) writes a comment by them. Each thread is a highlight and a card in a rail on the right, level with its words (Word, Google Docs): cards push apart rather than overlap, the active one steps out toward its words, and resolved ones come back with "Show resolved". Below 720px of container the rail folds to a count in the margin that opens each thread, and Comments (N) opens the full list. `commentsView="markers"` keeps the margin at any width; `commentsView="panel"` keeps the full list open. Anchors follow edits and are re-found on load (`onAnchorsChange` keeps them current).
- `MarkdownEditor outline persistKey`: A long document: its headings (levels 1 to 3) in an outline on the left; a press goes to one, and the section being read is marked. Shown by default (`outline="auto"`) with two headings or more and the room; `outline={false}` leaves it out. It can be hidden; `persistKey` remembers that.
- `MarkdownEditor showCount`: A long document: words and characters under the text.
- `MarkdownEditor collab`: Editing with others: `collab={{ doc, awareness, user, whenSynced, status, onPresence }}` binds the text to a shared Yjs document (`yjs`, `y-prosemirror`, `y-protocols`: optional peers, loaded only then). The document is the truth: `value` seeds it once, only if it is still empty after the first exchange (two people opening an empty document write one copy), and `onChange` mirrors it as Markdown when the writing pauses. The others' carets and selections are drawn in kit tints with their names, still ones fade, the outline says who is editing which section, and the toolbar shows "Reconnecting…" or "Offline · edits are kept here". Undo is each person's own. "Edit as Markdown" is off. The kit ships no network provider: connect `y-websocket` (its `WebsocketProvider` gives `awareness`, `status` and `whenSynced` from its `sync` event) or a relay of your own that stores and passes opaque updates (a snapshot is `Y.encodeStateAsUpdate`). `loadCollab()` gives `createLocalCollab()`, an in-memory relay for demos and tests.
- `MarkdownEditor scrollAnchor onViewportChange (follow)`: Follow someone through the text, as in a call where viewers follow the presenter: the presenter's `onViewportChange(anchor, source)` reports the block at the top of the view (at most once an animation frame, only when it changes); viewers pass that `anchor` as `scrollAnchor`, and the block comes to the top without moving their caret or focus (smoothly, a jump under reduced motion; clear of a document's sticky toolbar). The anchor is opaque and the same on every copy of a shared document. On a viewer, `source` is `'program'` while the editor scrolls to `scrollAnchor` and `'user'` for their own wheel, touch, keys or scrollbar: stop following on the first `'user'` ("You're browsing on your own · Back to presenter") and stop passing new anchors. Rich text only. A view-only follower stays `readOnly` and can still scroll.
- `MarkdownEditor contextMenu="native"`: Where the browser's own right-click menu must stay (a page with its own menu). Default `kit`: the editor's menu, the browser's one Shift away.

## States
- Empty, with a placeholder
- Formatted text (headings, lists, a checklist, a table, a quote, code)
- Caret in a link (the link card)
- Link popover (Mod+K)
- Text style menu open
- In a table (Table options)
- Picture uploading
- Picture failed to upload
- Picture waiting for its description
- "Describe this picture"
- "Insert a picture" (by address)
- A picture from a place not allowed (blocked, naming its host)
- A picture with no description (flagged)
- A picture small, medium and full width, with a caption
- Document view (`variant="document"`): at rest, scrolled with the toolbar stuck
- Recognised words (dotted) and their menu
- Markdown the editor can't show (a source chip)
- Edit as Markdown (source view)
- Engine loading (the toolbar is there, its controls waiting with "Loading the editor"; the text area is blank for a second, then a plain text box)
- Engine failed (the plain text box stays)
- Read-only (no toolbar)
- Disabled, with its reason
- Loading (`state="loading"`)
- Error
- Over the limit
- "@" list open (people, AI agents, dates)
- "/" list open
- Right-click menu open
- Comments in the rail (cards level with their words, one active)
- Comments in the rail: the composer open
- Comments in the rail: resolved shown
- Outline (docked)
- Outline in a drawer (a narrow container)
- Comments in the margin: a selection offering Comment
- Comments in the margin: the composer open
- Comments in the margin: a thread open
- Comments panel (highlights and the full list, a draft open)
- An unanchored comment
- Find and replace open
- Keyboard shortcuts (Mod+/)
- Word count (`showCount`)
- With others: their carets and selections, and who is editing in the outline
- With others, offline (the chip in the toolbar)

## Do
- Store the Markdown text: it is what agents write and what repositories hold.
- Give a `label` that says what is written ("Notes", "Comment").
- Pass `onUploadImage` where pictures belong; it must resolve to an address on this site.
- Pass `onSubmit` with the footer's primary, so Mod+Enter does the same.

## Don't
- Use the placeholder as the name: `label` is the name, the placeholder a hint.
- Expect underline: Markdown has none, so the button is shown disabled and says why (Mod+U says it too).
- Expect a table cell to hold a list or several paragraphs: cells hold one line (pasted blocks join with a space).
- Render the value with anything but the kit `Markdown`.
- Store a mention by its name: the text keeps `iluisa:<kind>/<id>` and `resolveMention` names it when shown ("Unknown person" when it is gone).
- Write `value` into a document others are editing: while collaborating the shared document is the truth, and `value` only seeds an empty one.
- Seed a shared document from two different texts: seed from the one stored snapshot, or two copies land.
- Keep comments in the Markdown: they live beside it (`comments.threads`, each with a text anchor), so the stored text stays plain.

## Accessibility
- The writing area is a named, multi-line textbox (`aria-labelledby` the label, `aria-describedby` the help, error, count and the submit shortcut).
- The toolbar is one Tab stop named "<label> formatting" (Alt+F10 from the text); the arrows move, Home and End jump, Escape returns to the text. Each button is named, its tooltip gives the shortcut and `aria-keyshortcuts` announces it; toggles say `aria-pressed`.
- Underline is a disabled button that stays focusable and says why ("Underline isn’t available here. Use bold or italic."); Mod+U announces the same sentence once.
- Tab indents in a list and moves between table cells; Escape then Tab leaves the editor. In a link, Tab moves to the link card (Open, Edit, Remove); Escape returns.
- Checklist boxes are named checkboxes (by their item's text) toggled by click or Mod+Alt+Enter (`aria-keyshortcuts`; Mod+Enter too where there is no submit). The box is not a Tab stop: the caret is in its item. Read-only boxes say `aria-readonly`.
- Table options and the text style are menus (arrows, Escape returns to the trigger). An arrow off a table's first or last row leaves the table.
- A source chip is reached with the arrows (it is selected) and Enter opens it; Backspace or Delete beside it selects it first, and only a second press removes it.
- A picture needs a description (or "Decorative") before it is written; the dialog says so. Until then a note under the editor (in its description) says the picture is not saved.
- The "@" and "/" lists follow the combobox pattern: focus stays in the text, which says `aria-autocomplete="list"`, `aria-controls` the listbox and `aria-activedescendant` its current row; rows are grouped (People, AI agents, Dates; Text, Lists, Insert) and the count of results is said once they settle. An AI agent's mention is marked "AI" and read as "(AI agent)".
- Right-click (and Shift+F10, or the ContextMenu key) opens a kit menu at the pointer or caret; focus returns to the text when it closes. Shift+right-click is always the browser's own menu (spelling suggestions live there), and the menu's first row says so; `contextMenu="native"` leaves every right-click to the browser.
- The comment rail is a named complementary region ("Comments") after the text. Each card is a named article (`aria-current` on the active one); tabbing into one makes it the active thread (its words are marked and scrolled into view), and hovering or focusing either the words or the card marks the other. The composer opens as a card in the rail with the focus in it. Escape in a card puts the focus back in the text at its words. "Show resolved" is a toggle button (`aria-pressed`) with the count.
- The outline is a navigation landmark ("Outline"): its headings are buttons, the section being read says `aria-current="location"`, and a press puts the caret at the heading and the focus in the text. "Hide outline" (`aria-expanded`) hands the focus to the toolbar’s Outline button, and that button hands it back. In a narrow container the Outline button opens it in a drawer (`aria-haspopup="dialog"`). Right to left, the outline and the rail change sides.
- Comments: the commented words are highlighted (and, under forced colours, underlined). Each thread’s margin marker is a button named for its count and words ("2 comments on “quick”") that opens the thread as a named dialog with the focus on Reply; Escape closes it and puts the focus back in the text. The selection’s Comment button and the composer never take the selection away. Mod+Alt+. and Mod+Alt+, open the threads in turn and say which. F6 cycles the toolbar, the outline, the text and the comments (the rail, the full list, or an open thread); Shift+F6 goes back; with nothing else to reach it says how to open a thread. A thread whose words were removed is listed under "Unanchored", never dropped.
- Find and replace is a named search region; its count is a polite live region, and Escape closes it back onto the text.
- Nothing is announced as the caret moves or a format applies (the toolbar's pressed states carry it), but for recognised words: entering them says what they are, their value and that they have actions ("date, Friday 6 November, has actions. Alt+Enter for them."), and each carries the same as `aria-description`. Their menu opens with Alt+Enter, Shift+F10 or the menu key, read-only too. The count is announced at 90 % and 100 % of `maxLength`.
- Editing with others: the others' carets are drawn beside the text and hidden from assistive tech (a caret is not read out mid-sentence); who is where is said in the outline ("Sam is editing", after the heading). The connection chip is a polite status ("Offline · edits are kept here"). Under forced colours carets and selections keep a system-colour line.
- A blocked picture is an image named by its words, the host and why ("Logo: not shown from evil.example. Images from this site are not allowed here."); a picture with no words says "No description" with a Describe button to whoever can edit. A captioned picture is a figure named by its caption. A comment can sit on a picture alone (select it with the arrow keys, then Comment).

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| MarkdownEditor | `label` (required) | `string` |  | Required. Names the editor and its toolbar ("<label> formatting"). |
| MarkdownEditor | `value` (required) | `string` |  | The Markdown. Controlled. |
| MarkdownEditor | `onChange` (required) | `(next: string) => void` |  |  |
| MarkdownEditor | `hideLabel` | `boolean` | `false` |  |
| MarkdownEditor | `description` | `ReactNode` |  |  |
| MarkdownEditor | `sourceView` | `boolean` | `false` | Adds the "Edit as Markdown" toggle (the source, in a code editor). Default false. |
| MarkdownEditor | `mode` | `'source' \| 'rich' \| 'live'` |  | Controlled mode; without it the editor keeps its own (default `rich`). |
| MarkdownEditor | `onModeChange` | `((mode: 'source' \| 'rich') => void)` |  |  |
| MarkdownEditor | `toolbar` | `false \| readonly MarkdownToolbarItem[]` | `MARKDOWN_TOOLBAR` | The toolbar items, or `false` for none. Default `MARKDOWN_TOOLBAR`. |
| MarkdownEditor | `toolbarEnd` | `ReactNode` |  | The app's own controls at the toolbar's end (a `DictationButton`). Drawn while the toolbar is, and on a read-only document too, where the app passes them disabled with `VIEW_ONLY_REASON`. |
| MarkdownEditor | `dictation` | `boolean` | `false` | Lists `Mod+Shift+Space` (dictate) in the shortcuts. The app's `useDictationShortcut` takes the key. |
| MarkdownEditor | `placeholder` | `string` |  |  |
| MarkdownEditor | `onUploadImage` | `RichImageUpload` |  | Uploads a picture: resolves to its address (`{ url, alt? }`; the older `{ src }` still works), which must be a place `imageOrigins` allows; `alt` is offered as its description. `onProgress` (0 to 1) draws how far it has gone. Without it, pictures are added by their address only (Picture, a pasted or dropped address), and pasted or dropped files are ignored. |
| MarkdownEditor | `imageOrigins` | `ImageOrigins` |  | Where pictures may come from, besides this site (always allowed): origins (`https://media.example.com`) or patterns tested against a picture's origin. Default: this site only. A picture from anywhere else, written, pasted, dropped or already in the value, is never requested: it shows as a blocked picture naming its host. `javascript:`, `data:`, `//host` and addresses with a user name or password are refused always. |
| MarkdownEditor | `resolveImage` | `MarkdownImageResolver` |  | Pictures already in the text → the kit `Image` (as the `Markdown` renderer). Without it, an uploaded picture on this site is drawn as is; others show their description. |
| MarkdownEditor | `maxLength` | `number` |  |  |
| MarkdownEditor | `readOnly` | `boolean` | `false` |  |
| MarkdownEditor | `disabled` | `boolean` | `false` |  |
| MarkdownEditor | `disabledReason` | `string` |  |  |
| MarkdownEditor | `error` | `string` |  |  |
| MarkdownEditor | `rows` | `number` | `4` | Lines it shows when empty. Default 4. |
| MarkdownEditor | `maxRows` | `number` | `16` | Lines it grows to before it scrolls. Default 16. |
| MarkdownEditor | `state` | `'ready' \| 'loading'` | `'ready'` |  |
| MarkdownEditor | `onSubmit` | `(() => void)` |  |  |
| MarkdownEditor | `submitOnEnter` | `boolean` | `false` | Enter submits (`onSubmit`) and Shift+Enter starts a new line, as a chat box does (Slack, Google Chat); an input method's Enter while composing stays the input method's. Off by default (Mod+Enter submits). |
| MarkdownEditor | `footer` | `ReactNode` |  |  |
| MarkdownEditor | `className` | `string` | `''` |  |
| MarkdownEditor | `tableStyle` | `TableStyle` |  | How the text's tables draw: the `DataTable` choices (`rules`, `striped`, `density`, `header`), as the `Markdown` renderer's `tableStyle`. |
| MarkdownEditor | `mentions` | `MarkdownMentions` |  | "@" finds people, groups, AI agents and resources here (and offers dates). Without it, "@" is plain text. |
| MarkdownEditor | `resolveMention` | `MarkdownMentionResolver` |  | Mentions in the text → their current names (the `Markdown` renderer's resolver; the comment bodies use it too). |
| MarkdownEditor | `renderMention` | `((ref: MarkdownMentionChip) => ReactNode)` |  | A mention's chip as the app draws it elsewhere (an icon, the current title, a status dot), drawn in place of the kit's chip in the text; `null` or `undefined` keeps the kit's for that one. The chip stays one atom the caret steps over. `ref.anchor` is where inside a resource it points (`pr=42`); `selected` is a selected chip. |
| MarkdownEditor | `onPasteText` | `((text: string) => string \| null \| undefined)` |  | Pasted text, before the editor reads it: Markdown to insert in its place, or `null` to paste as usual. How a pasted app address becomes a chip (`[Plan](iluisa:resource/<id>)`) with no listener on the page. Not called for Mod+Shift+V (paste without formatting), inside code, or while read-only. |
| MarkdownEditor | `slashMenu` | `boolean` |  | The "/" insert menu at a line's start. Default: on where there is a toolbar. |
| MarkdownEditor | `slashItems` | `readonly MarkdownSlashItem[]` |  | The app's own rows in the "/" menu (link a resource, insert a template…), after the kit's. |
| MarkdownEditor | `comments` | `MarkdownComments` |  | Comment threads on the words: highlighted, each with a card beside its words (Word, Google Docs). |
| MarkdownEditor | `recognizers` | `readonly Recognizer[]` |  | Patterns noticed in the words (`recognizers.date`, `.time`, `.url`, or an app's own), marked with a dotted underline and never changed: a click, Alt+Enter or the menu key opens their actions, "Turn into chip" and "Ignore". Never in code. Off while read-only unless `recognizeReadOnly`. Overlaps go to the first listed. |
| MarkdownEditor | `recognizeReadOnly` | `boolean` | `false` | Recognise in a read-only document too (the menu then has only the actions). |
| MarkdownEditor | `recognizeContext` | `Partial<RecognizerContext>` |  | What dates are counted from: `now`, the time zone and the locale (default: this moment, the viewer's). |
| MarkdownEditor | `onEntities` | `((entities: RecognizedEntity[]) => void)` |  | Everything recognised (chips included), after edits settle: ids stay while the words do. Local only. |
| MarkdownEditor | `onRecognizerAction` | `((actionId: string, entity: RecognizedEntity) => void)` |  | An action chosen from a recognised span's menu. |
| MarkdownEditor | `commentsView` | `'rail' \| 'markers' \| 'panel'` | `'rail'` | How comments are shown. `rail` (default): a column on the right under the toolbar, whenever there are comments; each card level with its words, the current one drawn out toward them, resolved ones behind "Show resolved". Narrower than the pane rule (720px of editor) it folds to `markers`. `markers`: the text takes the full width; each thread is a count in the margin that opens it in a popover, and a toolbar "Comments" button opens the list. `panel`: the list is always open beside the text. |
| MarkdownEditor | `outline` | `boolean \| 'auto'` | `'auto'` | The headings outline on the left (level 1 to 3; a press scrolls to one, the section being read is marked). `auto` (default): shown when the text has two headings or more. It can be hidden (remembered with `persistKey`) and folds into a drawer where there is no room. |
| MarkdownEditor | `persistKey` | `string` |  | Remembers, for the person, whether the outline is shown (the kit's persisted state, under `<persistKey>.outline`). |
| MarkdownEditor | `contextMenu` | `'kit' \| 'native'` | `'kit'` | The right-click menu: the kit's (default), or the browser's. Shift+right-click always opens the browser's (spelling is there). |
| MarkdownEditor | `showCount` | `boolean` | `false` | "N words · M characters" under the text (a document's leading "# Title" line is its name, not counted). |
| MarkdownEditor | `autoFocus` | `boolean` | `false` | Focus the text when the editor first mounts (a reply box opened by a button). |
| MarkdownEditor | `variant` | `'field' \| 'document'` | `'field'` | `field` (default): the kit Textarea's box, for a description, a reply, a ticket's body. `document`: a page of its own (Quip, Paper, Google Docs): no box, the text a centred reading measure (`--strata-md-measure`, 44rem), the outline in the start margin and the comments in the end margin, the page scrolling (no `maxRows`), and the toolbar flush and sticky at the top (`--strata-md-sticky-top` under an app’s own bar; `--strata-md-page`, the page’s colour behind it, default `--bg-canvas`), present in every state (disabled with the reason when the page is read-only). |
| MarkdownEditor | `collab` | `MarkdownCollab` |  | Editing with others (Yjs; `yjs`, `y-prosemirror` and `y-protocols` are optional peers, loaded only when this is set). The text binds to `collab.doc`, which is then the truth: `value` seeds it once if it is empty after the first sync (`whenSynced`), and `onChange` becomes its Markdown mirror, sent once the writing pauses (for search, indexing and stored snapshots); a later `value` is not written over it. Undo is each person's own. Others' carets show with their names, the outline says who is in which section, and the toolbar shows "Reconnecting…" or "Offline" from `status`. "Edit as Markdown" is off while collaborating. Fixed per `doc`. |
| MarkdownEditor | `scrollAnchor` | `string` |  | A place in the text from `onViewportChange` on another copy of this document (a viewer following the presenter): each time it changes, that block comes to the top of the view, leaving the caret and the focus alone (smoothly, or a jump under reduced motion). A block not there yet (a shared document still loading) is gone to once it is. Rich text only. |
| MarkdownEditor | `onViewportChange` | `((anchor: string, source: 'user' \| 'program') => void)` |  | The block at the top of the view changed, at most once an animation frame. `anchor` is opaque and the same on every copy of the document (pass it to `scrollAnchor`); `source` is `'user'` for the person's own scrolling and `'program'` for a scroll to `scrollAnchor`. Rich text only. |

## Example

The code the site runs on its MarkdownEditor page (`#/markdown-editor`), which has 5 more.

```tsx
import { useState } from 'react';
import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';

export default function WritingNotes() {
  const [text, setText] = useState('## Weekly sync\n\nWe agreed to **ship the billing worker on Friday**.\n\n- Staging is green\n  - One flaky test, owned by Sam\n- Notes go to [the runbook](https://example.com/runbook)\n\n- [x] Book the room\n- [ ] Send the summary\n\n| Owner | Task | Due |\n| --- | --- | --- |\n| Sam | Fix the test | Wed |\n| Ada | Release notes | Thu |');
  return <MarkdownEditor label="Meeting notes" value={text} onChange={setText} />;
}
```
