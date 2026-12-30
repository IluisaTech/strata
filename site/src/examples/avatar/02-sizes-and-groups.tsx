import { Avatar, AvatarGroup } from '@iluisa/strata/kit';

const PEOPLE = [
  { id: 'u-41', name: 'Lee Wong' },
  { id: 'u-12', name: 'Ada Moss' },
  { id: 'u-30', name: 'Sam Ortiz' },
  { id: 'u-08', name: 'Kim Park' },
  { id: 'u-55', name: 'Noor Haddad' },
];

export default function SizesAndGroups() {
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => <Avatar key={size} person={PEOPLE[0]} size={size} labelled />)}
      </div>
      <AvatarGroup max={3} label="Reviewers">
        {PEOPLE.map((p) => <Avatar key={p.id} person={p} />)}
      </AvatarGroup>
    </div>
  );
}
