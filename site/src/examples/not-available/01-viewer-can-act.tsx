import { StateMessage } from '@iluisa/strata/kit';

export default function ViewerCanAct() {
  return (
    <StateMessage
      kind="unconfigured"
      feature="Health"
      canAct
      gate={{
        available: false,
        reason: 'Health needs a compute connection.',
        needs: [
          { what: 'A compute connection', who: 'platform admin', where: '/settings/compute' },
        ],
      }}
    />
  );
}
