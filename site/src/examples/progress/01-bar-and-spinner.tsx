import { Progress } from '@iluisa/strata/kit';

export default function BarAndSpinner() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-x-10 gap-y-6">
      <Progress label="Importing repository" value={42} eta="about 2 min left" />
      <Progress label="Waiting for a node" />
      <Progress label="Pulling image" shape="spinner" />
      <Progress label="Uploading weights" value={88} shape="spinner" />
    </div>
  );
}
