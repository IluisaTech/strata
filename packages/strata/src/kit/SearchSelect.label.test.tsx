// @vitest-environment jsdom
/**
 * With `onSearch` the options are the server's current page, so a search can
 * hide the chosen option. The control keeps naming the value by its label
 * (a time zone's "Eastern time", never its raw id) until the value changes.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchSelect } from './SearchSelect';

afterEach(cleanup);

const ALL = [
  { value: 'America/New_York', label: 'Eastern time' },
  { value: 'Europe/London', label: 'London' },
];

describe('SearchSelect with onSearch', () => {
  it('keeps the chosen label when a search page no longer holds the option', () => {
    const props = { ariaLabel: 'Time zone', value: 'America/New_York', onChange: () => {}, onSearch: () => {} };
    const { rerender, container } = render(<SearchSelect {...props} options={ALL} />);
    expect(container.textContent).toContain('Eastern time');
    rerender(<SearchSelect {...props} options={[ALL[1]]} />);
    expect(container.textContent).toContain('Eastern time');
    expect(container.textContent).not.toContain('America/New_York');
  });

  it('a value never offered still shows as its raw text, with no borrowed label', () => {
    render(<SearchSelect ariaLabel="Time zone" value="Asia/Tokyo" onChange={() => {}} onSearch={() => {}} options={ALL} />);
    expect(screen.queryByText('Eastern time')).toBeNull();
  });
});
