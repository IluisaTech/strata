import { useState } from 'react';
import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';

export default function WritingNotes() {
  const [text, setText] = useState('## Weekly sync\n\nWe agreed to **ship the billing worker on Friday**.\n\n- Staging is green\n  - One flaky test, owned by Sam\n- Notes go to [the runbook](https://example.com/runbook)\n\n- [x] Book the room\n- [ ] Send the summary\n\n| Owner | Task | Due |\n| --- | --- | --- |\n| Sam | Fix the test | Wed |\n| Ada | Release notes | Thu |');
  return <MarkdownEditor label="Meeting notes" value={text} onChange={setText} />;
}
