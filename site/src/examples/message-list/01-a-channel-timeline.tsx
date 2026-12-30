import { Avatar, MessageList, MessageRow } from '@iluisa/strata/kit';

type Msg = { id: string; who: { id: string; name: string }; at: string; text: string };
const ADA = { id: 'u-12', name: 'Ada Moss' };
const LEE = { id: 'u-41', name: 'Lee Wong' };
const ago = (days: number, h: number) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, 5, 0, 0); return d.toISOString(); };

const MESSAGES: Msg[] = [
  { id: 'm1', who: ADA, at: ago(1, 9), text: 'Kicking off the beta checklist.' },
  { id: 'm2', who: ADA, at: ago(1, 9), text: 'Owners are in the doc.' },
  { id: 'm3', who: LEE, at: ago(0, 8), text: 'Load test passed overnight.' },
  { id: 'm4', who: ADA, at: ago(0, 9), text: 'Great. Opening the beta at noon.' },
];

export default function AChannelTimeline() {
  return (
    <div className="-mx-6 flex h-80 flex-col">
      <MessageList
        label="Messages in beta-launch"
        items={MESSAGES}
        getKey={(m) => m.id}
        getTime={(m) => m.at}
        newFrom="m3"
        head={<p className="px-5 pb-2 text-small text-ink-muted">This is the start of #beta-launch.</p>}
        renderItem={(m, { prev, newDay }) => (
          <MessageRow
            messageId={m.id}
            compact={!newDay && prev?.who.id === m.who.id}
            author={{ name: m.who.name, avatar: <Avatar person={m.who} size="lg" /> }}
            time={m.at}
          >
            <p>{m.text}</p>
          </MessageRow>
        )}
      />
    </div>
  );
}
