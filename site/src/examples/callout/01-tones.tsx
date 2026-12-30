import { Callout } from '@iluisa/strata/kit';

export default function Tones() {
  return (
    <div className="page-content-read space-y-2">
      <Callout>Changes apply to new runs only.</Callout>
      <Callout tone="info">This environment sleeps after 30 minutes without requests.</Callout>
      <Callout tone="warning">The certificate expires in 6 days.</Callout>
      <Callout tone="danger">Deleting the organization removes every repository in it.</Callout>
      <Callout tone="success">The domain is verified.</Callout>
    </div>
  );
}
