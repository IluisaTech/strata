import { Avatar } from '@iluisa/strata/kit';

const LEE = { id: 'u-41', name: 'Lee Wong' };

export default function PeopleAndAgents() {
  return (
    <ul className="grid gap-3 text-sm text-ink">
      <li className="flex items-center gap-2"><Avatar person={LEE} /> Lee Wong</li>
      <li className="flex items-center gap-2"><Avatar agent={{ id: 'a-7', name: 'Release agent' }} for={LEE} /> Release agent for Lee Wong</li>
      <li className="flex items-center gap-2 text-ink-muted"><Avatar empty label="Unassigned" /> Unassigned</li>
    </ul>
  );
}
