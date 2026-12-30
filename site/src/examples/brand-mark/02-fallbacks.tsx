import { BrandMark } from '@iluisa/strata/kit';

/** A brand the kit does not know draws the name's initial; with no name either, a plug. */
export default function Fallbacks() {
  return (
    <div className="space-y-2 text-sm text-ink">
      <div className="flex items-center gap-2">
        <BrandMark brand="acme-sso" name="Acme SSO" size={24} />
        Acme SSO
      </div>
      <div className="flex items-center gap-2">
        <BrandMark size={24} />
        A connection with no name yet
      </div>
    </div>
  );
}
