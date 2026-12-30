import { useState } from 'react';
import { KeyRound, Settings, Users } from 'lucide-react';
import { SectionBand, Surface } from '@iluisa/strata/kit';

export default function AppSections() {
  const [section, setSection] = useState('members');
  return (
    <Surface flush className="flex h-64 overflow-hidden">
      <SectionBand
        title="Organization"
        navLabel="Manage"
        basePath="/settings"
        active={section}
        onSectionChange={setSection}
        items={[
          {
            id: 'general',
            label: 'General',
            icon: <Settings className="h-4 w-4" />,
            group: 'Organization',
          },
          {
            id: 'members',
            label: 'Members',
            icon: <Users className="h-4 w-4" />,
            group: 'Organization',
          },
          {
            id: 'keys',
            label: 'Access keys',
            icon: <KeyRound className="h-4 w-4" />,
            group: 'Security',
          },
        ]}
      >
        <div className="py-4 pr-4 text-sm text-ink-muted">The {section} section.</div>
      </SectionBand>
    </Surface>
  );
}
