import { IdLink } from '@iluisa/strata/kit';

// IdLink: a branch, a commit and a run linked inside a line read as values;
// hover or focus draws the link colour and underline.
export default function IdentifierLinks() {
  return (
    <p className="text-sm text-ink-muted">
      Run <IdLink to="#run-482">#482</IdLink> built <IdLink to="#branch-main">main</IdLink> at{' '}
      <IdLink to="#commit-a1b2c3d4e5f6" title="a1b2c3d4e5f6">a1b2c3d</IdLink>.
    </p>
  );
}
