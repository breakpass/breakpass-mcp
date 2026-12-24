import { open, type FileHandle } from 'node:fs/promises';
import { checkAnnotations, type AnnotationRuleId } from './annotations';
import { CHECKLIST } from './checklist';
import { checkTools, parseTools, type RuleId, type Severity, type Tool } from './rules';

const MAX_BYTES = 2_000_000;
const ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];

export interface Finding {
  rule: RuleId | AnnotationRuleId;
  severity: Severity;
  tool: string;
  title: string;
  why: string;
  fix: string;
  checklist: { number: number; title: string; url: string };
}

/** An error whose message is written for the person, and safe to show. */
export class InputError extends Error {}

/** Definitions come from servers we don't know. Keep their text on one line and short, so it can't pass for our own output. */
export const plain = (s: string, max = 200) => {
  const one = s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').trim();
  return one.length > max ? one.slice(0, max) + '…' : one;
};

const PATH_INPUT = /(^|[.\]])(file_?path|path|directory|dir)$/i;
const URL_INPUT = /ur[il]|endpoint|webhook|host/i;

/** The check in the public list that covers a finding. */
function checkNumber(rule: Finding['rule'], match: string): number {
  switch (rule) {
    case 'R1': return 5;
    case 'R5s': return 12;
    case 'R5': return 15;
    case 'R4': return URL_INPUT.test(match) ? 19 : 16;
    case 'R6': return PATH_INPUT.test(match) ? 18 : 17;
    default: return 20;
  }
}

export function check(tools: Tool[]): Finding[] {
  return [...checkTools(tools), ...tools.flatMap(checkAnnotations)]
    .map((f): Finding => {
      const { number, title, url } = CHECKLIST[checkNumber(f.rule, f.match) - 1]!;
      // Names go into the sentence that explains the finding. Cut them first, so a long one can't write its own.
      const why = [f.tool, f.match].reduce((d, name) => (name ? d.replaceAll(name, () => plain(name, 80)) : d), f.detail);
      return { rule: f.rule, severity: f.severity, tool: plain(f.tool), title: f.title, why: plain(why, 700), fix: f.fix, checklist: { number, title, url } };
    })
    .sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
}

export interface ToolList {
  tools: Tool[];
  /** The server said it has more pages of tools than this one. */
  partial: boolean;
}

export function readTools(input: unknown): ToolList {
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  if (text.length > MAX_BYTES) throw new InputError('That is over 2 MB. Check the tools in smaller groups.');
  let partial: boolean;
  let readable: string;
  // When parseTools finds no tools it looks for JSON inside other text, and thousands of blank lines would make that
  // search take hours. So it never gets any.
  try {
    const answer = JSON.parse(text);
    partial = [answer?.nextCursor, answer?.result?.nextCursor].some((c) => c !== undefined && c !== null);
    readable = JSON.stringify(answer).replace(/[\p{Zl}\p{Zp}]/gu, ' ');
  } catch {
    partial = /"nextCursor"\s*:\s*"/.test(text);
    readable = text.split(/[\r\n\p{Zl}\p{Zp}]/u).filter((line) => line.trim()).join('\n');
  }
  let tools: Tool[] = [];
  try {
    tools = parseTools(readable);
  } catch {}
  // Many files hold objects with a name. Only tools have an input schema.
  if (!tools.some((t) => t.inputSchema)) throw new InputError('No tools found. Pass the "tools" array from a tools/list answer, where each tool has a name, description and inputSchema.');
  return { tools, partial };
}

/** Reads tool definitions from a JSON file. Nothing from a file without tools is repeated back. */
export async function readToolsFile(path: string): Promise<ToolList> {
  // On Windows, opening a path that starts with two slashes sends the person's sign-in to that server.
  if (/^[\\/]{2}/.test(path)) throw new InputError('Network paths are not allowed. Use a file on this computer.');
  if (!/\.json$/i.test(path)) throw new InputError('Only .json files can be read.');
  let file: FileHandle;
  try {
    file = await open(path, 'r');
  } catch {
    throw new InputError("Couldn't open that file. Check the path, and use the full path if you gave a relative one.");
  }
  try {
    const info = await file.stat();
    if (!info.isFile()) throw new InputError("That path isn't a file.");
    if (info.size > MAX_BYTES) throw new InputError('That file is over 2 MB. Check the tools in smaller groups.');
    // trimStart also drops the byte order mark some Windows editors add.
    return readTools((await file.readFile('utf8')).trimStart());
  } finally {
    await file.close();
  }
}
