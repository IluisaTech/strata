// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SidePanel } from './SidePanel';

afterEach(cleanup);

it('draws on body, outside any stacking context it was opened from', () => {
  const { container } = render(
    <div style={{ position: 'absolute', zIndex: 10 }}>
      <SidePanel open title="Save view" onClose={() => {}}>body</SidePanel>
    </div>,
  );
  expect(container.querySelector('[data-side-panel]')).toBeNull();
  expect(document.querySelector('[data-side-panel]')?.parentElement).toBe(document.body);
});
