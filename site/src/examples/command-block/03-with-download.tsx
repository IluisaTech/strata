import { CommandBlock } from '@iluisa/strata/kit';

/** The file the button saves: the config itself, typed as YAML. */
const CONFIG = 'org: acme\nenvironment: payments-prod\nregion: eu-west-1\n';

export default function WithDownload() {
  return (
    <CommandBlock
      label="Configure the CLI"
      command={'acme login\nacme env use payments-prod'}
      download={{
        label: 'Download config',
        filename: 'acme.yaml',
        text: CONFIG,
        type: 'application/yaml',
      }}
    />
  );
}
