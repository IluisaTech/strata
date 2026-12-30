import { FileInput } from '@iluisa/strata/kit';

export default function Disabled() {
  return (
    <div className="page-content-read">
      <FileInput label="Certificate" fileName="acme-ca.pem" disabled onSelect={() => {}} />
    </div>
  );
}
