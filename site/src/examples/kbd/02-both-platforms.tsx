import { Kbd } from '@iluisa/strata/kit';

export default function BothPlatforms() {
  return (
    <dl className="grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-2 text-sm">
      <dt className="text-ink-muted">Mac</dt>
      <dd className="text-ink"><Kbd keys="shift+mod+p" platform="mac" /></dd>
      <dt className="text-ink-muted">Windows and Linux</dt>
      <dd className="text-ink"><Kbd keys="shift+mod+p" platform="other" /></dd>
    </dl>
  );
}
