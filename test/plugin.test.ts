import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import pkg from '../package.json';
import registry from '../server.json';

const root = join(import.meta.dir, '..');
const read = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const pinned = ['-y', `${pkg.name}@${pkg.version}`];

describe('plugin', () => {
  test('every manifest has the package version', () => {
    for (const file of ['.claude-plugin/plugin.json', '.cursor-plugin/plugin.json', 'plugin.json']) {
      expect([file, read('plugins/breakpass/' + file).version]).toEqual([file, pkg.version]);
    }
    expect([registry.version, registry.packages[0]!.version]).toEqual([pkg.version, pkg.version]);
  });

  test('starts exactly this version from npm', () => {
    expect(read('plugins/breakpass/.claude-plugin/plugin.json').mcpServers.breakpass).toEqual({ command: 'npx', args: pinned });
    expect(read('plugins/breakpass/mcp.json').mcpServers.breakpass).toEqual({ type: 'stdio', command: 'npx', args: pinned });
  });

  test('every marketplace points at the plugin folder', () => {
    const claude = read('.claude-plugin/marketplace.json').plugins[0].source;
    const cursor = read('.cursor-plugin/marketplace.json').plugins[0].source;
    const codex = read('.agents/plugins/marketplace.json').plugins[0].source.path;
    expect([claude, './' + cursor, codex]).toEqual(Array(3).fill('./plugins/breakpass'));
  });
});
