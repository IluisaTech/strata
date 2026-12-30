// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Toast } from './Toast';

const pad = (el: Element) => el.className.split(/\s+/).filter((c) => /^px-/.test(c));

describe('Toast: a stack lines up', () => {
  it('a one-line toast and a toast with a detail share the side padding, so dots and close buttons align', () => {
    const { container } = render(
      <>
        <Toast toast={{ id: 1, kind: 'info', message: 'Queued behind 2 runs' }} />
        <Toast toast={{ id: 2, kind: 'success', message: 'Saved', detail: 'payments · 3 replicas' }} />
      </>,
    );
    const [compact, full] = [...container.querySelectorAll('.toast')];
    expect(compact.hasAttribute('data-toast-compact')).toBe(true);
    expect(pad(compact)).toEqual(pad(full));
  });
});
