import { TypeTag } from '@iluisa/strata/kit';

export default function Kinds() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <TypeTag>repository</TypeTag>
      <TypeTag>SAML</TypeTag>
      <TypeTag title="An OCI image registry">oci</TypeTag>
    </div>
  );
}
