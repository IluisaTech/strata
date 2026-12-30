import { List, PageHeading, PageShell } from '@iluisa/strata/kit';

export default function APage() {
  return (
    <PageShell label="Users page" className="space-y-4">
      <PageHeading title="Users" description="Everyone who can sign in." />
      <List
        label="Users"
        items={[
          { id: '1', title: 'ada@example.com', meta: 'Owner' },
          { id: '2', title: 'grace@example.com', meta: 'Admin' },
        ]}
      />
    </PageShell>
  );
}
