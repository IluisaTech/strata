import { SearchSelect } from '@iluisa/strata/kit';

export default function LoadingAndEmpty() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <SearchSelect
        value=""
        onChange={() => {}}
        options={[]}
        loading
        placeholder="Loading repositories…"
        ariaLabel="Repository (loading)"
      />
      <SearchSelect
        value=""
        onChange={() => {}}
        options={[]}
        emptyText="No repositories yet."
        placeholder="Find a repository…"
        ariaLabel="Repository (none)"
      />
    </div>
  );
}
