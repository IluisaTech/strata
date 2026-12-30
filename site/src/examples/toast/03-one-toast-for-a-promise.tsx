import { Button, useNotice } from '@iluisa/strata/kit';

const deploy = (ok: boolean) => new Promise<number>((resolve, reject) => {
  setTimeout(() => (ok ? resolve(3) : reject(new Error('The registry refused the image.'))), 1500);
});

// One toast for one piece of work: a spinner while it runs, then the result in the same place.
export default function DeployButtons() {
  const notice = useNotice();
  return (
    <div className="flex gap-2">
      <Button onClick={() => notice.promise(deploy(true), { loading: 'Deploying payments', success: (n) => `Deployed ${n} replicas` })}>
        Deploy
      </Button>
      <Button variant="secondary" onClick={() => notice.promise(deploy(false), { loading: 'Deploying payments', success: 'Deployed' })}>
        Deploy (fails)
      </Button>
    </div>
  );
}
