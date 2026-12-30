import { useState } from 'react';
import { Pager } from '@iluisa/strata/kit';

export default function Default() {
  const [page, setPage] = useState(1);
  return <Pager page={page} totalPages={8} onChange={setPage} />;
}
