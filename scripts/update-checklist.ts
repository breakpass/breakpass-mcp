// Rewrites src/checklist.ts from the public checklist. Run it when the checklist changes: bun run checklist
import { join } from 'node:path';
import type { Check } from '../src/checklist-types';

const REPO = 'breakpass/mcp-security-checklist-2027';
const get = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} from ${url}`);
  return r;
};
const { sha } = (await (await get(`https://api.github.com/repos/${REPO}/commits/main`)).json()) as { sha: string };
const page = await (await get(`https://raw.githubusercontent.com/${REPO}/${sha}/README.md`)).text();
// Links inside the page only work on the page, so make them whole.
const readme = page.replaceAll('](#', `](https://github.com/${REPO}#`).replace(/\]\((?!https?:)/g, `](https://github.com/${REPO}/blob/main/`);

/** GitHub's address for a heading. */
const anchor = (heading: string) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');

const checks: Check[] = [];
let category = '';
for (const part of readme.replace(/\r/g, '').split(/^(?=#{2,3} )/m)) {
  const [first = '', ...rest] = part.split('\n');
  if (first.startsWith('## ')) { category = first.slice(3).trim(); continue; }
  const m = /^### (\d+)\. (.+)$/.exec(first);
  if (!m) continue;
  const text = rest.join('\n').trim();
  const testAt = text.indexOf('\nTo test it,');
  const fixAt = text.indexOf('\nTo fix it,');
  const sourcesAt = text.indexOf('\nSources:');
  if (testAt < 0 || fixAt < testAt || sourcesAt < fixAt) throw new Error(`Check ${m[1]} isn't in the usual order: what, test, fix, sources`);
  checks.push({
    number: Number(m[1]), title: m[2]!.trim(), category,
    url: `https://github.com/${REPO}#${anchor(first.slice(4))}`,
    risk: text.slice(0, testAt).trim(), test: text.slice(testAt, fixAt).trim(), fix: text.slice(fixAt, sourcesAt).trim(),
    sources: text.slice(sourcesAt + '\nSources:'.length).trim(),
  });
}
if (checks.length !== 25 || checks.some((c, i) => c.number !== i + 1)) throw new Error(`Expected checks 1 to 25, got ${checks.map((c) => c.number).join(', ')}`);

await Bun.write(join(import.meta.dir, '../src/checklist.ts'), `// Written by scripts/update-checklist.ts. Don't edit by hand.
// Text: "2027 MCP and AI agent attack checklist" by Breakpass, CC BY 4.0, https://github.com/${REPO}
import type { Check } from './checklist-types';

export const CHECKLIST_COMMIT = '${sha}';
export const CHECKLIST: Check[] = ${JSON.stringify(checks, null, 2)};
`);
console.log(`${checks.length} checks from ${sha.slice(0, 7)}`);
