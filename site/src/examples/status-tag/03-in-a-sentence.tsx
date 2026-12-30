import { StatusTag } from '@iluisa/strata/kit';

export default function InASentence() {
  return (
    <p className="text-sm text-ink">
      The payments service is <StatusTag state="running" inline midSentence /> on 3 of 3 nodes.
    </p>
  );
}
