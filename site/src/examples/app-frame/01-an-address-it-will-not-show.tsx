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
