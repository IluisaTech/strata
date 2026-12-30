# AppFrame

> Another app shown inside this one, sandboxed, with only the permissions its owner approved.

Import: `import { AppFrame } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- Showing an app a person or team published, or a plugin's panel, inside a page of yours.
- Pass the address whole from the server; only https addresses are shown.
- Set KitConfig.frames once: the frames-only domain for third-party content and your own frame hosts for content="platform". Unset, it shows a disabled state instead of a frame.
- Use placement="inline" for a box in a page and the default fill for a whole pane.

## Use something else when
- For a link to another app; a link opens it in its own tab.

## It replaces
- `<iframe>`: a bare frame gets every permission the page has; AppFrame sandboxes it, names it and shows a reason when it cannot be shown.

## Variants
- `AppFrame (content="third-party")`: Default. A plugin panel or any content from outside the product: only a host on the frames-only domain (KitConfig.frames.sandboxDomain). With no such domain set up, it shows a disabled state.
- `AppFrame content="platform"`: The product's own preview and app hosts (KitConfig.frames.platformHosts).
- `AppFrame placement="fill"`: Default. An app that takes the whole pane, such as an app opened in the product.
- `AppFrame placement="inline" height`: An app in a box on a page that has other content.
- `AppFrame allow`: Only for permissions the app's owner approved: clipboard-write, fullscreen, camera, microphone, geolocation.

## States
- Loading (nothing for a second, then "Starting {title}")
- Loaded
- Not responding ("{title} isn't responding", Reload) after loadTimeoutMs
- Refused ("This app can't be shown here.")
- Disabled ("{title} can't be shown here", with the reason) when frames of that kind are not set up

## Do
- Pass the address the server gave you, whole.
- Name the frame with the app's name.
- Draw every frame with AppFrame; the T-51 rail flags a raw iframe.
- Set KitConfig.frames once, and put appFrameSources(frames) in the page's CSP frame-src.

## Don't
- Build or log the address in the browser: it carries a ticket.
- Ask for a looser sandbox: there is no prop for it.
- Listen for the frame's messages: there is no bridge yet.
- Frame third-party content from the product's own site or preview hosts: it belongs on the frames-only domain.

## Accessibility
- `title` names the frame; inside it the app keeps its own document, heading and landmarks.
- Tab moves into and out of the frame natively.
- "Starting {title}", the refusal and the disabled state are status messages; "isn't responding" is an alert.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| AppFrame | `src` (required) | `string` |  | The app's address, whole from the server (`https:` only). |
| AppFrame | `title` (required) | `string` |  | The app's name: the frame's accessible name and the "Starting" line. |
| AppFrame | `content` | `'third-party' \| 'platform'` | `'third-party'` | `third-party` (default): only the frames-only domain. `platform`: only `frames.platformHosts`. |
| AppFrame | `placement` | `'fill' \| 'inline'` | `'fill'` | `fill` (default) takes the whole pane; `inline` is a box of `height`. |
| AppFrame | `height` | `number` | `480` | Height in px for `inline`. Default 480. |
| AppFrame | `allow` | `readonly AppFramePermission[]` |  | Permissions the app's owner approved. Anything off the short list is dropped; third-party content keeps only `clipboard-write` and `fullscreen`. |
| AppFrame | `hostOrigin` | `string` |  | This page's origin, for the same-site test. Default `window.location.origin`. |
| AppFrame | `loadTimeoutMs` | `number` | `30000` | How long to wait for the page to load before saying it isn't responding, in ms. Default 30000. |
| AppFrame | `onLoad` | `(() => void)` |  | Called when the app's page has loaded. |

## Taste rules that name it
- T-51 Another app is framed only through AppFrame: An `<iframe>` is drawn only by `AppFrame`. It is always sandboxed (and `allow-same-origin` only for another registrable domain), never allows top navigation or modals, sends no referrer, and is named by the app. Its address comes whole from the server. Third-party content comes only from the frames-only domain (`KitConfig.frames.sandboxDomain`), the product's own hosts only with `content="platform"`; unset, nothing is framed.

## Example

The code the site runs on its AppFrame page (`#/app-frame`), which has 2 more.

```tsx
import { AppFrame, KitProvider, useKit } from '@iluisa/strata/kit';

export default function AnAddressItWillNotShow() {
  // Frames are set up, but this address is not https and not on the
  // frames-only domain, so it is refused.
  const kit = useKit();
  return (
    <KitProvider value={{ ...kit, frames: { sandboxDomain: 'examplecontent.com' } }}>
      <AppFrame src="http://status.example.com" title="Status board" placement="inline" height={240} />
    </KitProvider>
  );
}
```
