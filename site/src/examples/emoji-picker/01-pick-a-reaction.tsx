import { EmojiPicker, Surface } from '@iluisa/strata/kit';
import { useState } from 'react';

// Inside your own Popover in an app (ReactionPicker already wraps it as a toolbar button); call rememberEmoji on a pick so the frequent row follows the person.
export default function PickAReaction() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="grid gap-2">
      <Surface flush className="w-80">
        <EmojiPicker onPick={setPicked} />
      </Surface>
      <p className="text-small text-ink-muted">{picked ? `Picked ${picked}` : 'Nothing picked yet.'}</p>
    </div>
  );
}
