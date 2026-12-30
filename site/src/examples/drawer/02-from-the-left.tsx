import { useState } from 'react';
import { Button, Drawer, List } from '@iluisa/strata/kit';

export default function FromTheLeft() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Show outline</Button>
      <Drawer open={open} side="left" title="Outline" onClose={() => setOpen(false)}>
        <List
          label="Outline"
          items={[
            { id: 'a', title: 'Overview', onSelect: () => setOpen(false) },
            { id: 'b', title: 'Access', onSelect: () => setOpen(false) },
            { id: 'c', title: 'Billing', onSelect: () => setOpen(false) },
          ]}
        />
      </Drawer>
    </>
  );
}
