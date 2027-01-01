// Marks an email as read, deletes it or reports it as spam, the way Gmail's own page does.
// Google does not document this, so every doubt counts as a failure and the next check shows what is true.
// The shape of the request was learned from Notifier for Gmail (github.com/inbasic/ignotifier).
import { GMAIL } from './feed.js';

export const ACTIONS = { read: 3, spam: 7, trash: 9 };
const base = (index) => `${GMAIL}/mail/u/${index}/`;
const keys = new Map();
/** Gmail's own page where a person allows simple requests like these for an account. Some accounts need it once. */
export const allowUrl = (index) => `${base(index)}spreauth`;
const ALLOW = 'Gmail wants to be asked first';

async function ask(url, fetcher, options = {}) {
  const response = await fetcher(url, { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(20_000), ...options });
  if (!response.ok) throw new Error(`Gmail answered ${response.status}`);
  const answer = await response.text();
  return response.url?.includes('/spreauth') ? `/spreauth ${answer}` : answer;
}

/** The key Gmail puts in its page for this account. The page may first point to another one. */
async function readKey(index, fetcher) {
  let url = `${base(index)}s/`;
  for (let hop = 0; hop < 4; hop += 1) {
    const page = await ask(url, fetcher);
    const key = page.match(/ID_KEY\s*=\s*['"]([^'"]+)['"]/)?.[1];
    if (key) return key;
    if (page.includes('/spreauth')) throw new Error(ALLOW);
    const meta = page.match(/<meta\s[^>]*http-equiv=["']?refresh[^>]*>/i)?.[0];
    const next = meta?.match(/url=['"]?([^'">\s]+)/i)?.[1];
    if (!next) break;
    const to = new URL(next.replaceAll('&amp;', '&'), url);
    if (to.origin !== GMAIL) break;
    url = to.href;
  }
  throw new Error('Gmail gave no key');
}

/** Why Gmail refused, or null. It answers 200 either way: lengths and JSON lists, with [null, "reason", code] in a refused one. */
export function refusal(answer) {
  if (!answer.trim()) return 'Empty answer';
  // Real answers start with )]}' and may hold any email's text, so only other pages are searched for the link.
  if (!/^\s*(\)\]\}'|\d+&\[)/.test(answer) && answer.includes('/spreauth')) return ALLOW;
  if (/^\s*</.test(answer)) return 'A page instead of an answer';
  for (const part of answer.replace(/^\)\]\}'\s*/, '').split(/(?<=^|\])\s*\d+&(?=\[)/)) {
    let list;
    try { list = JSON.parse(part); } catch { continue; }
    for (const item of Array.isArray(list?.[1]) ? list[1] : []) {
      const why = Array.isArray(item) ? item[1] : null;
      if (Array.isArray(why) && typeof why[1] === 'string' && typeof why[2] === 'number') return why[1];
    }
  }
  return null;
}

/**
 * tokens: gives Gmail's action tokens for an account. Gmail can keep an old one next to the good one, so each is tried.
 * Returns 'ok', 'open' (Gmail must be opened first), 'allow' (see allowUrl) or 'failed: why'.
 */
export async function act(action, index, thread, { fetcher = fetch, tokens }) {
  if (!Object.hasOwn(ACTIONS, action) || !Number.isInteger(index) || index < 0 || !/^[\da-f]+$/i.test(thread)) return 'failed';
  // A second try with a new key, in case the kept one is too old.
  let reason = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const key = keys.get(index) ?? await readKey(index, fetcher);
      const all = [...new Set(await tokens(index))];
      if (!all.length) return 'open';
      const nothing = [null, null, null, null, null, null, [null, true, false]];
      let why;
      for (const at of all) {
        const body = new FormData();
        body.append('s_jr', JSON.stringify([null, [[null, null, null, [null, ACTIONS[action], thread, thread, 'l:all', [], [], null]], nothing, nothing], 2, null, null, null, key]));
        const query = new URLSearchParams({ v: 'or', ik: key, at, subui: 'chrome', hl: 'en', ts: Date.now() });
        why = refusal(await ask(`${base(index)}s/?${query}`, fetcher, { method: 'POST', body }));
        if (!why) {
          keys.set(index, key);
          return 'ok';
        }
      }
      throw new Error(why);
    } catch (err) {
      keys.delete(index);
      if (err.message === ALLOW) return 'allow';
      reason = err.message;
      console.warn('Gmail action failed:', err.message);
    }
  }
  return `failed: ${reason.slice(0, 120)}`;
}
