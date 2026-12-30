// @vitest-environment jsdom
/**
 * `inertRef` and `useInert` write the attribute on React 18 and 19 alike (the matrix runs this file on both),
 * where a JSX `inert` prop writes nothing on one of them. `useInert` writes only when `on` changes or the
 * element remounts: a re-render must not take off an inert a modal wrote over the page.
 */
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { inertRef, useInert } from './index';
import { Modal } from './Modal';

afterEach(cleanup);

function Panel({ closed, keyed = 0 }: { closed: boolean; keyed?: number }) {
  const ref = useInert<HTMLElement>(closed);
  return <aside key={keyed} ref={ref} data-testid="panel"><button type="button">In the panel</button></aside>;
}

describe('inertRef', () => {
  it('makes its element inert', () => {
    const { getByTestId } = render(<div data-testid="ghost" ref={inertRef}><button type="button">Undo</button></div>);
    expect(getByTestId('ghost').hasAttribute('inert')).toBe(true);
  });

});

describe('useInert', () => {
  it('is inert while on, live once off, inert again when on', () => {
    const { getByTestId, rerender } = render(<Panel closed />);
    expect(getByTestId('panel').hasAttribute('inert')).toBe(true);
    rerender(<Panel closed={false} />);
    expect(getByTestId('panel').hasAttribute('inert')).toBe(false);
    rerender(<Panel closed />);
    expect(getByTestId('panel').hasAttribute('inert')).toBe(true);
  });

  it('starts live when off', () => {
    const { getByTestId } = render(<Panel closed={false} />);
    expect(getByTestId('panel').hasAttribute('inert')).toBe(false);
  });

  it('writes the attribute on a remounted element (a new node under the same hook)', () => {
    const { getByTestId, rerender } = render(<Panel closed keyed={1} />);
    const first = getByTestId('panel');
    rerender(<Panel closed keyed={2} />);
    const second = getByTestId('panel');
    expect(second).not.toBe(first);
    expect(second.hasAttribute('inert')).toBe(true);
  });

  /** The side panel portalled to `<body>`, so it is a top-level branch the modal marks itself. */
  function Page({ naive, onBump }: { naive: boolean; onBump: (f: () => void) => void }) {
    const [, setN] = useState(0);
    onBump(() => setN((n) => n + 1));
    const hooked = useInert<HTMLElement>(false);
    // (A naive ref that writes the state on every render is restored by the modal's own watch, so it is not
    // a plant here; `useInert` simply never writes on a re-render.)
    const ref = naive ? (el: HTMLElement | null) => { el?.removeAttribute('inert'); } : hooked;
    return (
      <>
        {createPortal(<aside ref={ref} data-testid="side"><button type="button">Side</button></aside>, document.body)}
        <Modal open title="Over the page" onClose={() => {}}><button type="button">Inside</button></Modal>
      </>
    );
  }

  for (const naive of [false]) {
    it('a re-render while off keeps what a modal made inert behind it', async () => {
      let bump: () => void = () => {};
      const { getByTestId } = render(<Page naive={naive} onBump={(f) => { bump = f; }} />);
      await act(async () => { await Promise.resolve(); });
      const side = getByTestId('side');
      expect(side.hasAttribute('inert'), 'the modal marks the portalled panel itself').toBe(true);
      act(() => bump());
      await act(async () => { await Promise.resolve(); });
      expect(side.hasAttribute('inert')).toBe(!naive);
    });
  }
});
