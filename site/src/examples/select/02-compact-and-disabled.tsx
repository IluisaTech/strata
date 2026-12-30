import { Select } from '@iluisa/strata/kit';

export default function CompactAndDisabled() {
  return (
    <div className="flex items-center gap-3">
      <Select compact containerClassName="w-40" aria-label="Rows per page" defaultValue="50">
        <option value="25">25 per page</option>
        <option value="50">50 per page</option>
        <option value="100">100 per page</option>
      </Select>
      <Select containerClassName="w-48" aria-label="Region" disabled defaultValue="eu">
        <option value="eu">eu-west-1</option>
      </Select>
    </div>
  );
}
