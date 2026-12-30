import { useState } from 'react';
import { TabPanel, Tabs } from '@iluisa/strata/kit';

export default function SmallWithARule() {
  const [tab, setTab] = useState('overview');
  return (
    <div className="page-content-read">
      <Tabs
        size="sm"
        rule
        label="Run"
        idPrefix="run"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'logs', label: 'Logs' },
          { value: 'artifacts', label: 'Artifacts', count: 12 },
          { value: 'settings', label: 'Settings' },
        ]}
      />
      <TabPanel value="overview" active={tab} idPrefix="run" className="pt-3 text-sm text-ink-muted">Passed in 4 min 12 s.</TabPanel>
      <TabPanel value="logs" active={tab} idPrefix="run" className="pt-3 text-sm text-ink-muted">1,204 lines.</TabPanel>
      <TabPanel value="artifacts" active={tab} idPrefix="run" className="pt-3 text-sm text-ink-muted">Twelve files.</TabPanel>
      <TabPanel value="settings" active={tab} idPrefix="run" className="pt-3 text-sm text-ink-muted">Retries: 2.</TabPanel>
    </div>
  );
}
