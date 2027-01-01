import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, notesFor, unreadIn } from '../src/check.js';
import { feed, mail } from './samples.js';

/** Answers like Gmail does for these accounts, and counts the questions. */
function gmail(accounts, { past = 401 } = {}) {
  const fetcher = async (url) => {
    fetcher.asked += 1;
    const index = Number(url.match(/\/u\/(\d+)\//)[1]);
    const account = accounts[index] ?? (past === 'first' ? accounts[0] : null);
    if (account instanceof Error) throw account;
    return account ? new Response(feed(account[0], account[1], { index })) : new Response('Unauthorized', { status: 401 });
  };
  fetcher.asked = 0;
  return fetcher;
}

test('the first look finds all accounts and announces nothing', async () => {
  const { state, fresh } = await check(null, { fetcher: gmail([['a@x.test', [mail(1)]], ['b@x.test', [mail(2), mail(3)]]]) });
  assert.equal(state.status, 'ok');
  assert.equal(unreadIn(state), 3);
  assert.deepEqual(state.accounts.map((a) => [a.index, a.email]), [[0, 'a@x.test'], [1, 'b@x.test']]);
  assert.deepEqual(fresh, []);
});
test('stops when Gmail shows the first account again', async () => {
  const { state } = await check(null, { fetcher: gmail([['a@x.test', []]], { past: 'first' }) });
  assert.equal(state.accounts.length, 1);
});
test('announces newly arrived mail once, and no old mail that comes back', async () => {
  const one = (await check(null, { fetcher: gmail([['a@x.test', [mail(5)]]]) })).state;
  const two = await check(one, { fetcher: gmail([['a@x.test', [mail(5), mail(6), mail(2)]]]) });
  assert.deepEqual(two.fresh.map((m) => m.subject), ['Subject 6']);
  const three = await check(two.state, { fetcher: gmail([['a@x.test', [mail(5), mail(6)]]]) });
  assert.deepEqual(three.fresh, []);
  const read = await check(three.state, { fetcher: gmail([['a@x.test', []]]) });
  assert.deepEqual((await check(read.state, { fetcher: gmail([['a@x.test', [mail(6)]]]) })).fresh, [], 'marked as unread again');
});
test('asks only for known accounts, unless it searches', async () => {
  const fetcher = gmail([['a@x.test', []], ['b@x.test', []]]);
  const first = (await check(null, { fetcher: gmail([['a@x.test', []]]) })).state;
  assert.equal((await check(first, { fetcher })).state.accounts.length, 1);
  assert.equal(fetcher.asked, 1);
  assert.equal((await check(first, { fetcher, search: true })).state.accounts.length, 2);
});
test('tells signed out from offline, and keeps the emails while offline', async () => {
  assert.equal((await check(null, { fetcher: gmail([]) })).state.status, 'out');
  const before = (await check(null, { fetcher: gmail([['a@x.test', [mail(1)]]]) })).state;
  for (const answer of [() => Promise.reject(new TypeError('offline')), async () => new Response('', { status: 500 }), async () => new Response('<html>')]) {
    const { state, fresh } = await check(before, { fetcher: answer });
    assert.equal(state.status, 'offline');
    assert.equal(unreadIn(state), 1);
    assert.deepEqual(fresh, []);
  }
  assert.equal((await check(before, { fetcher: gmail([]) })).state.status, 'out');
});
test('writes notifications that respect the privacy setting', () => {
  assert.deepEqual(notesFor([], true), []);
  assert.deepEqual(notesFor([mail(1, { link: 'L' })], true), [{ title: 'Sender 1', message: 'Subject 1', link: 'L' }]);
  const secret = JSON.stringify(notesFor([mail(1), mail(2)], false));
  assert.ok(!/Sender|Subject/.test(secret));
  assert.deepEqual(notesFor([1, 2, 3, 4].map((n) => mail(n)), true).map((n) => n.title), ['4 new emails']);
});
