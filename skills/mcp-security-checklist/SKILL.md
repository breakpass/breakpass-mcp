---
name: mcp-security-checklist
description: Audit an MCP server against the Breakpass 25-check MCP and AI agent security checklist. Use when hardening tool handlers, OAuth tokens, tenant isolation, prompt injection boundaries and supply-chain pins before production launch.
---

# MCP security checklist audit

Audit the MCP server in the current repository against the Breakpass 25-check checklist (`get_mcp_checklist` or https://breakpass.dev/guides/mcp-server-security-checklist/).

## Steps

1. **Inventory transport and auth.** Check whether the server runs over stdio or Streamable HTTP, how callers authenticate, whether OAuth tokens are audience-bound (never passed straight through to downstream APIs) and whether session IDs are bound to authenticated principals.
2. **Audit authorization per tool.** Verify every handler resolves tenant, organization and user scope from verified server-side credentials rather than trusting model-supplied IDs.
3. **Inspect argument boundaries.** Check URL allow-lists for SSRF, numeric caps for spend/rate limits, strict enums or regex patterns for paths and destinations, and parameterized queries for database calls.
4. **Check annotations and confirmation gates.** Confirm `readOnlyHint`, `destructiveHint` and `idempotentHint` match handler behavior, and confirm permanent actions (delete, pay, send, grant) enforce human confirmation or policy approval outside the model.
5. **Review supply-chain and description integrity.** Pin third-party package versions, inspect tool descriptions and error messages for hidden instructions, and treat all external content returned by tools as untrusted data.
6. **Summarize findings with concrete fixes.** Report each failing check with file path, line number, exploit impact and minimal patch.
