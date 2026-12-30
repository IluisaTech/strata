import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'NotAvailable',
  components: ['NotAvailable'],
  summary: 'The one way a surface says a feature is off: the reason, what it needs, who can do it, and a link to where when this viewer can act. It replaces every "This installation does not …" sentence.',
  variants: [
    { name: 'canAct', use: 'True (or a per-need function) when the viewer\'s role can do the need: the `where` path becomes a "Set up …" link.' },
    { name: 'compact', use: 'One muted line, for a table cell or a row inside a section.' },
    { name: 'feature', use: 'Names the feature for the sentence when the gate\'s `reason` is missing or a code.' },
    { name: 'action', use: 'One more step the viewer can take here, such as Retry.' },
  ],
  states: ['viewer can act', 'viewer cannot act', 'several needs', 'compact'],
  do: [
    'Pass the gate exactly as the adapter returned it (`gateFrom404` turns a missing route into the shape).',
    'Probe an off feature once per session with `probeOnce`; never poll it.',
    'Hide the entry altogether when nobody in the viewer\'s org can act on the gate.',
  ],
  dont: [
    'Write "This installation does not …" or any sentence about the platform\'s internals.',
    'Show a reason code ("signing_off"); it is dropped and `feature` speaks instead.',
    'Fence it in a box; it sits where the content would have been, like an EmptyState.',
  ],
  a11y: [
    'It is plain text in reading order with a real link, so it needs no role.',
    'The link names the step ("Set up a compute connection"), not "click here".',
  ],
};
