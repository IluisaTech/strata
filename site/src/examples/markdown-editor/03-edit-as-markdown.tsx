import { useState } from 'react';
import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';

export default function EditAsMarkdown() {
  const [text, setText] = useState('## Release 4.2\n\n| Region | Runs |\n| --- | --- |\n| eu-west | 412 |\n| us-east | 388 |\n\nDetails in the [changelog](https://example.com/changelog).');
  return <MarkdownEditor label="Release notes" value={text} onChange={setText} sourceView />;
}
