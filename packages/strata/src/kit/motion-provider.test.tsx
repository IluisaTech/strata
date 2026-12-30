// @vitest-environment jsdom
/** `KitConfig.motion`: the app's own reduce-motion setting, held while the provider is mounted. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KitProvider, KIT_DEFAULTS } from './KitProvider';
import { MOTION_ATTR, motionReduced } from './motion';

afterEach(() => { cleanup(); document.documentElement.removeAttribute(MOTION_ATTR); });

describe('KitConfig.motion', () => {
  it("'reduce' turns the kit's motion off while the provider is mounted, and gives it back after", () => {
    const { unmount } = render(<KitProvider value={{ ...KIT_DEFAULTS, motion: 'reduce' }}><p>app</p></KitProvider>);
    expect(document.documentElement.getAttribute(MOTION_ATTR)).toBe('reduce');
    expect(motionReduced()).toBe(true);
    unmount();
    expect(document.documentElement.hasAttribute(MOTION_ATTR)).toBe(false);
  });
  it('the default follows the system and writes nothing', () => {
    render(<KitProvider value={KIT_DEFAULTS}><p>app</p></KitProvider>);
    expect(document.documentElement.hasAttribute(MOTION_ATTR)).toBe(false);
  });
});
