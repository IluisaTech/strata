import { Avatar, MessageRow, ReactionBar, ReactionPicker, Button, type ReactionCount } from '@iluisa/strata/kit';
import { Reply } from 'lucide-react';
import { useState } from 'react';

const ADA = { id: 'u-12', name: 'Ada Moss' };
const AGENT = { id: 'a-7', name: 'Release agent' };
/** Your reaction added or taken back (the kit's `toggleReaction` does the same). */
function toggleIn(list: ReactionCount[], emoji: string): ReactionCount[] {
  const mine = list.find((r) => r.emoji === emoji);
  if (!mine) return [...list, { emoji, count: 1, mine: true }];
  return list
    .map((r) => (r.emoji === emoji ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : r))
    .filter((r) => r.count > 0);
}
const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

export default function ARunOfMessages() {
  const [reactions, setReactions] = useState<ReactionCount[]>([{ emoji: '👍', count: 2, who: 'Lee Wong, Ines Ruiz' }]);
  const toggle = (e: string) => setReactions((r) => toggleIn(r, e));
  const tools = (
    <>
      <ReactionPicker onPick={toggle} />
      <Button variant="ghost" size="icon-sm" aria-label="Reply in thread" icon={<Reply aria-hidden className="h-4 w-4" />} />
    </>
  );
  return (
    <div className="-mx-6">
      <MessageRow author={{ name: ADA.name, avatar: <Avatar person={ADA} size="lg" /> }} time={at(12)} tools={tools}
        footer={<ReactionBar reactions={reactions} onToggle={toggle} />}>
        <p>The staging deploy is green. Shipping to production after lunch.</p>
      </MessageRow>
      <MessageRow compact author={{ name: ADA.name }} time={at(11)} tools={tools} edited>
        <p>Release notes are in the doc.</p>
      </MessageRow>
      <MessageRow author={{ name: AGENT.name, avatar: <Avatar agent={AGENT} for={ADA} size="lg" /> }} badge="AI agent" meta="for Ada Moss" time={at(2)} tools={tools}>
        <p>Production rollout finished: 3 of 3 regions healthy.</p>
      </MessageRow>
      <MessageRow author={{ name: 'Lee Wong' }} time={at(1)} removed="This message was removed." />
    </div>
  );
}
