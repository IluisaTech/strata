import { CopyButton } from '@iluisa/strata/kit';

export default function IconAndText() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-mono text-ink">cl_7f3a92c1</span>
        <CopyButton value="cl_7f3a92c1" what="the cluster id" />
      </div>
      <CopyButton value="https://payments.example.com" variant="text" label="Copy URL" />
    </div>
  );
}
