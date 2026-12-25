# AGENTS.md

Instructions for AI coding agents working in `breakpass/breakpass-mcp`.

## What this repository is

`@breakpass/mcp` is a local, offline-first Model Context Protocol (MCP) server and portable agent plugin that checks MCP tool definitions for security risks and ships the Breakpass 25-check MCP security checklist.

- Official homepage and API docs: https://breakpass.dev/developers/
- Remote Product MCP server: https://breakpass.dev/mcp
- Remote Documentation MCP server: https://breakpass.dev/docs/mcp
- Companion checklist repo: https://github.com/breakpass/mcp-security-checklist-2027

## Commands

Requires Bun (runtime/build/test) and Node.js >= 20 (published binary target).

```bash
bun install
bun run typecheck
bun run test
```

- `bun run build` compiles `src/index.ts` into both `dist/index.js` and `plugins/breakpass/server/index.js` so plugin installs never execute untrusted code from the inspected workspace.
- `bun run checklist` refreshes `src/checklist.ts` from `breakpass/mcp-security-checklist-2027`.

## Layout and invariants

- `src/rules.ts` mirrors the static security rules on `breakpass.dev`. Keep rule IDs (`R1` to `R6`, `R5s`) and severities synchronized across both repositories.
- `src/check.ts` and `src/annotations.ts` must stay strictly local and offline: never send inspected tool definitions or file contents over the network.
- Only `join_breakpass_waitlist` in `src/waitlist.ts` may make network requests, strictly to `https://breakpass.dev/api/book`, and only when the caller explicitly confirms user approval.
- Keep versions synchronized across `package.json`, `server.json`, `plugin.json`, `plugins/breakpass/plugin.json`, `plugins/breakpass/.claude-plugin/plugin.json` and `plugins/breakpass/.cursor-plugin/plugin.json`. `test/plugin.test.ts` enforces this.
- Never log, echo or return contents of non-tool `.json` files when checking a local file path.

## Before finishing a change

1. Run `bun run typecheck`.
2. Run `bun run test` (which builds `dist/` and the bundled plugin server and executes all unit and stdio integration tests).
3. Verify `git diff` does not introduce unreviewed dependencies or break offline guarantees.
