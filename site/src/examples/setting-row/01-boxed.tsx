import { useState } from 'react';
import { Select, SettingRow, SettingRows } from '@iluisa/strata/kit';

export default function Boxed() {
  const [wait, setWait] = useState('inherit');
  const [group, setGroup] = useState('inherit');
  return (
    <SettingRows variant="boxed">
      <SettingRow label="Release-age wait" help="Updates wait this long after a release." now="72 hours" source="from the organization">
        {(a11y) => (
          <Select {...a11y} value={wait} onChange={(e) => setWait(e.target.value)}>
            <option value="inherit">Use the organization's</option>
            <option value="24">24 hours</option>
            <option value="168">7 days</option>
          </Select>
        )}
      </SettingRow>
      <SettingRow label="Group updates" now="One pull request per package" source="default">
        {(a11y) => (
          <Select {...a11y} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="inherit">Default</option>
            <option value="ecosystem">One per ecosystem</option>
          </Select>
        )}
      </SettingRow>
    </SettingRows>
  );
}
