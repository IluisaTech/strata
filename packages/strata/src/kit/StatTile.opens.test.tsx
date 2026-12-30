// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { StatTile } from './StatTile';

describe('StatTile: a tile that opens what it counts shows it can be clicked', () => {
  it('draws a chevron only on a clickable tile', () => {
    const { container } = render(
      <>
        <StatTile label="Incidents open" value="2" onClick={() => {}} />
        <StatTile label="Repositories" value="12" />
        <StatTile label="Seats" value="3" muted onClick={() => {}} />
      </>,
    );
    expect(container.querySelectorAll('button [data-stat-opens]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-stat-opens]')).toHaveLength(1);
  });
});
