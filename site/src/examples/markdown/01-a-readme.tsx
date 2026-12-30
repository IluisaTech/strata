import { Markdown } from '@iluisa/strata/kit/markdown';

const README = `# Billing worker

Reads finished runs and writes one invoice line per run.

## Run it locally

1. Copy \`.env.example\` to \`.env\`.
2. Start it:

\`\`\`sh
npm run dev
\`\`\`

## Settings

| Name | Default | What it does |
| --- | --- | --- |
| \`BATCH_SIZE\` | 100 | Runs read per pass |
| \`DRY_RUN\` | false | Logs lines without writing them |

See [the runbook](https://docs.example.com/billing) for alerts.
`;

export default function AReadme() {
  return <Markdown>{README}</Markdown>;
}
