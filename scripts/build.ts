// Bundles the server into one file, so installing it pulls in no other packages,
// and writes the licences of the packages that end up inside.
// The plugin gets its own copy, so it never runs code from npm or from the open project.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..');
rmSync(join(root, 'dist'), { recursive: true, force: true });
const out = await Bun.build({ entrypoints: [join(root, 'src/index.ts')], outdir: join(root, 'dist'), target: 'node', format: 'esm', metafile: true });
if (!out.success) throw new AggregateError(out.logs, 'Build failed');

const packages = new Set<string>();
for (const file of Object.keys(out.metafile!.inputs)) {
  const m = /^(.*node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/.exec(file);
  if (m) packages.add(m[1]!.replaceAll('\\', '/'));
}
const texts = [...packages].sort().map((dir) => {
  const at = join(root, dir);
  const { name, version, license } = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8'));
  const file = existsSync(at) && readdirSync(at).find((f) => /^licen[cs]e/i.test(f));
  if (!file) throw new Error('No licence file in ' + dir);
  return `${name} ${version} (${license})\n\n${readFileSync(join(at, file), 'utf8').trim()}\n`;
});
if (!texts.length) throw new Error('Found no bundled packages: the licence list would be empty');
writeFileSync(join(root, 'THIRD_PARTY_LICENSES'), 'Packages bundled into dist/index.js\n\n' + texts.join('\n----\n\n'));
for (const [from, to] of [['dist/index.js', 'server/index.js'], ['THIRD_PARTY_LICENSES', 'server/THIRD_PARTY_LICENSES']] as const) {
  cpSync(join(root, from), join(root, 'plugins/breakpass', to));
}
console.log(`dist/index.js, with ${texts.length} packages inside`);
