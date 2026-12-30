import { useState } from 'react';
import { Pager } from '@iluisa/strata/kit';
import { component, indent, type ConfiguratorConfig, type PropValues } from './types';

const PER_PAGE = 3;
// The page's rows above the pager, so the preview shows what the pager moves through.
const LIST = `<ul className="text-sm text-ink">
  {[1, 2, 3].map((n) => <li key={n} className="py-1">Run #{(page - 1) * ${PER_PAGE} + n}</li>)}
</ul>`;

function Preview({ v }: { v: PropValues }) {
  const [page, setPage] = useState(Number(v.start));
  return (
    <div className="max-w-sm space-y-2">
      <ul className="text-sm text-ink">
        {[1, 2, 3].map((n) => <li key={n} className="py-1">Run #{(page - 1) * PER_PAGE + n}</li>)}
      </ul>
      <Pager page={page} onChange={setPage} totalPages={Number(v.totalPages)} />
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'pager',
  tag: 'Pager',
  imports: "import { useState } from 'react';\nimport { Pager } from '@iluisa/strata/kit';",
  controls: [
    { name: 'totalPages', required: true, kind: 'enum', options: ['3', '8', '20'], default: '8', expr: true },
    { name: 'start', label: 'Start on page', kind: 'enum', options: ['1', '3'], default: '1', inCode: false },
  ],
  fixed: ['page={page}', 'onChange={setPage}'],
  render: (v) => <Preview key={String(v.start)} v={v} />,
  wrap: (jsx, v) => component('Runs', `<div className="max-w-sm space-y-2">\n${indent(LIST, 2)}\n${indent(jsx, 2)}\n</div>`, { hooks: [`const [page, setPage] = useState(${v.start});`] }),
};
