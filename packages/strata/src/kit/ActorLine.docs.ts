import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ActorLine',
  components: ['ActorLine'],
  summary: 'Who did something, in the one actor format: "Deployed by Build CI (evals.yml) for Lee Wong · 4 min ago" as a caption, or "Build CI for Lee Wong" in a By column. `formatActor()` and `formatActorCaption()` are the same words as text.',
  variants: [
    { name: 'variant="caption"', use: 'Under a title or in a timeline: verb, actor and when.' },
    { name: 'variant="by"', use: 'A narrow By column: the actor only.' },
    { name: 'actor.schedule', use: 'A schedule acted: "Schedule (nightly)".' },
  ],
  states: ['Agent for a person', 'A person alone', 'A schedule', 'No actor (renders nothing)'],
  do: [
    'Name the agent and the person it acted for.',
    'Keep the verb in the past tense: "Deployed", "Promoted".',
  ],
  dont: [
    'Write "system" or "automation"; name the agent.',
    'Drop the person when an agent acted for one.',
  ],
  a11y: [
    'The time is a `<time>` with the full date as its title.',
    'Names are text, so they are read in order.',
  ],
};
