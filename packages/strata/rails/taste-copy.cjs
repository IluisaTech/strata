/**
 * The copy half of the taste rails, in CommonJS so the ESLint plugin can load
 * it synchronously. It is the same check as `isTitleCase` / `PROPER` in the
 * rails' `drift` module; the package's tests run both over one corpus and fail
 * when they disagree.
 */
'use strict';

const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'to', 'for', 'with', 'by', 'at', 'from', 'as', 'vs', 'via', 'per', 'into', 'is', 'not', 'no']);

/** Proper nouns and product names that keep their capitals in sentence case (= drift.ts PROPER). */
const PROPER = new Set([
  'GitHub', 'GitLab', 'Bitbucket', 'Google', 'Microsoft', 'Azure', 'Amazon', 'Kubernetes', 'Helm', 'Docker', 'Git',
  'Go', 'Maven', 'Gradle', 'PyPI', 'Python', 'Node', 'JavaScript', 'TypeScript', 'Rust', 'Java', 'Slack', 'Stripe', 'Linux', 'Windows', 'Vault',
  'Postgres', 'PostgreSQL', 'Redis', 'Valkey', 'MinIO', 'Ceph', 'OpenAI', 'Anthropic', 'Claude', 'Gemini', 'Llama', 'Mistral', 'OpenRouter', 'Prometheus',
  'Grafana', 'Loki', 'Okta', 'Entra', 'Jira', 'Linear', 'Figma', 'Terraform', 'Cloudflare', 'Vercel', 'Cassandra', 'Kafka', 'Atlassian',
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'I', 'Markdown', 'WireGuard', 'Ollama',
]);
/** Proper names of more than one word: "Hugging Face" keeps both capitals, "Reset Face Id" does not. */
const PROPER_PHRASES = ['Hugging Face'];

/**
 * True for "Create New Bucket", false for "Create bucket", "Open in GitHub", "API keys".
 * `extra` adds your own product names to PROPER (`tasteConfig({ properNouns })`).
 */
function isTitleCase(raw, extra = []) {
  const s = String(raw).trim();
  if (!s || /[.!?:]$/.test(s) || /[{}<>=/\\_]|\$\{/.test(s)) return false;
  if (/^(Go to|Back to|Show in|Open in) \S+( \S+)?$/.test(s)) return false;
  // A many-word proper name counts as one kept word (the stand-in is skipped like any word with a digit).
  const text = [...PROPER_PHRASES, ...extra.filter((k) => /\s/.test(k))].reduce((t, phrase) => t.split(phrase).join('Kept1'), s);
  const words = text.split(/\s+/).map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')).filter(Boolean);
  if (words.length < 2 || words.length > 7) return false;
  if (!/^[A-Z]/.test(words[0])) return false;
  let capital = 0;
  let lower = 0;
  for (const w of words.slice(1)) {
    if (/\d/.test(w) || PROPER.has(w) || extra.includes(w) || /^[A-Z0-9]{2,}s?$/.test(w) || /^[A-Z][a-z]*[A-Z]/.test(w)) continue;
    if (SMALL.has(w.toLowerCase())) { if (/^[A-Z]/.test(w)) capital++; continue; }
    if (/^[A-Z]/.test(w)) capital++;
    else lower++;
  }
  return capital > 0 && lower === 0;
}

/**
 * The words your product never uses, from the rule's options
 * (`'strata/banned-words': ['error', { words: [{ word: 'whitelist', use: '"allowlist"' }] }]`). A word is
 * matched whole and in any case; an entry may be `{ word, use }` to name the
 * replacement. With no words the rule checks nothing.
 */
function bannedWords(words) {
  return (words || []).map((w) => {
    const word = typeof w === 'string' ? w : w.word;
    const use = typeof w === 'string' ? undefined : w.use;
    return { word, use, re: new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') };
  });
}

module.exports = { SMALL, PROPER, PROPER_PHRASES, isTitleCase, bannedWords };
