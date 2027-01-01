import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decode, gmailLink, parseFeed } from '../src/feed.js';
import { feed, mail } from './samples.js';

test('reads the number, the address and the emails, newest first', () => {
  const got = parseFeed(feed('mila@example.test', [mail(1), mail(2)], { unread: 24 }));
  assert.equal(got.unread, 24);
  assert.equal(got.email, 'mila@example.test');
  assert.deepEqual(got.mails.map((m) => [m.from, m.subject, m.preview]), [['Sender 2', 'Subject 2', 'Preview 2'], ['Sender 1', 'Subject 1', 'Preview 1']]);
  assert.equal(got.mails[0].link, 'https://mail.google.com/mail/u/0?account_id=mila%40example.test&message_id=2&view=conv&extsrc=atom');
});
test('reads an empty inbox and other languages', () => {
  assert.deepEqual(parseFeed(feed('a@b.test', [])), { email: 'a@b.test', unread: 0, mails: [] });
  assert.equal(parseFeed(feed('a@b.test', [], { title: 'Gmail - Пријемно сандуче за a@b.test' })).email, 'a@b.test');
});
test('keeps markup in emails as plain text', () => {
  const [got] = parseFeed(feed('a@b.test', [mail(1, { subject: '<img src=x onerror=alert(1)> </title><fullcount>9</fullcount>', from: 'A & "B" <c>', preview: '&amp;lt; Čćž 🎉' })])).mails;
  assert.equal(got.subject, '<img src=x onerror=alert(1)> </title><fullcount>9</fullcount>');
  assert.equal(got.from, 'A & "B" <c>');
  assert.equal(got.preview, '&amp;lt; Čćž 🎉');
  assert.equal(decode('&#39;&#x1F389;&#0;&#xD800;&nope;'), "'🎉&nope;");
});
test('names the address when the sender has no name', () => {
  assert.equal(parseFeed(feed('a@b.test', [mail(1, { from: '' })])).mails[0].from, 's1@example.test');
});
test('only follows links to Gmail', () => {
  for (const bad of ['https://evil.test/', 'javascript:alert(1)', 'https://mail.google.com.evil.test/', 'https://mail.google.com@evil.test/', 'https://x@mail.google.com/', 'nonsense', '']) assert.equal(gmailLink(bad), null, bad);
  assert.equal(gmailLink('http://mail.google.com/mail'), 'https://mail.google.com/mail');
  assert.equal(parseFeed(feed('a@b.test', [mail(1, { link: 'https://evil.test/' })]), 2).mails[0].link, 'https://mail.google.com/mail/u/2/#inbox');
});
test('refuses pages that are not a feed', () => {
  assert.throws(() => parseFeed('<html><body>Sign in</body></html>'));
  assert.throws(() => parseFeed('<feed version="0.3"><title>x</title></feed>'));
});
