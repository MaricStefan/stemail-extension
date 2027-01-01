// Loads the built extension into a hidden Chrome or Edge with an empty profile. Your own browser is not touched.
// node test/chrome.js [chrome|msedge]
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { mail } from './samples.js';
import { pretendGmail } from './server.js';

const channel = process.argv[2] ?? 'chrome';
const folder = mkdtempSync(join(tmpdir(), 'stemail-ext-'));
mkdirSync('shots', { recursive: true });
const gmail = await pretendGmail(folder);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (test, what) => { for (let i = 0; i < 100; i += 1) { if (await test()) return; await wait(100); } throw new Error(`Timed out: ${what}`); };
let context;
try {
  context = await chromium.launchPersistentContext(join(folder, 'profile'), {
    channel, headless: true, ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--ignore-certificate-errors', `--host-resolver-rules=MAP mail.google.com:443 127.0.0.1:${gmail.port}`],
  });
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send('Extensions.loadUnpacked', { path: resolve('dist/chrome') });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const button = () => worker.evaluate(async () => ({ title: await chrome.action.getTitle({}), badge: await chrome.action.getBadgeText({}) }));
  const notes = () => worker.evaluate(async () => Object.keys(await chrome.notifications.getAll()));
  const problems = [];
  const popup = async () => {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto(`chrome-extension://${id}/popup.html`);
    return page;
  };

  // Nobody is signed in.
  await until(async () => (await button()).badge === '!', 'the signed-out mark');
  assert.match((await button()).title, /Sign in/);
  let page = await popup();
  await page.getByRole('button', { name: 'Sign in to Gmail' }).waitFor();
  await page.screenshot({ path: `shots/${channel}-1-signed-out.png` });

  // Signed in, with two accounts.
  const tab = await context.newPage();
  await tab.goto('https://mail.google.com/signin');
  const evil = '<img src=x onerror="document.title=1"><b>Bold</b>';
  const now = Date.now();
  gmail.accounts = [
    { email: 'mila@example.test', unread: 24, mails: [mail(1, { from: 'Jonas Weber', subject: 'Site plan, second pass', preview: 'Hi Mila, I moved the entrance to the north side so the path no longer crosses', at: now - 3_600_000 }), mail(2, { from: 'Ana Ilić', subject: 'Nedelja kod mame?', preview: 'Ćao Mila, da li dolazite u nedelju?', at: now - 7_200_000 }), mail(3, { from: 'City Library', subject: evil, preview: 'The book you reserved is waiting', at: now - 2 * 86_400_000 })] },
    { email: 'work@example.test', mails: [mail(4, { from: 'Tara Okafor', subject: 'Thursday moved to 14:00', preview: 'The client asked for an hour later', at: now - 9 * 86_400_000 })] },
  ];
  await page.getByRole('button', { name: 'Check now' }).click();
  await page.getByRole('heading', { name: '25 unread' }).waitFor();
  assert.deepEqual(await button(), { title: '25 unread emails', badge: '' });
  assert.equal(await page.locator('.mail').count(), 4);
  assert.equal(await page.locator('.mail img, .mail b').count(), 0, 'markup stays text');
  await page.getByText(evil).waitFor();
  await page.getByRole('button', { name: '21 more in Gmail' }).waitFor();
  assert.deepEqual(await notes(), [], 'nothing announced on the first look');
  await page.locator('#again:not(.busy)').waitFor();
  await page.screenshot({ path: `shots/${channel}-2-mail.png` });

  // New mail, found by the timer.
  gmail.accounts[0].mails.unshift(mail(9, { from: 'Henrik Dahl', subject: 'Photos', at: now }));
  gmail.accounts[0].unread = 25;
  await worker.evaluate(() => chrome.alarms.onAlarm.dispatch({ name: 'check' }));
  await until(async () => (await notes()).length === 1, 'a notification');
  assert.match((await notes())[0], /\|https:\/\/mail\.google\.com\/mail\/u\/0\?account_id=mila%40example\.test&message_id=9/);
  await page.getByText('Henrik Dahl').waitFor();
  assert.equal((await worker.evaluate(() => chrome.alarms.getAll()))[0].periodInMinutes, 1);

  // Actions: the email leaves the list although the feed still has it.
  const row = (words) => page.locator('.row', { hasText: words });
  const deal = async (words, what) => { await row(words).hover(); await row(words).getByRole('button', { name: new RegExp(`^${what}`) }).click(); };
  await row('Henrik Dahl').hover();
  await page.screenshot({ path: `shots/${channel}-6-actions.png` });
  await deal('Henrik Dahl', 'Mark as read');
  await page.locator('.row.read', { hasText: 'Henrik Dahl' }).waitFor();
  assert.equal(await row('Henrik Dahl').locator('.acts, em').count(), 0);
  await page.getByRole('heading', { name: '25 unread' }).waitFor();
  await page.screenshot({ path: `shots/${channel}-9-read.png` });
  await page.getByRole('button', { name: 'Check now' }).click();
  await page.locator('#again:not(.busy)').waitFor();
  assert.equal(await page.locator('.row:not(.read)', { hasText: 'Henrik Dahl' }).count(), 0, 'stays read after a check');
  assert.equal((await button()).title, '25 unread emails');
  await deal('Ana Ilić', 'Delete');
  await deal('Tara Okafor', 'Report spam');
  await page.getByRole('heading', { name: '23 unread' }).waitFor();
  assert.deepEqual(gmail.acted, [{ index: 0, code: 3, thread: '9' }, { index: 0, code: 9, thread: '2' }, { index: 1, code: 7, thread: '4' }]);
  // Refused once: a new key helps. Refused again: the email stays, with a message.
  gmail.refuse = 1;
  await deal('City Library', 'Mark as read');
  await page.locator('.row.read', { hasText: 'City Library' }).waitFor();
  gmail.refuse = 2;
  await deal('Jonas Weber', 'Delete');
  await page.getByText('didn’t accept that. Reason: Invalid action token.').waitFor();
  assert.equal(await row('Jonas Weber').count(), 1);
  assert.equal(gmail.acted.length, 4);
  await page.screenshot({ path: `shots/${channel}-7-refused.png` });
  gmail.refuse = 0;
  // Gmail wants an approval first.
  gmail.approved = false;
  await deal('Jonas Weber', 'Delete');
  await page.getByText('wants your approval once').waitFor();
  await page.screenshot({ path: `shots/${channel}-8-approval.png` });
  assert.equal(await row('Jonas Weber').count(), 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= 600), 'fits without a second scrollbar');
  await page.getByRole('button', { name: 'approval page' }).click();
  await until(() => gmail.opened.includes('/mail/u/0/spreauth'), 'the approval page');
  gmail.approved = true;
  page = await popup();
  await page.locator('#again:not(.busy)').waitFor();
  gmail.accounts[0].mails = gmail.accounts[0].mails.filter((m) => m.from === 'Jonas Weber');
  gmail.accounts[0].unread = 22;
  gmail.accounts[1].mails = [];

  // A click opens that email in Gmail; the account line goes to its own inbox.
  gmail.opened.length = 0;
  await page.getByText('Site plan, second pass').click();
  await until(() => gmail.opened.length, 'the email to open');
  assert.match(gmail.opened[0], /message_id=1&/);
  await until(() => page.isClosed(), 'the popup to close');
  page = await popup();
  await page.getByRole('button', { name: 'work@example.test' }).click();
  await until(() => gmail.opened.some((u) => u.startsWith('/mail/u/1/')), 'the second inbox');

  // Offline keeps the emails.
  page = await popup();
  gmail.down = true;
  await page.getByRole('button', { name: 'Check now' }).click();
  await page.getByText('can’t be reached').waitFor();
  assert.equal(await page.locator('.mail').count(), 1);
  assert.match((await button()).title, /22 unread emails \(Gmail/);
  gmail.down = false;

  // Settings are kept, and emails are not written to disk.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: /Show sender/ }).click();
  await page.getByLabel('Check for mail').selectOption('5');
  await page.getByRole('button', { name: 'Sunset' }).click();
  const before = (await notes()).length;
  await page.getByRole('button', { name: 'Show one' }).click();
  await page.getByText('Sent. If nothing appeared').waitFor();
  assert.equal((await notes()).length, before + 1);
  await page.getByText('Version 0.').waitFor();
  await page.screenshot({ path: `shots/${channel}-3-settings.png` });
  // Zoomed in, there is less room: still one scrollbar.
  await page.setViewportSize({ width: 390, height: 440 });
  await until(() => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'the popup to fit');
  await page.setViewportSize({ width: 390, height: 600 });
  await until(async () => (await worker.evaluate(() => chrome.alarms.getAll()))[0].periodInMinutes === 5, 'the new interval');
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get()), { details: false, every: 5, look: 'sunset' });
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  assert.equal(await page.getByRole('switch', { name: /Show sender/ }).isChecked(), false);
  assert.equal(await page.getByRole('button', { name: 'Sunset' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('#again:not(.busy)').waitFor();
  await page.screenshot({ path: `shots/${channel}-4-sunset.png` });

  // All read.
  for (const a of gmail.accounts) Object.assign(a, { mails: [], unread: 0 });
  await page.getByRole('button', { name: 'Check now' }).click();
  await page.getByRole('heading', { name: 'All caught up' }).waitFor();
  assert.equal((await button()).title, 'No unread emails');

  // What the number looks like on the button.
  await page.evaluate(async () => {
    const { numberIcon } = await import('./icon.js');
    document.body.replaceChildren(...[1, 8, 25, 99, 100].flatMap((n) => [16, 32, 48].map((s) => {
      const c = Object.assign(document.createElement('canvas'), { width: s, height: s });
      c.getContext('2d').putImageData(numberIcon(n, s), 0, 0);
      c.style.cssText = `width:${s * 2}px;image-rendering:pixelated;margin:4px`;
      return c;
    })));
  });
  await page.screenshot({ path: `shots/${channel}-5-numbers.png` });
  assert.deepEqual(problems, []);
  console.log(`${channel} ${context.browser().version()}: all checks passed.`);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await context?.close().catch(() => {});
  gmail.close();
  rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
process.exit();
