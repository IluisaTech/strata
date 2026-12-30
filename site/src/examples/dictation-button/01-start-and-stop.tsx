import { DictationButton, type DictationButtonState } from '@iluisa/strata/kit';
import { useEffect, useState } from 'react';

// `useDictation` drives the state from the microphone; here a timer stands in for it, so no device is opened.
export default function StartAndStop() {
  const [state, setState] = useState<DictationButtonState>('idle');
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (state !== 'listening') return undefined;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [state]);
  useEffect(() => {
    if (state !== 'processing') return undefined;
    const id = window.setTimeout(() => setState('idle'), 1200);
    return () => window.clearTimeout(id);
  }, [state]);
  return (
    <div className="flex items-center gap-3">
      <DictationButton
        state={state}
        elapsed={elapsed}
        level={state === 'listening' ? 0.4 : 0}
        onStart={() => { setElapsed(0); setState('listening'); }}
        onStop={() => setState('processing')}
        onCancel={() => setState('idle')}
      />
      <DictationButton state="idle" onStart={() => {}} onStop={() => {}} onCancel={() => {}} disabledReason="Allow the microphone in the browser to dictate" />
    </div>
  );
}
