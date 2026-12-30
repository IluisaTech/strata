import { Plus } from 'lucide-react';
import { Button, IdMeta, PageHeading, StatusTag } from '@iluisa/strata/kit';

export default function MetaAndAPrimaryAction() {
  return (
    <PageHeading
      title="payments"
      meta={<><StatusTag state="healthy" /><IdMeta value="ri.code.main.repository.payments" /></>}
      description="The payments service and its releases."
      action={<Button variant="primary" icon={<Plus className="h-4 w-4" />}>New release</Button>}
    />
  );
}
