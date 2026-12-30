import { useState } from 'react';
import { Button, Checkbox, Dialog, Field, Input, Listbox, Menu, Popover, SearchSelect } from '@iluisa/strata/kit';

export default function FromAPopover() {
  const [invite, setInvite] = useState(false);
  const [role, setRole] = useState('viewer');
  const [team, setTeam] = useState('');
  const [notify, setNotify] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Popover label="Share" chevron panelClassName="w-64 p-3">
        {() => (
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">3 people can open this report.</p>
            <Button size="sm" onClick={() => setInvite(true)}>Invite people</Button>
            <Dialog
              open={invite}
              title="Invite people"
              onClose={() => setInvite(false)}
              footer={(
                <>
                  <Button variant="ghost" onClick={() => setInvite(false)}>Cancel</Button>
                  <Button variant="primary" onClick={() => setInvite(false)}>Invite</Button>
                </>
              )}
            >
              <div className="space-y-4">
                <Field label="Email">
                  <Input type="email" placeholder="ada@example.com" />
                </Field>
                <Field label="Role">
                  <Listbox
                    value={role}
                    onChange={setRole}
                    options={[{ value: 'viewer', label: 'Viewer' }, { value: 'editor', label: 'Editor' }, { value: 'owner', label: 'Owner' }]}
                  />
                </Field>
                <Field label="Team">
                  <SearchSelect
                    value={team}
                    onChange={setTeam}
                    placeholder="Pick a team"
                    options={[{ value: 'payments', label: 'Payments' }, { value: 'platform', label: 'Platform' }, { value: 'research', label: 'Research' }]}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Menu label="Expiry" items={[{ label: 'Never', onSelect: () => {} }, { label: 'In 7 days', onSelect: () => {} }]} />
                  <Popover label="Notify" align="end" panelClassName="p-3">
                    {() => <Checkbox label="Email them a link" checked={notify} onChange={setNotify} />}
                  </Popover>
                </div>
              </div>
            </Dialog>
          </div>
        )}
      </Popover>
    </div>
  );
}
