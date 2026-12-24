// Checks on tool annotations (readOnlyHint and destructiveHint). These are extra to the free check on breakpass.dev,
// whose rules are in rules.ts. The two are kept apart so rules.ts stays an exact copy.
// A match is a name that disagrees with a hint. It's worth a look, not proof of a problem.
import { tokens, type Severity, type Tool } from './rules';

export type AnnotationRuleId = 'A1' | 'A2' | 'A3';
export interface AnnotationFinding { rule: AnnotationRuleId; severity: Severity; tool: string; title: string; detail: string; fix: string; match: string }

const DESTROYS = new Set(['delete', 'destroy', 'purge', 'wipe', 'erase', 'overwrite', 'revoke', 'uninstall', 'terminate']);
/** These change something only as the first word: "update_user" does, "price_update" may not. */
const CHANGES_FIRST = new Set(['remove', 'send', 'publish', 'deploy', 'invite', 'withdraw', 'update', 'insert']);
/** "deploy_status" only reads, and "remove_background" returns a new picture. */
const NOT_AFTER = new Set(['status', 'history', 'info', 'facts', 'by', 'later', 'band', 'rate', 'log', 'logs', 'list', 'plan', 'preview', 'link', 'check', 'background', 'duplicates', 'duplicate', 'pages', 'page', 'metadata', 'whitespace', 'noise', 'watermark']);
/** Common words that change something only next to certain others: "pay_invoice" pays, "pay_stats" and "net_pay" are about salaries. */
const MONEY = ['payment', 'payments', 'payout', 'refund', 'transfer', 'charge', 'invoice', 'invoices', 'bill', 'bills', 'order', 'funds', 'money', 'vendor', 'supplier', 'contractor', 'employee', 'customer', 'card', 'trade', 'swap'];
const CHANGES_WITH: Record<string, Set<string>> = {
  pay: new Set(MONEY), transfer: new Set([...MONEY, 'ownership']), refund: new Set(MONEY), charge: new Set(MONEY), execute: new Set(MONEY),
  create: new Set(['payment', 'payout', 'refund', 'transfer', 'charge']),
  grant: new Set(['access', 'role', 'permission', 'permissions']),
  merge: new Set(['pull', 'pr', 'branch']),
  post: new Set(['message', 'comment', 'tweet', 'reply']),
  drop: new Set(['table', 'database', 'db', 'collection', 'index', 'schema', 'column', 'view']),
};
const NOT_WITH = new Set(['policy', 'quote', 'fee', 'fees', 'link', 'intent']);
// "get_update_status" and "list_deleted" only read, so a reading verb that comes first decides.
const READS = new Set(['get', 'list', 'search', 'read', 'fetch', 'find', 'query', 'describe', 'retrieve', 'view', 'show', 'check', 'count', 'lookup', 'preview', 'validate', 'verify', 'estimate', 'explain', 'track', 'calculate', 'simulate', 'draft', 'test', 'compare', 'prepare', 'build', 'propose', 'plan']);

function changingVerb(name: string): string | undefined {
  const words = tokens(name);
  const [first = '', ...rest] = words;
  const objects = Object.hasOwn(CHANGES_WITH, first) ? CHANGES_WITH[first] : undefined;
  // The next word or the last one says what the name is about: "deploy_status" is a status, "pay_invoice_by_id" still pays.
  const about = [rest[0] ?? '', rest.at(-1) ?? ''];
  if (objects) return (!rest.length || rest.some((w) => objects.has(w))) && !about.some((w) => NOT_AFTER.has(w) || NOT_WITH.has(w)) ? first : undefined;
  if (CHANGES_FIRST.has(first)) return about.some((w) => NOT_AFTER.has(w)) ? undefined : first;
  const verb = words.find((w) => DESTROYS.has(w) || READS.has(w));
  return verb && DESTROYS.has(verb) ? verb : undefined;
}

export function checkAnnotations(tool: Tool): AnnotationFinding[] {
  const verb = changingVerb(tool.name);
  if (!verb) return [];
  const { readOnlyHint, destructiveHint } = tool.annotations ?? {};
  const finding = (rule: AnnotationRuleId, severity: Severity, title: string, detail: string, fix: string): AnnotationFinding[] => [{ rule, severity, tool: tool.name, title, detail, fix, match: verb }];

  if (readOnlyHint === true)
    return finding('A1', 'medium', 'Says it only reads, but its name says it changes something', `"${tool.name}" sets readOnlyHint to true, and "${verb}" usually changes something. Many clients run read-only tools without asking, so a wrong hint takes the person out of the loop.`, 'If the tool changes anything, set readOnlyHint to false and set destructiveHint to match what it does. If it really only reads, rename it.');
  if (!DESTROYS.has(verb) && verb !== 'drop') return [];
  if (destructiveHint === false)
    return finding('A2', 'medium', "Says it isn't destructive, but its name says it is", `"${tool.name}" sets destructiveHint to false, and "${verb}" usually can't be undone. A client that trusts the hint may skip its warning.`, 'Set destructiveHint to true, unless the change can be undone. Hints are only hints, so enforce approval in the server too.');
  if (destructiveHint !== true)
    return finding('A3', 'low', "Doesn't say that it's destructive", `"${tool.name}" looks destructive and has no destructiveHint. The specification says to assume the worst when it's missing, but not every client does.`, 'Set destructiveHint to true so clients can warn the person before the call.');
  return [];
}
