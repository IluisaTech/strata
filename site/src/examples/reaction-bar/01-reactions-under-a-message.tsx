import { ReactionBar, type ReactionCount } from '@iluisa/strata/kit';
import { useState } from 'react';

/** Your reaction added or taken back (the kit's `toggleReaction` does the same). */
function toggle(list: ReactionCount[], emoji: string): ReactionCount[] {
  const mine = list.find((r) => r.emoji === emoji);
  if (!mine) return [...list, { emoji, count: 1, mine: true }];
  return list
    .map((r) => (r.emoji === emoji ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : r))
    .filter((r) => r.count > 0);
}

export default function ReactionsUnderAMessage() {
  const [reactions, setReactions] = useState<ReactionCount[]>([
    { emoji: '🎉', count: 4, mine: true, who: 'Ada Moss, Lee Wong, Ines Ruiz' },
    { emoji: '👀', count: 1, who: 'Tomas Berg' },
  ]);
  return <ReactionBar reactions={reactions} choices={['👍', '🎉', '👀', '✅']} onToggle={(e) => setReactions((r) => toggle(r, e))} />;
}
