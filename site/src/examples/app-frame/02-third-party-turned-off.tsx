import { AppFrame, KitProvider, useKit } from '@iluisa/strata/kit';

export default function ThirdPartyTurnedOff() {
  // No frames-only domain in KitConfig.frames: third-party content is refused,
  // and the frame says why instead of drawing anything.
  const kit = useKit();
  return (
    <KitProvider value={{ ...kit, frames: {} }}>
      <AppFrame
        src="https://i-0123456789abcdef0123456789abcdef.examplecontent.com/b/1/index.html"
        title="Issue tracker"
        placement="inline"
        height={200}
      />
    </KitProvider>
  );
}
