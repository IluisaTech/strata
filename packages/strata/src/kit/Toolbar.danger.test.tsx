// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Toolbar } from './Toolbar';

describe('Toolbar: one filled button per row (T-34, T-35)', () => {
  it('draws a danger action that is not primary as the outlined danger button', () => {
    render(
      <Toolbar
        label="Run actions"
        overflow="wrap"
        actions={[
          { label: 'Rerun', onSelect: () => {}, primary: true },
          { label: 'Cancel', onSelect: () => {}, tone: 'danger' },
        ]}
      />,
    );
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const rerun = screen.getByRole('button', { name: 'Rerun' });
    expect(cancel.className.split(/\s+/)).not.toContain("s-button-fill-danger");
    expect(cancel.className.split(/\s+/)).toContain("s-button-danger");
    expect(cancel.className).toMatch(/danger/);
    expect(rerun.className).toMatch(/\bs-button-primary\b/);
  });
});
