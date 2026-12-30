/**
 * There is no toast store and no product `KitProvider` config here: the kit
 * renders its own defaults (`KIT_DEFAULTS`), which is the contract a consumer
 * without a provider gets.
 */
import { vi } from 'vitest';

if (typeof document !== 'undefined') {
  const [{ configure }, { act }] = await Promise.all([
    import('@testing-library/dom'),
    import('@testing-library/react/pure'),
  ]);
  type ActEnvGlobal = typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const g = globalThis as ActEnvGlobal;
  configure({
    unstable_advanceTimersWrapper: cb => act(cb),
    // Run user-event's waits (and dom's own waitFor) outside the act
    // environment, as RTL does, then restore it after draining a macrotask.
    asyncWrapper: async cb => {
      const previous = g.IS_REACT_ACT_ENVIRONMENT;
      g.IS_REACT_ACT_ENVIRONMENT = false;
      try {
        const result = await cb();
        await new Promise<void>(resolve => {
          setTimeout(resolve, 0);
          if (vi.isFakeTimers()) vi.advanceTimersByTime(0);
        });
        return result;
      } finally {
        g.IS_REACT_ACT_ENVIRONMENT = previous;
      }
    },
    eventWrapper: cb => {
      let result;
      act(() => {
        result = cb();
      });
      return result;
    },
  });
}
