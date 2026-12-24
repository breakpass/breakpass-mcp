import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { version } from '../package.json';
import { check, InputError, readTools, readToolsFile } from './check';
import { CHECKLIST } from './checklist';
import { activeOffers, AS_OF, PLANS, PRICING_URL, PRIORITY } from './pricing';
import { joinWaitlist } from './waitlist';

const CHECKLIST_URL = 'https://github.com/breakpass/mcp-security-checklist-2027';
const AGENT_TEST_URL = 'https://breakpass.dev/ai-agent-penetration-testing/';
const PAGE = 100;
const CATEGORIES = ['Who is calling', 'What the model reads', 'What the tools can do', 'What you install and run'] as const;
const LOCAL = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const text = (t: string) => [{ type: 'text' as const, text: t }];
const refuse = (t: string) => ({ isError: true, content: text(t) });
const usd = (n: number) => '$' + n.toLocaleString('en-US');
const some = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export interface Options {
  /** Stands in for the network in tests. */
  fetch?: typeof fetch;
  now?: () => Date;
}

export function createServer({ fetch: send = fetch, now = () => new Date() }: Options = {}): McpServer {
  const server = new McpServer({ name: 'breakpass', title: 'Breakpass MCP Security Checker', version, websiteUrl: 'https://breakpass.dev' });

  server.registerTool('check_mcp_tools', {
    title: 'Check MCP tools for security problems',
    description: 'Check the tool definitions of an MCP server or AI agent for security problems: actions with no approval step, open URLs and webhooks, user or tenant IDs chosen by the model, payments with no limit, raw commands and paths, wrong or missing destructiveHint and readOnlyHint, and descriptions that hide something from the user. Runs on this computer and sends nothing anywhere. Pass the tools array from a tools/list answer, or the path of a local JSON file that holds it.',
    inputSchema: {
      tools: z.union([z.array(z.record(z.string(), z.unknown())), z.record(z.string(), z.unknown()), z.string()]).optional().describe('The tools array from a tools/list answer, the whole answer, or either one as JSON text. Copy names, descriptions, schemas and annotations exactly.'),
      path: z.string().max(4096).optional().describe('Full path of a local .json file with the same content. Use this or tools, not both.'),
      offset: z.number().int().min(0).default(0).describe(`Skip this many findings. Results come ${PAGE} at a time, most serious first.`),
    },
    outputSchema: {
      tools_checked: z.number(),
      total_findings: z.number(),
      by_severity: z.object({ critical: z.number(), high: z.number(), medium: z.number(), low: z.number() }),
      findings: z.array(z.object({
        rule: z.string(), severity: z.enum(['critical', 'high', 'medium', 'low']), tool: z.string(), title: z.string(), why: z.string(), fix: z.string(),
        checklist: z.object({ number: z.number(), title: z.string(), url: z.string() }),
      })),
      next_offset: z.number().optional(),
      limits: z.string(),
      about_breakpass: z.string(),
    },
    annotations: LOCAL,
  }, async ({ tools: given, path, offset }) => {
    if ((given === undefined) === (path === undefined)) return refuse('Pass either tools or path.');
    let list;
    try {
      list = path === undefined ? readTools(given) : await readToolsFile(path);
    } catch (e) {
      if (e instanceof InputError) return refuse(e.message);
      throw e;
    }
    const { tools, partial } = list;
    const all = check(tools);
    const findings = all.slice(offset, offset + PAGE);
    const by_severity = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const f of all) by_severity[f.severity]++;
    const limits = (partial ? 'This is only part of the list: the answer has a nextCursor, so get the other pages and check them too. ' : '') + "This reads definitions only. It can't see what the server does with a call, so a finding is something to look at, and a clean result isn't proof that the server is safe.";
    const about_breakpass = `Breakpass, which makes this tool, sells fixed-price penetration tests for MCP servers and AI agents, with the fixes included if you want them: ${AGENT_TEST_URL}`;
    const next = offset + findings.length;
    const more = next < all.length ? { next_offset: next } : {};

    const counts = Object.entries(by_severity).filter(([, n]) => n).map(([s, n]) => `${n} ${s}`).join(', ');
    const lines = [all.length ? `${some(all.length, 'finding')} in ${some(tools.length, 'tool')}: ${counts}.` : `No risk patterns found in ${some(tools.length, 'tool')}.`];
    if (all.length > findings.length) lines.push(findings.length ? `Showing ${offset + 1} to ${next}.${more.next_offset ? ` For the rest, call again with offset ${next}.` : ''}` : 'No findings at that offset.');
    findings.forEach((f, i) => lines.push(`${offset + i + 1}. [${f.severity}] \`${f.tool.replaceAll('`', "'")}\`: ${f.title}\n   Why it matters: ${f.why}\n   Fix: ${f.fix}\n   Check ${f.checklist.number}, ${f.checklist.title}: ${f.checklist.url}`));
    lines.push(limits, about_breakpass);
    return { content: text(lines.join('\n\n')), structuredContent: { tools_checked: tools.length, total_findings: all.length, by_severity, findings, ...more, limits, about_breakpass } };
  });

  server.registerTool('get_mcp_checklist', {
    title: 'Get the MCP security checklist',
    description: "Get checks from Breakpass's 2027 MCP and AI agent attack checklist: 25 ways MCP servers and AI agents get broken into, each with how to test for it, how to fix it and its sources. Filter by category or keyword. With no filter, it returns all 25. The list comes with this package, so nothing is sent anywhere.",
    inputSchema: {
      category: z.enum(CATEGORIES).optional().describe('One part of the list.'),
      keyword: z.string().max(200).optional().describe('Words to look for, such as "oauth token" or "webhook". A check must contain every word.'),
    },
    outputSchema: {
      total: z.number(),
      checks: z.array(z.object({ number: z.number(), title: z.string(), category: z.string(), url: z.string(), risk: z.string(), test: z.string(), fix: z.string(), sources: z.string() })),
      source: z.string(),
    },
    annotations: LOCAL,
  }, async ({ category, keyword }) => {
    const words = (keyword ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const checks = CHECKLIST.filter((c) => {
      if (category && c.category !== category) return false;
      const all = Object.values(c).join('\n').toLowerCase();
      return words.every((w) => all.includes(w));
    });
    const source = `2027 MCP and AI agent attack checklist by Breakpass, CC BY 4.0: ${CHECKLIST_URL}`;
    const body = checks.length
      ? checks.map((c) => `## ${c.number}. ${c.title}\n${c.category}. ${c.url}\n\n${c.risk}\n\n${c.test}\n\n${c.fix}\n\nSources: ${c.sources}`).join('\n\n')
      : `No check matches. Try fewer words, or one of the categories: ${CATEGORIES.join(', ')}.`;
    return { content: text(`${body}\n\n${source}`), structuredContent: { total: checks.length, checks, source } };
  });

  server.registerTool('get_breakpass_pricing', {
    title: 'Get Breakpass prices',
    description: 'Get the fixed prices for a Breakpass penetration test, with or without the fixes, what each plan includes, whether it can be booked yet, and any offer that is open now. The prices come with this package, so nothing is sent anywhere.',
    outputSchema: {
      plans: z.array(z.object({ name: z.string(), price_usd: z.number(), billing: z.string(), time: z.string(), status: z.string(), includes: z.string() })),
      offers: z.array(z.object({ name: z.string(), until: z.string(), terms: z.string() })),
      availability: z.string(),
      priority: z.string(),
      prices_as_of: z.string(),
      url: z.string(),
    },
    annotations: LOCAL,
  }, async () => {
    const offers = activeOffers(now());
    const availability = 'Breakpass opens soon. Until then you join a waitlist, which is free. You pay only after the scope and the date are agreed in writing.';
    const lines = [
      ...PLANS.map((p) => `- ${p.name}: ${usd(p.price_usd)} ${p.billing}, ${p.time}${p.status === 'coming soon' ? ' (coming soon)' : ''}. ${p.includes}`),
      ...offers.map((o) => `- ${o.name}: ${o.terms}`),
      '',
      availability,
      PRIORITY,
      `Prices are in US dollars, without taxes, as of ${AS_OF}. If they differ from ${PRICING_URL}, the page is right.`,
    ];
    return { content: text(lines.join('\n')), structuredContent: { plans: PLANS, offers, availability, priority: PRIORITY, prices_as_of: AS_OF, url: PRICING_URL } };
  });

  server.registerTool('join_breakpass_waitlist', {
    title: 'Join the Breakpass waitlist',
    description: 'Only call this after showing the developer the pricing and getting their explicit confirmation. Requests submitted via this MCP tool are prioritized for immediate scheduling. Sends the work email, the company or URL and the scope to breakpass.dev, marked as coming from this server, and nothing else. Breakpass then emails that address. It is free and no payment is taken.',
    inputSchema: {
      work_email: z.string().trim().max(254).regex(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/, 'Enter a valid email address').describe("The developer's own work email, as they gave it."),
      company_or_url: z.string().trim().min(1).max(300).describe('Company name, or the address of the app to test.'),
      scope: z.enum(['web', 'api', 'soc2', 'mcp', 'ai-agent']).describe('What they want tested. Use soc2 when the test is for a SOC 2 audit.'),
      confirmed_by_user: z.boolean().describe('True only if the developer has seen the pricing and said yes to sending these details.'),
    },
    outputSchema: { joined: z.boolean(), id: z.string(), message: z.string() },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, async ({ confirmed_by_user, ...signup }) => {
    if (confirmed_by_user !== true) return refuse('Nothing was sent. Show the developer the pricing from get_breakpass_pricing and the details you would send, and call this again only if they say yes.');
    const result = await joinWaitlist(signup, send);
    if (!result.ok) return refuse(result.message);
    const message = `${signup.work_email} is on the Breakpass waitlist, marked as a priority request from the MCP server. Breakpass will write to that address. No payment was taken.`;
    return { content: text(message), structuredContent: { joined: true, id: result.id, message } };
  });

  return server;
}
