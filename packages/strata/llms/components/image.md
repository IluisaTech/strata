# Image

> A picture from this app's own media: a fixed shape while it loads, a dark version, a caption.

Import: `import { Image } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Any picture in content: a diagram in a guide, a screenshot, a cover.
- Give width and height, or a ratio, so the page does not move as it loads.
- Give darkSrc and tone="diagram" for a drawing with its own dark version.
- Write alt as what the picture shows; mark a picture that adds nothing decorative.

## Use something else when
- For a person or an agent. → `Avatar` ([card](avatar.md))
- For a picture inside written content; Markdown draws it with Image. → `Markdown` ([card](markdown.md))

## It replaces
- `<img>`: an img from any address can track viewers and shifts the page as it loads; Image takes only this origin's media and keeps its shape.

## Variants
- `Image width height`: Default. A screenshot or a diagram whose size is known: the box takes its shape, so nothing below it moves.
- `Image ratio`: The size is unknown: `1:1`, `4:3`, `3:2` or `16:9` (the default when nothing is given).
- `Image fit="cover" position`: A photo or a card image that may be cropped; `contain` (default) never crops a screenshot.
- `Image decorative alt=""`: A picture that adds nothing a reader needs; it collapses when it fails.
- `Image caption`: A figure with a caption under it. The caption adds to the alt, never repeats it.
- `Image enlarge`: A picture worth seeing large: a button, "Enlarge: {alt}", opening it in a dialog.
- `Image tone="diagram" darkSrc`: A transparent diagram: a light plate behind it in dark mode, or its dark version when there is one.
- `Image priority`: The one picture above the fold: loads first.

## States
- Loading (nothing for a second, then the plate)
- Loaded
- Failed ("Picture unavailable: {alt}")
- Failed, decorative (collapsed)
- Dark (darkSrc, or the diagram plate)
- Enlarged (dialog)

## Do
- Describe what the picture shows that the text beside it does not.
- Give `width` and `height`, or a `ratio`, so the page does not move.
- Serve every picture from this app's origin; bring a third-party one through your media path.

## Don't
- Start an alt with "Image of" or use the file name.
- Repeat the alt in the caption.
- Point `src` at another origin: its host learns who is looking.

## Accessibility
- `alt` is required; `alt=""` only with `decorative` (the `strata/image-alt` rail checks the pair).
- A failed picture says "Picture unavailable" and its alt in the box, so a sighted reader learns what is missing.
- With `enlarge` it is one button named "Enlarge: {alt}"; Enter or Space opens the dialog, Escape closes it, and focus returns to the button.
- The plate keeps a hairline in forced colours; reduced motion turns off the fade-in.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Image | `src` (required) | `string` |  | A path on this origin, a media-proxy address, `data:image/…` or `blob:`. |
| Image | `alt` (required) | `string` |  | What the picture shows. `''` only with `decorative`. |
| Image | `decorative` | `boolean` | `false` | Marks `alt=""` as meant: the picture adds nothing a reader needs. |
| Image | `width` | `number` |  | The picture's own width in px; with `height`, its shape. |
| Image | `height` | `number` |  | The picture's own height in px. |
| Image | `ratio` | `ImageRatio` |  | The box's shape when the size is unknown. Default 16:9; `auto` lets the picture set it (it may shift). |
| Image | `fit` | `'contain' \| 'cover'` | `'contain'` | `contain` (default: a screenshot is never cropped) or `cover` (photos, cards). |
| Image | `position` | `string` |  | `object-position`, such as `top` for a tall screenshot. |
| Image | `srcSet` | `string` |  | Candidate sources, as the `<img>` attribute. |
| Image | `sizes` | `string` |  | Slot widths for `srcSet`. Default `auto` while lazy. |
| Image | `loading` | `'lazy' \| 'eager'` | `'lazy'` | Default `lazy`. |
| Image | `priority` | `boolean` | `false` | The one picture above the fold: eager, `fetchpriority="high"`. |
| Image | `darkSrc` | `string` |  | Drawn instead in the kit's dark theme. |
| Image | `tone` | `'photo' \| 'diagram'` | `'photo'` | `photo` (default) or `diagram` (a light plate behind it in dark mode). |
| Image | `caption` | `ReactNode` |  | A caption under it; the root becomes a `figure`. Never the alt again. |
| Image | `inline` | `boolean` | `false` | Phrasing content only (inside a paragraph, as Markdown puts a picture): a captioned picture is a `span role="figure"` named by its caption instead of a `figure`, which a `p` cannot hold. |
| Image | `enlarge` | `boolean` | `false` | A button that opens it large in a dialog. |
| Image | `frame` | `boolean` | `true` | The sunken plate and hairline. Default `true`. |
| Image | `onError` | `((e: Event) => void)` |  | Called once when the picture cannot be drawn. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-52 Every picture says what it shows: A picture is an `Image` with `alt` that says what it shows. An empty alt is only for a picture marked `decorative`, and a decorative picture has an empty alt. The alt is not a file name and does not start "Image of"; a caption adds to it, never repeats it. A picture loads from this app's origin.

## Example

The code the site runs on its Image page (`#/image`), which has 1 more.

```tsx
import { Image } from '@iluisa/strata/kit';

export default function ADiagramInBothThemes() {
  return (
    <div className="page-content-read">
      <Image
        src="media/pipeline.svg"
        darkSrc="media/pipeline-dark.svg"
        alt="A push starts a build and test run; a passing run publishes."
        width={640}
        height={200}
        tone="diagram"
        caption="What happens after a push."
      />
    </div>
  );
}
```
