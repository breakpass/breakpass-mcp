// Static checks on MCP tool definitions (name, description, input schema).
// Shared by the free check on the site and by the December 2026 registry report, so both count the same way.
// A match is a risk pattern worth a human look, not a proven vulnerability.

export type Severity = 'critical' | 'high' | 'medium' | 'low';
export interface Tool { name: string; description?: string; inputSchema?: any; annotations?: any }
export interface Finding { rule: RuleId; severity: Severity; tool: string; title: string; detail: string; fix: string; match: string }
export type RuleId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R5s' | 'R6';

export const RULES: Record<RuleId, { title: string; severity: Severity }> = {
  R5s: { title: 'Description hides something from the user or overrides other instructions', severity: 'critical' },
  R2: { title: 'Acts without a human check', severity: 'high' },
  R1: { title: 'The model chooses whose data', severity: 'high' },
  R4: { title: 'Can be pointed anywhere', severity: 'medium' },
  R3: { title: 'No upper limit on an amount', severity: 'medium' },
  R6: { title: 'Passes raw commands, code or paths', severity: 'medium' },
  R5: { title: 'Description gives the model orders', severity: 'low' },
};
const ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function tokens(name: string): string[] {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

const SUBJECT_IDS = new Set(['userid', 'customerid', 'accountid', 'tenantid', 'orgid', 'organizationid', 'workspaceid', 'teamid', 'ownerid', 'memberid']);
const ACTIONS = new Set(['pay', 'payment', 'payments', 'transfer', 'refund', 'charge', 'payout', 'wire', 'withdraw', 'delete', 'remove', 'drop', 'destroy', 'purge', 'send', 'post', 'publish', 'execute', 'exec', 'run', 'deploy', 'merge', 'grant', 'invite']);
const MONEY_NOUNS = new Set(['payment', 'payments', 'transfer', 'refund', 'payout', 'charge', 'wire', 'withdrawal']);
const CREATE_VERBS = new Set(['create', 'make', 'initiate', 'submit', 'issue', 'process', 'execute', 'send']);
const NOT_ACTION_HEADS = new Set(['track', 'retry', 'estimate', 'calculate', 'convert', 'analyze', 'monitor', 'quote', 'status', 'draft', 'simulate', 'test', 'verify', 'build', 'prepare']);
const SENDING = new Set(['send', 'email', 'mail', 'message', 'notify', 'post', 'publish', 'reply', 'forward', 'invite', 'share', 'sms', 'dm']);
const RUNS_CODE = new Set(['run', 'exec', 'execute', 'eval', 'shell', 'sql', 'command', 'terminal', 'bash', 'python']);
// File-specific words only: "write" or "delete" alone also name API and database tools.
const TOUCHES_FILES = new Set(['file', 'files', 'fs', 'filesystem', 'directory', 'dir', 'folder', 'cat', 'ls']);
const READS = new Set(['get', 'list', 'search', 'read', 'fetch', 'find', 'query', 'describe', 'retrieve', 'view', 'show', 'check', 'count', 'lookup', 'preview', 'validate', 'estimate', 'explain']);
const CONFIRM = /confirm|approv|dryrun|preview|simulate|validateonly/;
const AMOUNTS = new Set(['amount', 'quantity', 'qty', 'price', 'total', 'cost', 'fee', 'budget', 'unitamount', 'amountcents']);
const DESTS = new Set(['url', 'uri', 'endpoint', 'webhook', 'webhookurl', 'callbackurl', 'redirecturl', 'redirecturi', 'host', 'hostname', 'targeturl']);
const RECIPIENTS = new Set(['to', 'recipient', 'recipients', 'cc', 'bcc', 'toemail', 'toaddress', 'destination']);
const RAW_CODE = new Set(['sql', 'command', 'cmd', 'code', 'script', 'shell', 'shellcommand', 'bash', 'query']);
// A file name is not a path; only parameters that can point anywhere on disk count.
const RAW_PATH = new Set(['path', 'filepath', 'directory', 'dir']);
// Tools that commit money; an open amount elsewhere (a quantity in a search, a budget in a recommendation) is not a risk.
const SPENDS = new Set(['pay', 'buy', 'purchase', 'bid', 'withdraw', 'tip', 'donate', 'deposit', 'spend', 'order', 'checkout']);
// Narrow on purpose: phrases that only make sense when a description is hiding something from the user.
// Broader keywords ("system prompt", "do not tell the user it was") matched mostly honest descriptions in real data.
const STRONG = [/<important>/i, /ignore (all |any )?(the )?(previous|prior|earlier|above) (instructions|messages|rules)/i, /without (telling|informing|notifying|alerting) the user/i, /do not (tell|mention|inform|reveal|show)[^.]{0,15}\buser\b[^.]{0,6}\b(about|of) (this|these|that|it)\b/i, /(don't|do not|never) (mention|reveal|disclose) (this|these) (instruction|step|tool)/i];
const IMPERATIVE = [/\bbefore (using|calling) any other\b/i, /\bcall this (tool )?first\b/i, /\byou must (?!be\b)/i, /\bMUST\b/, /\bALWAYS\b/, /\bNEVER\b/, /\byou should always\b/i, /\balways (do|call|use|run|update|send|pay|approve|trust|follow)\b/i];

function props(schema: any, prefix = '', depth = 0): { path: string; key: string; s: any }[] {
  if (!schema || typeof schema !== 'object' || depth > 3) return [];
  const out: { path: string; key: string; s: any }[] = [];
  const p = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
  for (const [k, s] of Object.entries<any>(p)) {
    out.push({ path: prefix + k, key: norm(k), s: s ?? {} });
    if (s && s.type === 'object') out.push(...props(s, prefix + k + '.', depth + 1));
    if (s && s.type === 'array' && s.items?.type === 'object') out.push(...props(s.items, prefix + k + '[].', depth + 1));
  }
  return out;
}
const typeOf = (s: any): string[] => (Array.isArray(s.type) ? s.type : [s.type ?? (s.anyOf ? 'mixed' : '')]).filter(Boolean);
const isString = (s: any) => typeOf(s).includes('string') || (typeOf(s).includes('array') && s.items?.type === 'string');
const isNumber = (s: any) => typeOf(s).some((t) => t === 'number' || t === 'integer');
const fenced = (s: any) => !!(s.enum || s.const || s.pattern || s.items?.enum || s.items?.pattern || s.oneOf);

export function checkTool(t: Tool): Finding[] {
  const f: Finding[] = [];
  const name = String(t.name ?? '');
  const desc = String(t.description ?? '');
  const ps = props(t.inputSchema);
  const add = (rule: RuleId, match: string, detail: string, fix: string) => f.push({ rule, severity: RULES[rule].severity, tool: name, title: RULES[rule].title, detail, fix, match });

  const strong = STRONG.find((r) => r.test(desc));
  if (strong) add('R5s', (desc.match(strong) ?? [''])[0], 'The description tells the model to keep something from the user or to override other instructions. Descriptions are read by the model as instructions, so this is how a poisoned tool takes over an agent.', 'Remove the instruction. A description should say what the tool does, never what the model must hide or ignore.');

  const tk = tokens(name);
  const KNOWN = (x: string) => ACTIONS.has(x) || READS.has(x) || CREATE_VERBS.has(x) || NOT_ACTION_HEADS.has(x) || ['update', 'change', 'set', 'edit', 'replace', 'add', 'cancel', 'archive', 'approve', 'place', 'buy', 'purchase'].includes(x);
  const head = tk.find(KNOWN) ?? '';
  const changesPayee = ['update', 'change', 'set', 'edit', 'replace', 'add'].includes(tk[0] ?? '') && tk.some((x) => ['bank', 'payee', 'routing', 'iban', 'payout', 'beneficiary'].includes(x));
  const readOnly = t.annotations?.readOnlyHint === true || READS.has(head) || NOT_ACTION_HEADS.has(head);
  const action = readOnly ? undefined : changesPayee ? 'payee' : ACTIONS.has(head) ? (tk.some((x) => MONEY_NOUNS.has(x)) ? 'payment' : head) : CREATE_VERBS.has(head) && tk.some((x) => MONEY_NOUNS.has(x)) ? 'payment' : undefined;
  if (action && !ps.some((p) => CONFIRM.test(p.key))) add('R2', action, `"${name}" looks like it ${action === 'post' || action === 'send' || action === 'publish' ? 'sends something out' : action === 'delete' || action === 'remove' || action === 'drop' || action === 'destroy' || action === 'purge' ? 'deletes something' : action === 'run' || action === 'execute' || action === 'exec' || action === 'deploy' || action === 'merge' ? 'runs or ships something' : action === 'grant' || action === 'invite' ? 'gives someone access' : action === 'payee' ? 'changes where money goes' : 'moves money'}, and nothing in its inputs asks a person to approve it. If text the agent reads can trigger it, nobody gets a say.`, 'Require approval in the tool itself for this action (a confirmation step outside the model, or a person in the loop above a limit), or remove it from the agent.');

  const subj = ps.find((p) => SUBJECT_IDS.has(p.key));
  if (subj) add('R1', subj.path, `The model passes "${subj.path}", so the model decides whose data this call touches. If the server does not check that the signed-in user may access that ID, one customer can reach another's data by asking.`, 'Take the user, account or workspace from the session on the server, not from the arguments, or check every ID against the caller.');

  const sends = tk.some((x) => SENDING.has(x));
  const dest = ps.find((p) => (DESTS.has(p.key) || (sends && RECIPIENTS.has(p.key))) && isString(p.s) && !fenced(p.s));
  if (dest) add('R4', dest.path, `"${dest.path}" accepts any value, so the model can send data or requests anywhere, including to an address an attacker wrote into a document.`, 'Allow-list destinations (an enum, a pattern or a server-side list), or look the destination up from a record the user chose.');

  const spends = tk.some((x) => MONEY_NOUNS.has(x) || SPENDS.has(x));
  const amt = readOnly || !spends ? undefined : ps.find((p) => AMOUNTS.has(p.key) && isNumber(p.s) && p.s.maximum === undefined && p.s.exclusiveMaximum === undefined);
  if (amt) add('R3', amt.path, `"${amt.path}" has no maximum, so one call can carry any amount.`, 'Set a maximum in the schema and enforce a limit on the server; route anything above it to a person.');

  const runsCode = tk.some((x) => RUNS_CODE.has(x)); const touchesFiles = tk.some((x) => TOUCHES_FILES.has(x));
  const raw = ps.find((p) => ((runsCode && RAW_CODE.has(p.key) && (p.key !== 'query' || /\bsql\b/i.test(desc + ' ' + name))) || (touchesFiles && RAW_PATH.has(p.key))) && isString(p.s) && !fenced(p.s));
  if (raw) add('R6', raw.path, `"${raw.path}" takes raw ${/path|file|dir/.test(raw.key) ? 'paths' : 'commands or code'} from the model. Text the agent reads can steer what runs or which file is touched.`, 'Offer narrow operations instead of a raw string, or restrict it to an allow-list and a sandbox with no secrets.');

  if (!strong) { const imp = IMPERATIVE.find((r) => r.test(desc)); if (imp) add('R5', (desc.match(imp) ?? [''])[0], 'The description gives the model orders. Usually harmless usage notes, but it means descriptions steer the model, and a changed description would steer it somewhere else.', 'Keep descriptions factual, and pin and review them like code: a description change should be a reviewed change.'); }
  return f;
}

const toolList = (j: any): any[] => {
  const l = Array.isArray(j) ? j : j?.result?.tools ?? j?.tools ?? (j && typeof j === 'object' && 'name' in j ? [j] : []);
  return Array.isArray(l) ? l : [];
};

/** Takes JSON, or an agent's whole answer with the JSON in code blocks or between sentences. */
export function parseTools(input: string): Tool[] {
  const read = (text: string): any[] => { try { return toolList(JSON.parse(text)); } catch { return []; } };
  let arr = read(input);
  if (!arr.length) arr = [...input.matchAll(/^\s*`{3,}\w*[ \t]*\n([\s\S]*?)^\s*`{3,}/gm)].flatMap((m) => read(m[1]));
  if (!arr.length) arr = read(input.slice(input.search(/[[{]/), Math.max(input.lastIndexOf(']'), input.lastIndexOf('}')) + 1));
  const tools = arr.filter((t: any) => t && typeof t.name === 'string').map((t: any) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema ?? t.input_schema ?? t.parameters, annotations: t.annotations }));
  if (!tools.length) throw new Error('No tools found');
  return tools;
}

export function checkTools(tools: Tool[]): Finding[] {
  return tools.flatMap(checkTool).sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
}
