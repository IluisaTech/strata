import { StateMessage } from '@iluisa/strata/kit';

export default function ViewerCannotAct() {
  return (
    <StateMessage
      kind="unconfigured"
      feature="Artifact signing"
      gate={{
        available: false,
        reason: 'signing_off',
        needs: [
          {
            what: 'Artifact signing',
            who: 'platform admin',
            where: 'Control panel › Supply chain',
          },
        ],
      }}
    />
  );
}
