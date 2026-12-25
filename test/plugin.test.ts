import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import pkg from '../package.json';
import registry from '../server.json';

const root = join(import.meta.dir, '..');
const read = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));

describe('plugin', () => {
  test('every manifest has the package version', () => {
    expect(['plugin.json', read('plugin.json').version]).toEqual(['plugin.json', pkg.version]);
    for (const file of ['.claude-plugin/plugin.json', '.cursor-plugin/plugin.json', 'plugin.json']) {
      expect([file, read('plugins/breakpass/' + file).version]).toEqual([file, pkg.version]);
    }
    expect([registry.version, registry.packages[0]!.version]).toEqual([pkg.version, pkg.version]);
  });

  test('every client starts the copy inside the plugin, at this version', async () => {
    const servers = {
      CLAUDE_PLUGIN_ROOT: read('plugins/breakpass/.claude-plugin/plugin.json').mcpServers.breakpass,
      CURSOR_PLUGIN_ROOT: read('plugins/breakpass/.cursor-plugin/plugin.json').mcpServers.breakpass,
      PLUGIN_ROOT: read('plugins/breakpass/mcp.json').mcpServers.breakpass,
    };
    for (const [variable, { command, args }] of Object.entries(servers)) {
      const client = new Client({ name: 'test', version: '1' });
      await client.connect(new StdioClientTransport({ command, args: args.map((a: string) => a.replace(`\${${variable}}`, join(root, 'plugins/breakpass'))) }));
      expect(client.getServerVersion()!.version).toBe(pkg.version);
      expect((await client.listTools()).tools).toHaveLength(4);
      await client.close();
    }
  });

  test('every marketplace points at the plugin folder', () => {
    const claude = read('.claude-plugin/marketplace.json').plugins[0].source;
    const cursor = read('.cursor-plugin/marketplace.json').plugins[0].source;
    const codex = read('.agents/plugins/marketplace.json').plugins[0].source.path;
    expect([claude, './' + cursor, codex]).toEqual(Array(3).fill('./plugins/breakpass'));
  });
});
