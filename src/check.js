// Asks Gmail for unread emails and works out which ones are new. No browser features here, so it can be tested alone.
import { feedUrl, parseFeed } from './feed.js';

export const MAX_ACCOUNTS = 8;

/** The feed of one signed-in account, or null if nobody is signed in there. */
async function readAccount(index, fetcher) {
  const response = await fetcher(feedUrl(index), { credentials: 'include', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  // Gmail answers 401, or sends people to its sign-in page.
  if (response.status === 401 || response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) return null;
  if (!response.ok) throw new Error(`Gmail answered ${response.status}`);
  return { index, ...parseFeed(await response.text(), index) };
}

/**
 * before: the last result, or null. Returns { state: { status, accounts, checked }, fresh: mails that just arrived }.
 * status is ok, out (signed out) or offline, which keeps the last known emails.
 * search also looks for accounts that were added since; otherwise only the known ones are asked.
 */
export async function check(before, { fetcher = fetch, search = false, now = Date.now() } = {}) {
  const known = before?.accounts ?? [];
  const limit = search || !known.length ? MAX_ACCOUNTS : known.length;
  const accounts = [];
  try {
    for (let index = 0; index < limit; index += 1) {
      const account = await readAccount(index, fetcher);
      // Past the last account, Gmail may show the first one again.
      if (!account || accounts.some((a) => a.email === account.email)) break;
      accounts.push(account);
    }
  } catch {
    return { state: { status: 'offline', accounts: known, checked: before?.checked ?? 0 }, fresh: [] };
  }
  const fresh = [];
  for (const account of accounts) {
    const old = known.find((a) => a.email === account.email);
    const latest = Math.max(0, ...account.mails.map((m) => m.at));
    // Older emails can reappear in the list when newer ones are read, so only the time tells what is new.
    if (old) fresh.push(...account.mails.filter((m) => m.at > old.latest));
    account.latest = Math.max(old?.latest ?? 0, latest);
  }
  return { state: { status: accounts.length ? 'ok' : 'out', accounts, checked: now }, fresh: fresh.sort((a, b) => b.at - a.at) };
}

const HIDE_FOR = 5 * 60_000;
export const nameOf = (account, mail) => `${account.email}|${mail.id}|${mail.at}`;
/** done: { name: time } of emails just dealt with. Gmail's feed can list them a little longer, so they are left out here. */
export function withoutDone(state, done, now = Date.now()) {
  const gone = (account, mail) => now - (done[nameOf(account, mail)] ?? -Infinity) < HIDE_FOR;
  return { ...state, accounts: state.accounts.map((account) => {
    const mails = account.mails.filter((m) => !gone(account, m));
    return { ...account, mails, unread: Math.max(mails.length, account.unread - (account.mails.length - mails.length)) };
  }) };
}
export const stillDone = (done, now = Date.now()) => Object.fromEntries(Object.entries(done).filter(([, at]) => now - at < HIDE_FOR));

export const unreadIn = (state) => (state?.accounts ?? []).reduce((sum, a) => sum + a.unread, 0);

/** What to put in notifications: up to three emails one by one, more as a single line. */
export function notesFor(fresh, details) {
  if (!fresh.length) return [];
  if (!details || fresh.length > 3) return [{ title: fresh.length === 1 ? 'New email' : `${fresh.length} new emails`, message: details ? [...new Set(fresh.map((m) => m.from))].slice(0, 4).join(', ') : 'Click to open Gmail', link: null }];
  return fresh.map((m) => ({ title: m.from || 'New email', message: m.subject || '(no subject)', link: m.link }));
}
