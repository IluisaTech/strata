import { useState } from 'react';
import { GitBranch } from 'lucide-react';
import { TabPanel, Tabs } from '@iluisa/strata/kit';

export default function WithPanels() {
  const [tab, setTab] = useState('code');
  return (
    <div className="page-content-read">
      <Tabs
        label="Repository"
        idPrefix="repo"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'code', label: 'Code', icon: <GitBranch className="h-3.5 w-3.5" /> },
          { value: 'pulls', label: 'Pull requests', count: 3 },
          { value: 'archived', label: 'Archived', disabled: true },
        ]}
      />
      <TabPanel value="code" active={tab} idPrefix="repo" className="pt-3 text-sm text-ink-muted">
        The files.
      </TabPanel>
      <TabPanel value="pulls" active={tab} idPrefix="repo" className="pt-3 text-sm text-ink-muted">
        Three open.
      </TabPanel>
    </div>
  );
}
