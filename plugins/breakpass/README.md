# Breakpass MCP Security Checker

Checks an MCP server's tools for security problems, on your own machine, and helps your agent fix them. It finds tools that delete, send or pay with nobody asked, tools that can call any address, tools where the model picks whose data to open, payments with no limit, and descriptions that hide something from you.

You get:

- **A skill, `check-mcp-tools`,** that takes your agent through the whole job: get the tool definitions, check them, look at the code behind each finding, and fix what is real.
- **The Breakpass MCP server,** with the check, a 25-check MCP security checklist, Breakpass prices, and a way to join the Breakpass waitlist.

Install it in Claude Code:

```
/plugin install breakpass --marketplace breakpass/breakpass-mcp
```

Then ask:

> Check this project's MCP tools for security problems with Breakpass, and show me the fixes.

## What it runs and sends

It runs one file that comes with the plugin, `server/index.js`, so nothing is downloaded when it starts. You need Node.js 20 or later. The checks run on your computer and your tool definitions are never sent anywhere. Only the waitlist tool uses the network: it sends your email, your company or URL and the scope to breakpass.dev, after you say yes. There is no account, key or tracking.

A finding is something to look at, and a clean result isn't proof that a server is safe.

Source, tests and other ways to install: [github.com/breakpass/breakpass-mcp](https://github.com/breakpass/breakpass-mcp). MIT license.
