import { Button, Surface } from '@iluisa/strata/kit';

const SLOTS = ['9:00', '9:30', '10:00', '10:30'];

// variant="bare": the button brings no border, fill, height or padding, so a
// time grid draws its own cells and chips and keeps the kit's focus ring and
// disabled reason.
export default function BareCells() {
  return (
    <Surface className="w-72 overflow-hidden"><div className="grid grid-cols-4">
      {SLOTS.map((t, i) => (
        <Button
          key={t}
          variant="bare"
          className="h-10 justify-center border-l border-edge text-small first:border-l-0 hover:bg-sunken"
          disabled={i === 0}
          disabledReason={i === 0 ? 'This time has passed' : undefined}
          reasonAs="tooltip"
        >
          {t}
        </Button>
      ))}
    </div></Surface>
  );
}
