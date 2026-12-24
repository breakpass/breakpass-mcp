#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server';

// Standard output carries the protocol, so anything for a person goes to standard error.
try {
  await createServer().connect(new StdioServerTransport());
} catch (e) {
  console.error('Breakpass MCP server could not start:', e);
  process.exit(1);
}
