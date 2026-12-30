import { CommandBlock } from '@iluisa/strata/kit';

// Set once, at the root: <KitProvider value={{ ...kit, frames }}> with
//   frames = { sandboxDomain: 'examplecontent.com', platformHosts: ['*.previews.example.com'] }
// appFrameSources(frames) returns the frame sources below; put them in the
// page's Content-Security-Policy so the browser allows exactly these frames.
const SOURCES = ['https://*.examplecontent.com', 'https://*.previews.example.com'];

export default function WhereFramesComeFrom() {
  return (
    <CommandBlock
      label="The page's CSP must allow exactly these frame sources"
      command={`frame-src 'self' ${SOURCES.join(' ')}`}
    />
  );
}
