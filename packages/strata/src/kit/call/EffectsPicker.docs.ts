import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'EffectsPicker',
  components: ['EffectsPicker'],
  summary: 'Your camera background: none, a light or a strong background softening, or a picture, with Add image and a live preview above. Controlled and media-free: the app runs the effect and reports loading, unsupported or a failure.',
  variants: [
    { name: 'images', use: 'Pictures to put behind you, each a thumbnail; `onAddImage` adds an Add image tile.' },
    { name: 'preview', use: 'Your camera with the effect on, above the choices.' },
    { name: 'state', use: '`ready`, `loading` (the chosen thumbnail is busy), `unsupported` (only None), `error` (with Try again).' },
  ],
  states: ['None chosen', 'A softening chosen', 'A picture chosen', 'Applying (busy thumbnail)', 'Unsupported browser (only None)', 'Failed (Try again)'],
  do: [
    'Apply the effect in the media client and report `loading` until the first processed frame.',
    'Keep the person\'s choice across calls.',
    'Show the preview so the effect is judged before anyone else sees it.',
  ],
  dont: [
    'Offer effects a browser cannot run; mark them unavailable with the reason.',
    'Upload an added picture anywhere others can see it.',
    'Apply an effect to a screen share.',
  ],
  a11y: [
    'Each choice is a toggle button (`aria-pressed`) named in words: "None", "Blur (light)", a picture\'s label.',
    'The choices are groups named "Background" and "Pictures".',
    'Applying, unsupported and failure are said in a status line, not only drawn.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
