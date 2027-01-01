import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, refusal } from '../src/act.js';
import { check, unreadIn, withoutDone, nameOf } from '../src/check.js';
import { feed, mail } from './samples.js';

const tokens = async () => ['AT'];
const good = `)]}'\n20&[null,[[null,null]]]`;
const bad = `)]}'\n50&[null,[[null,[null,"Invalid action token",10]]]]`;

test('sends the action with the key and the token', async () => {
  const sent = [];
  const fetcher = async (url, options) => {
    if (options.method !== 'POST') return new Response(url.endsWith('/s/') ? '<meta http-equiv="refresh" content="0; url=/mail/u/3/x?a=1&amp;b=2">' : 'GM_ID_KEY="k"');
    sent.push([new URL(url), JSON.parse(options.body.get('s_jr'))]);
    return new Response(good);
  };
  assert.equal(await act('trash', 3, '18ab', { fetcher, tokens }), 'ok');
  const [[url, body]] = sent;
  assert.equal(url.pathname, '/mail/u/3/s/');
  assert.deepEqual([url.searchParams.get('ik'), url.searchParams.get('at')], ['k', 'AT']);
  assert.deepEqual(body[1][0][3], [null, 9, '18ab', '18ab', 'l:all', [], [], null]);
});
test('never follows a page to another site, and never sends nonsense', async () => {
  const asked = [];
  const fetcher = async (url) => { asked.push(url); return new Response('<meta http-equiv="refresh" content="0; url=https://evil.test/">'); };
  assert.equal(await act('read', 4, '1', { fetcher, tokens }), 'failed: Gmail gave no key');
  assert.ok(asked.every((u) => u.startsWith('https://mail.google.com/')));
  asked.length = 0;
  for (const args of [['burn', 0, '1'], ['toString', 0, '1'], ['read', '0', '1'], ['read', -1, '1'], ['read', 0, '1"]']]) assert.equal(await act(...args, { fetcher, tokens }), 'failed');
  assert.equal(asked.length, 0);
});
test('says when Gmail must be opened first', async () => {
  assert.equal(await act('read', 5, '1', { fetcher: async () => new Response('ID_KEY="k"'), tokens: async () => [] }), 'open');
});
test('recognizes a refusal', () => {
  assert.equal(refusal(good), null);
  assert.equal(refusal(bad), 'Invalid action token');
  for (const odd of ['', '<html>Sign in</html>', 'https://mail.google.com/spreauth']) assert.ok(refusal(odd));
});
test('leaves out emails just dealt with, for a while', async () => {
  const { state } = await check(null, { fetcher: async (url) => (url.includes('/u/0/') ? new Response(feed('a@x.test', [mail(1), mail(2)], { unread: 30 })) : new Response('', { status: 401 })) });
  const done = { [nameOf(state.accounts[0], state.accounts[0].mails[0])]: 1000 };
  const left = withoutDone(state, done, 2000);
  assert.deepEqual([left.accounts[0].mails.length, unreadIn(left)], [1, 29]);
  assert.equal(unreadIn(withoutDone(left, done, 2000)), 29, 'not counted twice');
  assert.equal(unreadIn(withoutDone(state, done, 1000 + 6 * 60_000)), 30, 'comes back if Gmail still has it');
});
test('tries each token, and asks for approval when Gmail wants it', async () => {
  const used = [];
  const fetcher = async (url, options) => {
    if (options.method !== 'POST') return new Response('ID_KEY="k"');
    used.push(new URL(url).searchParams.get('at'));
    return new Response(used.at(-1) === 'new' ? good : bad);
  };
  assert.equal(await act('read', 6, '1', { fetcher, tokens: async () => ['old', 'new'] }), 'ok');
  assert.deepEqual(used, ['old', 'new']);
  const page = '<script>location="https://mail.google.com/mail/u/7/spreauth"</script>';
  assert.equal(await act('read', 7, '1', { fetcher: async () => new Response(page), tokens }), 'allow');
  assert.equal(await act('read', 7, '1', { fetcher: async (url, o) => new Response(o.method === 'POST' ? page : 'ID_KEY="k"'), tokens }), 'allow');
  assert.equal(refusal(`)]}'\n20&[null,[["see /spreauth",null]]]`), null, 'words in an email are not a refusal');
});
