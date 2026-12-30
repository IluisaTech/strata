import { CallControls } from '@iluisa/strata/kit';
import { useState } from 'react';

export default function InACall() {
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [left, setLeft] = useState(false);
  if (left) return <p className="text-sm text-ink-muted">You left the call.</p>;
  return (
    <CallControls
      micOn={micOn} onMicChange={setMicOn}
      cameraOn={cameraOn} onCameraChange={setCameraOn}
      sharing={sharing} onShareChange={setSharing}
      onLeave={() => setLeft(true)}
      more={[{ label: 'Start recording', onSelect: () => {} }, { label: 'Copy link', onSelect: () => {} }]}
    />
  );
}
