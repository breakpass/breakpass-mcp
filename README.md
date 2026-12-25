# Breakpass MCP Security Checker

Ask your coding agent to check your MCP server's tools for security problems. It works in Claude Code, Cursor, Claude Desktop, Codex and other MCP clients. You don't need an account or a key.

It finds tools that delete, send or pay with nobody asked, tools that can call any address, tools where the model picks whose data to open, payments with no limit, and descriptions that hide something from you. Each finding says why it matters and how to fix it.

## Set it up

**Claude Code**, as a plugin. You get the server and a skill that checks the tools, looks at the code behind each finding and helps fix it:

```bash
claude plugin install breakpass --marketplace breakpass/breakpass-mcp
```

Or only the server:

```bash
claude mcp add breakpass -- npx -y @breakpass/mcp
```

**Cursor** (`~/.cursor/mcp.json`, or `.cursor/mcp.json` in a project) and **Claude Desktop** (Settings, Developer, Edit Config)

```json
{ "mcpServers": { "breakpass": { "command": "npx", "args": ["-y", "@breakpass/mcp"] } } }
```

**Codex**, as a plugin:

```bash
codex plugin marketplace add breakpass/breakpass-mcp
codex plugin add breakpass@breakpass
```

Or only the server:

```bash
codex mcp add breakpass -- npx -y @breakpass/mcp
```

You need Node.js 20 or later. On Windows, if your client can't start `npx`, use `cmd` as the command and put `/c`, `npx` first in the arguments.

Checking a server somebody else wrote? Use a plugin. It runs its own copy of the server, while `npx` looks in the open project first, where a hostile repo could leave a fake one.

The `npx` commands run the newest version. To stay on one version, which is what [check 21](https://github.com/breakpass/mcp-security-checklist-2027#21-a-package-you-installed-turns-malicious) in our checklist advises, write it out: `@breakpass/mcp@0.1.0`.

## Try it

Open your MCP server's project and ask:

> Check this project's MCP tools for security problems with Breakpass, and show me the fixes.

A finding looks like this:

```text
1. [high] `delete_user`: Acts without a human check
   Why it matters: "delete_user" looks like it deletes something, and nothing in its inputs asks a person to approve it. If text the agent reads can trigger it, nobody gets a say.
   Fix: Require approval in the tool itself for this action (a confirmation step outside the model, or a person in the loop above a limit), or remove it from the agent.
   Check 20, A tool does something permanent without asking: https://github.com/breakpass/mcp-security-checklist-2027#20-a-tool-does-something-permanent-without-asking
```

## Tools

| Tool | What it does | Uses the network |
| --- | --- | --- |
| `check_mcp_tools` | Checks tool definitions, from a `tools/list` answer or a local JSON file | No |
| `get_mcp_checklist` | Gives your agent the [25-check MCP security checklist](https://github.com/breakpass/mcp-security-checklist-2027), with a test, a fix and sources for each. Filter by category or keyword | No |
| `get_breakpass_pricing` | Shows what a Breakpass penetration test costs and whether you can book one yet | No |
| `join_breakpass_waitlist` | Puts you on the Breakpass waitlist, after you say yes. Requests from here are prioritized | Yes, breakpass.dev only |

`check_mcp_tools` uses the same rules as the [free check on breakpass.dev](https://breakpass.dev/#free-check), and adds checks for `destructiveHint` and `readOnlyHint` values that don't match what a tool's name says it does.

## Privacy

- The checks run entirely on your computer. Your tool definitions are never sent to Breakpass or anyone else.
- It never asks for credentials, and there is no tracking.
- Only `join_breakpass_waitlist` uses the network. It sends the email, the company or URL and the scope you agreed to, marked as coming from this server. It refuses unless your agent reports that you said yes, so keep your client's own approval prompt on for this tool.
- A file is read only when your agent passes its path. It must be a `.json` file on your computer, and a file with no tools in it is never repeated back.

The server is one readable file with no packages to install alongside it.

## What it can't see

It reads definitions, not code. It looks for hidden instructions in each tool's own description, so read the descriptions of the inputs yourself ([check 13](https://github.com/breakpass/mcp-security-checklist-2027#13-instructions-hidden-in-the-rest-of-the-schema-or-in-an-error)). A finding is something to look at, and a clean result isn't proof that a server is safe, because the server may or may not check each call. To find out which ones really break, someone has to attack the running app. That's [what Breakpass does](https://breakpass.dev/ai-agent-penetration-testing/), for a [fixed price](https://breakpass.dev/pricing/) and with the fixes included if you want them.

## More

- [Breakpass API docs](https://breakpass.dev/developers/), REST endpoints (`/api/v1/check`, `/api/v1/search`, `/api/v1/services`), sandbox and OpenAPI 3.1
- [Breakpass MCP server](https://breakpass.dev/developers/mcp/), remote Product (`https://breakpass.dev/mcp`) and Docs (`https://breakpass.dev/docs/mcp`) Streamable HTTP servers
- [Breakpass CLI and SDK](https://breakpass.dev/developers/cli/), local offline installation and plugin guide
- [Free check](https://breakpass.dev/#free-check), the same check in your browser
- [What 33,724 public MCP servers let an agent do](https://breakpass.dev/reports/mcp-tool-definitions-2026-12/), our December 2026 report
- [breakpass.dev](https://breakpass.dev)

## Work on it

You need [Bun](https://bun.sh).

```bash
bun install
bun run typecheck
bun run test
```

`bun run checklist` copies the latest checklist into `src/checklist.ts`. `src/rules.ts` is the same file breakpass.dev uses, so please suggest rule changes in an issue. The plugin for Claude Code, Codex and Cursor is in `plugins/breakpass`.

Found a security problem in this server? See [breakpass.dev/.well-known/security.txt](https://breakpass.dev/.well-known/security.txt).

## License

MIT. The checklist text is [CC BY 4.0](https://github.com/breakpass/mcp-security-checklist-2027/blob/main/LICENSE).
