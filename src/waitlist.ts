import { version } from '../package.json';

export const WAITLIST_URL = 'https://breakpass.dev/waitlist/';
const ENDPOINT = 'https://breakpass.dev/api/book';

export interface Signup { work_email: string; company_or_url: string; scope: string }
export type SignupResult = { ok: true; id: string } | { ok: false; message: string };

const PROBLEMS: Record<number, string> = {
  400: "Breakpass didn't accept that email address. Check it and try again.",
  429: 'Too many signups from this network in the last hour. Try again later.',
};

/** Sends one signup to the same address as the form on breakpass.dev. Only the three answers and the source are sent. */
export async function joinWaitlist(s: Signup, send: typeof fetch): Promise<SignupResult> {
  const instead = ` You can also join at ${WAITLIST_URL}`;
  try {
    const r = await send(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': `breakpass-mcp/${version}` },
      body: JSON.stringify({ email: s.work_email, plan: 'demo', target: `${s.company_or_url} (scope: ${s.scope})`, source: 'Breakpass MCP server, priority' }),
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) return { ok: false, message: (PROBLEMS[r.status] ?? `The waitlist answered with an error (${r.status}), so the signup may not have been saved.`) + instead };
    const body = (await r.json()) as { ok?: unknown; id?: unknown } | null;
    if (body?.ok !== true) throw new Error('unexpected answer');
    return { ok: true, id: typeof body.id === 'string' ? body.id : '' };
  } catch {
    return { ok: false, message: "Couldn't confirm the signup with breakpass.dev. It may not have been saved." + instead };
  }
}
