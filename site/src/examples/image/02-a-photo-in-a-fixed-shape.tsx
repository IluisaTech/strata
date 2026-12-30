import { Image } from '@iluisa/strata/kit';

export default function APhotoInAFixedShape() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Image src="media/ridge.svg" alt="Three mountain ridges under a pale sky." ratio="1:1" fit="cover" />
      <Image src="media/ridge.svg" alt="" decorative ratio="16:9" fit="cover" frame={false} />
    </div>
  );
}
