import { List } from '@iluisa/strata/kit';

export default function Waived() {
  return (
    <div className="page-content-read">
      <List
        label="Release gates"
        preset="checks"
        items={[
          { id: 'tests', title: 'Tests', check: 'passed', meta: '412 passed' },
          {
            id: 'cve',
            title: 'Image scan',
            check: 'waived',
            meta: '1 medium CVE · waived by Lee Wong',
          },
          { id: 'sbom', title: 'SBOM', check: 'passed' },
        ]}
      />
    </div>
  );
}
