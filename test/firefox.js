// Loads the built extension into a hidden Firefox with an empty profile, over Firefox's own test connection (Marionette).
// Set FIREFOX to the program to use; otherwise Playwright's copy is taken.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mail } from './samples.js';
import { pretendGmail } from './server.js';

const program = process.env.FIREFOX ?? join(process.env.LOCALAPPDATA, 'ms-playwright/firefox-1589/firefox/firefox.exe');
const ID = 'stemail-for-gmail@maricstefan.github.io';
const folder = mkdtempSync(join(tmpdir(), 'stemail-fox-'));
const profile = join(folder, 'profile');
mkdirSync(profile);
mkdirSync('shots', { recursive: true });
const gmail = await pretendGmail(folder);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (test, what) => { for (let i = 0; i < 100; i += 1) { if (await test()) return; await wait(100); } throw new Error(`Timed out: ${what}`); };

// A small proxy that leads mail.google.com to the pretend one and nothing else anywhere.
const proxy = createServer((client) => {
  client.on('error', () => {});
  client.once('data', (head) => {
    if (!String(head).startsWith('CONNECT mail.google.com:443')) return client.destroy();
    const target = connect(gmail.port, '127.0.0.1', () => { client.write('HTTP/1.1 200 OK\r\n\r\n'); client.pipe(target).pipe(client); });
    return target.on('error', () => client.destroy());
  });
});
proxy.listen(0, '127.0.0.1');
await new Promise((r) => { proxy.once('listening', r); });
const free = createServer().listen(0, '127.0.0.1');
await new Promise((r) => { free.once('listening', r); });
const port = free.address().port;
await new Promise((r) => { free.close(r); });
const prefs = { 'marionette.port': port, 'network.proxy.type': 1, 'network.proxy.ssl': '127.0.0.1', 'network.proxy.ssl_port': proxy.address().port, 'network.proxy.http': '127.0.0.1', 'network.proxy.http_port': proxy.address().port, 'browser.shell.checkDefaultBrowser': false, 'datareporting.policy.dataSubmissionEnabled': false, 'xpinstall.signatures.required': false };
writeFileSync(join(profile, 'user.js'), Object.entries(prefs).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));

