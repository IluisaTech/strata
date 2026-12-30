// @vitest-environment jsdom
/** Visual review of e98bfac: DNS hosts in a record broke mid-word at 390 ("…acme.exampl / e"). */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CommandBlock } from './CommandBlock';

afterEach(cleanup);

it('keeps each DNS name and value on one line that scrolls in its own cell', () => {
  render(<CommandBlock record={{ type: 'TXT', name: '_iluisa-challenge.blog.acme.example', value: 'iluisa-verify=k3mq7x2p9v' }} />);
  for (const text of ['_iluisa-challenge.blog.acme.example', 'iluisa-verify=k3mq7x2p9v']) {
    const cell = screen.getByText(text);
    expect(cell.className).toContain('whitespace-nowrap');
    expect(cell.className).toContain('overflow-x-auto');
    expect(cell.className).not.toContain('overflow-wrap:anywhere');
    // A scrolling cell is reachable from the keyboard.
    expect(cell.getAttribute('tabindex')).toBe('0');
  }
});
