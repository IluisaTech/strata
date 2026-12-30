// @vitest-environment jsdom
/**
 * L4-2: a `Modal` caller moves to `Dialog kind="form"` one for one. `footer`,
 * `closeOnScrim` (a boolean or a function asked at the click) and
 * `describedBy` mean what they mean on `Modal`. Driven by real clicks on the
 * scrim, with a planted check that the scrim does close when allowed.
 */
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';
import { DEPRECATIONS } from './deprecations';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const scrim = () => document.querySelector('[data-motion="scrim"]') as HTMLElement;

function Picker({ guard, initial = [] as string[] }: { guard: 'fn' | false | true | undefined; initial?: string[] }) {
  const [open, setOpen] = useState(true);
  const [picked, setPicked] = useState<string[]>(initial);
  const closeOnScrim = guard === 'fn' ? () => !picked.length : guard;
  return (
    <>
      <span data-testid="state">{open ? 'open' : 'closed'}</span>
      <Dialog
        open={open}
        title="New message"
        onClose={() => setOpen(false)}
        closeOnScrim={closeOnScrim}
        describedBy="new-message-help"
        footer={<button type="button" onClick={() => setOpen(false)}>Cancel</button>}
      >
        <p id="new-message-help">Pick who to write to.</p>
        <button type="button" onClick={() => setPicked(['lee'])}>Pick Lee</button>
      </Dialog>
    </>
  );
}

describe('Dialog takes Modal\'s props one for one', () => {
  it('closeOnScrim as a function is asked at the click', async () => {
    render(<Picker guard="fn" />);
    await userEvent.click(screen.getByRole('button', { name: 'Pick Lee' }));
    await userEvent.click(scrim());
    expect(screen.getByTestId('state').textContent).toBe('open');
  });

  it('closeOnScrim as a function lets the scrim close when it says so (planted: the guard is not stuck shut)', async () => {
    render(<Picker guard="fn" />);
    await userEvent.click(scrim());
    expect(screen.getByTestId('state').textContent).toBe('closed');
  });

  it('closeOnScrim={false} never closes on the scrim; Escape still does', async () => {
    render(<Picker guard={false} />);
    await userEvent.click(scrim());
    expect(screen.getByTestId('state').textContent).toBe('open');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByTestId('state').textContent).toBe('closed');
  });

  it('closeOnScrim={true} decides alone, even after typing', async () => {
    function Typed() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <span data-testid="state">{open ? 'open' : 'closed'}</span>
          <Dialog open={open} title="Rename" onClose={() => setOpen(false)} closeOnScrim>
            <label>Name <input /></label>
          </Dialog>
        </>
      );
    }
    render(<Typed />);
    await userEvent.type(screen.getByLabelText('Name'), 'x');
    await userEvent.click(scrim());
    expect(screen.getByTestId('state').textContent).toBe('closed');
  });

  it('absent, typing still guards the scrim as before', async () => {
    function Typed() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <span data-testid="state">{open ? 'open' : 'closed'}</span>
          <Dialog open={open} title="Rename" onClose={() => setOpen(false)}>
            <label>Name <input /></label>
          </Dialog>
        </>
      );
    }
    render(<Typed />);
    await userEvent.type(screen.getByLabelText('Name'), 'x');
    await userEvent.click(scrim());
    expect(screen.getByTestId('state').textContent).toBe('open');
  });

  it('describedBy names the description and the footer is drawn', () => {
    render(<Picker guard={undefined} />);
    const dialog = screen.getByRole('dialog', { name: 'New message' });
    expect(dialog.getAttribute('aria-describedby')).toBe('new-message-help');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('the deprecation note says the three props carry over', () => {
    const note = JSON.stringify(DEPRECATIONS.Modal);
    for (const p of ['footer', 'closeOnScrim', 'describedBy']) expect(note).toContain(p);
  });
});
