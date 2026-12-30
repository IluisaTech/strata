import { useState } from 'react';
import { Database, FolderOpen, HardDrive, Mail, Plug, Sheet, UploadCloud } from 'lucide-react';
import { SourceTile, SourceTileGrid } from '@iluisa/strata/kit';

/** Add data, step 1: "From where?". Each tile says what a pick does next for this person. */
export default function AddData() {
  const [picked, setPicked] = useState('upload');
  const pick = (id: string) => () => setPicked(id);
  return (
    <SourceTileGrid label="From where?">
      <SourceTile name="Upload files" icon={<UploadCloud />} meta="CSV, Excel, Parquet, JSON" selected={picked === 'upload'} onSelect={pick('upload')} />
      <SourceTile name="OneDrive & SharePoint" icon={<FolderOpen />} state="connected" statusLabel="Connected as dana@example.com" selected={picked === 'onedrive'} onSelect={pick('onedrive')} />
      <SourceTile name="Outlook mail" icon={<Mail />} state="connected" selected={picked === 'outlook'} onSelect={pick('outlook')} />
      <SourceTile name="A connection" icon={<Plug />} state="connect" meta="Postgres, MySQL, S3, REST" selected={picked === 'connection'} onSelect={pick('connection')} />
      <SourceTile name="A table you have" icon={<Database />} meta="3 datasets" selected={picked === 'table'} onSelect={pick('table')} />
      <SourceTile name="Gmail" icon={<Mail />} state="ask-admin" selected={picked === 'gmail'} onSelect={pick('gmail')} />
      <SourceTile name="Google Sheets" icon={<Sheet />} state="sign-in" selected={picked === 'sheets'} onSelect={pick('sheets')} />
      <SourceTile name="Google Drive" icon={<HardDrive />} state="coming-soon" />
    </SourceTileGrid>
  );
}
