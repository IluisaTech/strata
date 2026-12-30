import { useState } from 'react';
import { Button, FormActions } from '@iluisa/strata/kit';
import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';

export default function ACommentBox() {
  const [text, setText] = useState('');
  const send = () => setText('');
  return (
    <MarkdownEditor
      label="Comment"
      value={text}
      onChange={setText}
      toolbar={['bold', 'italic', 'code', 'link', 'bullet', 'task']}
      placeholder="Leave a comment"
      rows={3}
      maxLength={2000}
      onSubmit={send}
      footer={<FormActions primary={<Button variant="primary" onClick={send} disabled={!text.trim()} disabledReason="Write a comment first.">Comment</Button>} />}
    />
  );
}
