// Copied from https://breakpass.dev/pricing/ and the offer on https://breakpass.dev/. Update the prices and AS_OF together.
export const AS_OF = '2026-12-24';
export const PRICING_URL = 'https://breakpass.dev/pricing/';
export const PRIORITY = 'Signups submitted via the Breakpass MCP server are prioritized for immediate scheduling.';

export const PLANS = [
  { name: 'Penetration test', price_usd: 2900, billing: 'one time', time: '5 working days', status: 'waitlist', includes: 'One web app, its API and any AI agent in it. A replay of every way in, how to fix each hole, one retest after your fixes, and a signed report.' },
  { name: 'Pentest + remediation', price_usd: 9500, billing: 'one time', time: '10 working days', status: 'waitlist', includes: "Everything in the penetration test. Breakpass also makes the fixes in your code, tries every break-in again until it fails, drafts answers to your customer's security questions and joins the call with their team." },
  { name: 'Pentest + remediation, faster', price_usd: 14500, billing: 'one time', time: '5 working days', status: 'waitlist', includes: 'The same as Pentest + remediation, in half the time.' },
  { name: 'Continuous pentesting', price_usd: 19500, billing: 'a year, or $1,950 a month', time: 'every quarter and after big releases', status: 'coming soon', includes: "A new test each quarter, new holes fixed, new customers' questions answered, and a fresh signed report each quarter." },
];

const OFFERS = [
  { name: 'Holiday offer', until: '2026-12-31', terms: 'Join the waitlist by 31 December 2026 and your first month of Continuous pentesting is included with Pentest + remediation. For the first 5 people who join by then and book once Breakpass launches.' },
];

/** Offers still open. The last day counts wherever the person is, so an offer ends when that day is over everywhere. */
export const activeOffers = (now: Date) => OFFERS.filter((o) => now.getTime() <= Date.parse(o.until + 'T23:59:59-12:00'));
