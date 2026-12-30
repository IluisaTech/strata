import { Disclosure } from '@iluisa/strata/kit';

export default function HeadingAndOpen() {
  return (
    <div className="page-content-read">
      <Disclosure heading defaultOpen summary="Why the floor is not shown">
        <p>
          The platform does not publish its minimum price, so the estimate starts at the first paid
          size.
        </p>
      </Disclosure>
    </div>
  );
}
