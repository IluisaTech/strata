/**
 * The states codemod, proven on fixtures.
 */
import { describe, expect, it } from 'vitest';
import { dropUnusedSkeleton, mapStates } from '../../scripts/codemod-states.mjs';

describe('the states codemod', () => {
  it('folds a loading ternary into the component\'s state', () => {
    const src = `import { DataTable, Skeleton } from '@iluisa/strata/kit';
const a = <div>{loading ? <Skeleton rows={4} /> : <DataTable rows={rows} columns={cols} />}</div>;
`;
    const { out, changed } = mapStates(src);
    expect(changed).toBe(1);
    expect(out).toContain(`<DataTable rows={rows} columns={cols} state={loading ? 'loading' : undefined} />`);
    expect(out).not.toMatch(/Skeleton/);
    expect(out).toContain(`import { DataTable } from '@iluisa/strata/kit';`);
  });

  it('keeps children and wraps a compound condition', () => {
    const src = `const a = (q.isLoading || !ready) ? (<Skeleton />) : (
  <Section title="Members">
    <p>x</p>
  </Section>
);
const b = <Skeleton />;`;
    const { out, changed } = mapStates(src);
    expect(changed).toBe(1);
    expect(out).toContain(`<Section title="Members" state={(q.isLoading || !ready) ? 'loading' : undefined}>`);
    expect(out).toContain('<p>x</p>');
    expect(out).toContain('const b = <Skeleton />');
  });

  it('a property flag stays bare', () => {
    expect(mapStates('const a = q.isLoading ? <Skeleton /> : <List items={i} label="Runs" />;').out)
      .toContain(`<List items={i} label="Runs" state={q.isLoading ? 'loading' : undefined} />`);
  });

  it('reports instead of guessing', () => {
    const r1 = mapStates('const a = loading ? <Skeleton /> : <MyGrid rows={r} />;');
    expect(r1.changed).toBe(0);
    expect(r1.reports[0].reason).toMatch(/AsyncRegion/);
    const r2 = mapStates('const a = loading ? <Skeleton /> : <DataTable rows={r} loading={x} />;');
    expect(r2.changed).toBe(0);
    expect(r2.reports[0].reason).toMatch(/merge by hand/);
    const r3 = mapStates('const a = <div>{loading && <Skeleton />}<DataTable rows={r} /></div>;');
    expect(r3.changed).toBe(0);
    expect(r3.reports).toHaveLength(1);
  });

  it('leaves other ternaries alone', () => {
    const src = `const a = open ? <Skeleton /> : <DataTable rows={r} />; const b = loading ? <Button busy /> : null;`;
    expect(mapStates(src)).toMatchObject({ out: src, changed: 0, reports: [] });
  });

  it('drops only an unused Skeleton import', () => {
    expect(dropUnusedSkeleton(`import { Skeleton } from 'k';\nconst a = 1;\n`)).toBe('const a = 1;\n');
    expect(dropUnusedSkeleton(`import { A, Skeleton, B } from 'k';\n`)).toBe(`import { A, B } from 'k';\n`);
    const used = `import { Skeleton } from 'k';\nconst a = <Skeleton />;\n`;
    expect(dropUnusedSkeleton(used)).toBe(used);
  });
});
