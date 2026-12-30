import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'AppFrame',
  components: ['AppFrame'],
  summary: 'Content that is not this app\'s, shown inside it, in a frame that is always sandboxed and never trusted with this page; where frames may come from is configuration, and it fails closed.',
  variants: [
    { name: 'AppFrame (content="third-party")', use: 'Default. A plugin panel or any content from outside the product: only a host on the frames-only domain (KitConfig.frames.sandboxDomain). With no such domain set up, it shows a disabled state.' },
    { name: 'AppFrame content="platform"', use: 'The product\'s own preview and app hosts (KitConfig.frames.platformHosts).' },
    { name: 'AppFrame placement="fill"', use: 'Default. An app that takes the whole pane, such as an app opened in the product.' },
    { name: 'AppFrame placement="inline" height', use: 'An app in a box on a page that has other content.' },
    { name: 'AppFrame allow', use: 'Only for permissions the app\'s owner approved: clipboard-write, fullscreen, camera, microphone, geolocation.' },
  ],
  states: ['Loading (nothing for a second, then "Starting {title}")', 'Loaded', 'Not responding ("{title} isn\'t responding", Reload) after loadTimeoutMs', 'Refused ("This app can\'t be shown here.")', 'Disabled ("{title} can\'t be shown here", with the reason) when frames of that kind are not set up'],
  do: [
    'Pass the address the server gave you, whole.',
    'Name the frame with the app\'s name.',
    'Draw every frame with AppFrame; the T-51 rail flags a raw iframe.',
    'Set KitConfig.frames once, and put appFrameSources(frames) in the page\'s CSP frame-src.',
  ],
  dont: [
    'Build or log the address in the browser: it carries a ticket.',
    'Ask for a looser sandbox: there is no prop for it.',
    'Listen for the frame\'s messages: there is no bridge yet.',
    'Frame third-party content from the product\'s own site or preview hosts: it belongs on the frames-only domain.',
  ],
  a11y: [
    '`title` names the frame; inside it the app keeps its own document, heading and landmarks.',
    'Tab moves into and out of the frame natively.',
    '"Starting {title}", the refusal and the disabled state are status messages; "isn\'t responding" is an alert.',
  ],
  guards: ['AppFrame.test.tsx'],
};
