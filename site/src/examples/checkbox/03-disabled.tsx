import { Checkbox } from '@iluisa/strata/kit';

export default function Disabled() {
  return (
    <div className="page-content-read space-y-3">
      <Checkbox
        checked
        disabled
        onChange={() => {}}
        label="Sign commits"
        help="Required by your organization."
      />
      <Checkbox checked={false} disabled onChange={() => {}} label="Allow force pushes" />
    </div>
  );
}
