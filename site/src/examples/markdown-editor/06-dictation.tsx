import { useRef, useState } from 'react';
import { DictationButton, InsertedSpanChip, micProblemText, useDictation, useDictationShortcut, type DictationTake } from '@iluisa/strata/kit';
import { MarkdownEditor, type MarkdownAnchor, type MarkdownEditorHandle, type MarkdownSpan } from '@iluisa/strata/kit/markdown-editor';

// The gallery has no transcriber: a take comes back as these words after a moment.
const SAID = { raw: 'um so we ship the billing worker on tuesday no wait wednesday', text: 'We ship the billing worker on Wednesday.' };
const transcribe = (_take: DictationTake) => new Promise<typeof SAID>((done) => setTimeout(() => done(SAID), 1200));

export default function Dictation() {
  const [text, setText] = useState('## Weekly sync\n\nPlan: ');
  const editor = useRef<MarkdownEditorHandle>(null);
  const box = useRef<HTMLDivElement>(null);
  const anchor = useRef<MarkdownAnchor | null>(null);
  const unmark = useRef<() => void>(() => undefined);
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState<{ span: MarkdownSpan; raw: string; text: string; refined: boolean } | null>(null);

  const take = useDictation({
    onTake: async (t) => {
      setBusy(true);
      anchor.current && editor.current?.decorate(anchor.current, 'Transcribing…');
      const r = await transcribe(t);
      unmark.current();
      const span = anchor.current && editor.current?.insertAt(anchor.current, r.text);
      setBusy(false);
      take.release();
      if (span) setLanded({ span, raw: r.raw, text: r.text, refined: true });
    },
  });
  const start = () => {
    setLanded(null);
    anchor.current = editor.current?.anchor() ?? null;
    if (anchor.current) unmark.current = editor.current!.decorate(anchor.current, 'Listening…');
    void take.start();
  };
  const cancel = () => { unmark.current(); anchor.current?.release(); take.cancel(); setBusy(false); };
  const listening = take.phase === 'listening' || take.phase === 'requesting';
  useDictationShortcut({ box, busy: listening, onStart: start, onStop: take.stop, onCancel: cancel });

  return (
    <div ref={box}>
      <MarkdownEditor
        ref={editor} label="Meeting notes" value={text} onChange={setText} dictation
        toolbarEnd={(
          <DictationButton
            state={busy ? 'processing' : take.phase === 'stopped' ? 'processing' : take.phase === 'error' ? 'error' : listening ? take.phase as 'listening' | 'requesting' : 'idle'}
            disabledReason={!take.supported ? 'Dictation needs a browser with a microphone, on HTTPS.' : take.others ? 'Dictating in another box.' : undefined}
            level={take.level} elapsed={take.elapsed}
            error={take.problem ? micProblemText(take.problem) : undefined}
            errorActions={[{ label: 'Try again', onSelect: start }]} onDismiss={take.release}
            onStart={start} onStop={take.stop} onCancel={cancel}
          />
        )}
      />
      {landed && (
        <InsertedSpanChip
          refined={landed.refined} rect={() => landed.span.rect()}
          onAsSaid={() => { landed.span.replace(landed.raw); setLanded({ ...landed, refined: false }); }}
          onCleanUp={() => { landed.span.replace(landed.text); setLanded({ ...landed, refined: true }); }}
          onUndo={() => { landed.span.remove(); setLanded(null); }}
          onClose={() => { landed.span.dispose(); setLanded(null); }}
        />
      )}
    </div>
  );
}
