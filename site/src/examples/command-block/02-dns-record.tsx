import { CommandBlock } from '@iluisa/strata/kit';

export default function DnsRecord() {
  return (
    <CommandBlock
      label="Add this record at your DNS provider"
      record={{ type: 'CNAME', name: 'shop', value: 'edge.example.com' }}
    />
  );
}
