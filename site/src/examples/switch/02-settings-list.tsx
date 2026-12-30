import { useState } from 'react';
import { Switch } from '@iluisa/strata/kit';

export default function SettingsList() {
  const [prefs, setPrefs] = useState({ failed: true, deployed: false, weekly: true });
  const set = (key: keyof typeof prefs) => (next: boolean) => setPrefs({ ...prefs, [key]: next });
  return (
    <div className="page-content-read space-y-4">
      <Switch checked={prefs.failed} onChange={set('failed')} label="A run failed" />
      <Switch checked={prefs.deployed} onChange={set('deployed')} label="A release deployed" />
      <Switch
        checked={prefs.weekly}
        onChange={set('weekly')}
        label="Weekly summary"
        help="Mondays at 09:00 your time."
      />
      <Switch
        checked
        disabled
        onChange={() => {}}
        label="Security alerts"
        help="Always on for administrators."
      />
    </div>
  );
}