const fox = spawn(program, ['-headless', '-marionette', '-no-remote', '-profile', profile], { stdio: 'ignore', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
let socket;
let serial = 0;
const waiting = new Map();
const call = (name, params = {}) => new Promise((done, fail) => {
  serial += 1;
  waiting.set(serial, [done, fail]);
  const body = JSON.stringify([0, serial, name, params]);
  socket.write(`${Buffer.byteLength(body)}:${body}`);
});
const js = async (script, ...args) => (await call('WebDriver:ExecuteAsyncScript', { script: `const done = arguments[arguments.length - 1]; (async (...args) => { ${script} })(...arguments).then((v) => done({ v }), (e) => done({ e: String(e) }));`, args })).value;
const run = async (...a) => { const r = await js(...a); if (r.e) throw new Error(r.e); return r.v; };
const shot = async (name) => writeFileSync(`shots/firefox-${name}.png`, Buffer.from((await call('WebDriver:TakeScreenshot', { full: false })).value, 'base64'));
try {
  await until(() => new Promise((r) => { const s = connect(port, '127.0.0.1', () => { socket = s; r(true); }); s.on('error', () => r(false)); }), 'Firefox to start');
  let heap = Buffer.alloc(0);
  socket.on('data', (d) => {
    heap = Buffer.concat([heap, d]);
    for (;;) {
      const colon = heap.indexOf(':');
      const size = Number(heap.subarray(0, colon));
      if (colon < 0 || heap.length < colon + 1 + size) return;
      const message = JSON.parse(heap.subarray(colon + 1, colon + 1 + size));
      heap = heap.subarray(colon + 1 + size);
      if (!Array.isArray(message)) continue;
      const [done, fail] = waiting.get(message[1]) ?? [];
      waiting.delete(message[1]);
      if (message[2]) fail?.(new Error(`${message[2].error}: ${message[2].message}`)); else done?.(message[3]);
    }
  });
  await wait(300);
  const { capabilities } = await call('WebDriver:NewSession', { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  await call('Marionette:SetContext', { value: 'chrome' });
  await run('Cc["@mozilla.org/security/x509certdb;1"].getService(Ci.nsIX509CertDB).addCertFromBase64(args[0], "CT,,")', gmail.authority);
  await call('Addon:Install', { path: resolve('dist/firefox'), temporary: true });
  const host = await run('return WebExtensionPolicy.getByID(args[0]).mozExtensionHostname', ID);
  await call('Marionette:SetContext', { value: 'content' });
  const open = (url) => call('WebDriver:Navigate', { url });
  const popup = `moz-extension://${host}/popup.html`;
  const seen = (words) => until(async () => (await run('return document.body.innerText')).includes(words), words);
  const again = () => run("document.getElementById('again').click()");
  const button = () => run('return { title: await browser.action.getTitle({}), badge: await browser.action.getBadgeText({}) }');
  const windows = async () => { await call('Marionette:SetContext', { value: 'chrome' }); const n = await run('return [...Services.wm.getEnumerator(null)].length + document.querySelectorAll("dialog[open], .dialogOverlay[topmost]").length'); await call('Marionette:SetContext', { value: 'content' }); return n; };

  await open(popup);
  if (!await run("return browser.permissions.contains({ origins: ['https://mail.google.com/*'] })")) throw new Error('Gmail was not allowed on install');
  await seen('Sign in to Gmail');
  assert.equal((await button()).badge, '!');
  assert.equal(await windows(), 1, 'no password window');
  assert.ok(gmail.asked.length > 0);

  await open('https://mail.google.com/signin');
  const now = Date.now();
  gmail.accounts = [{ email: 'mila@example.test', unread: 3, mails: [mail(1, { from: 'Jonas Weber', subject: 'Site plan, second pass', at: now - 3_600_000 })] }];
  await open(popup);
  await seen('3 unread');
  await seen('Site plan, second pass');
  assert.deepEqual(await button(), { title: '3 unread emails', badge: '' });
  assert.equal(await windows(), 1, 'no password window when looking for more accounts');
  await shot('1-mail');

  // Hidden Firefox closes notifications at once, so the closing is what can be seen.
  await run('browser.notifications.onClosed.addListener((id) => document.body.setAttribute("data-note", id))');
  gmail.accounts[0].mails.unshift(mail(9, { from: 'Henrik Dahl', subject: 'Photos', at: now }));
  await again();
  await seen('Henrik Dahl');
  await until(async () => /message_id=9&/.test(await run('return document.body.getAttribute("data-note")')), 'a notification');
  assert.equal((await run('return browser.alarms.getAll()'))[0].periodInMinutes, 1);

  await run("[...document.querySelectorAll('.row')].find((r) => r.innerText.includes('Henrik Dahl')).querySelector('[title=Delete]').click()");
  await until(async () => !(await run('return document.body.innerText')).includes('Henrik Dahl'), 'the email to leave');
  assert.deepEqual(gmail.acted, [{ index: 0, code: 9, thread: '9' }]);

  gmail.down = true;
  await again();
  await seen('can’t be reached');
  gmail.down = false;
  await run("document.getElementById('gear').click(); document.querySelector('[data-look=berry]').click()");
  await until(async () => (await run('return browser.storage.local.get()')).look === 'berry', 'the setting');
  await shot('2-settings');
  await run("[...document.querySelectorAll('.mail')].at(-1).click()");
  await until(() => gmail.opened.some((u) => u.includes('message_id=1&')), 'the email to open');
  console.log(`firefox ${capabilities.browserVersion}: all checks passed.`);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await Promise.race([socket ? call('Marionette:Quit', { flags: ['eForceQuit'] }).catch(() => {}) : null, wait(4000)]);
  fox.kill();
  proxy.close();
  gmail.close();
  await wait(1500);
  rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
process.exit();
