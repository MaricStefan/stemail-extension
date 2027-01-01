// Takes pictures of the popup with made-up mail, for the GitHub page: node pictures.js
// Stemail's scripts/readme-art.js then draws the banner around them.
import { chromium } from 'playwright-core'; import { createServer } from 'node:http'; import { readFileSync } from 'node:fs'; import { extname } from 'node:path';
const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const s = createServer((q, r) => { try { const f = 'src' + q.url.split('?')[0]; const d = readFileSync(f); r.writeHead(200, { 'content-type': T[extname(f)] ?? 'image/png' }).end(d); } catch { r.writeHead(404).end(); } }).listen(0, '127.0.0.1'); await new Promise((r) => s.once('listening', r));
const b = await chromium.launch({ channel: 'chrome' });
for (const [name, look, gear] of [['art-mail', 'night'], ['art-settings', 'sunset', 1], ['art-sunset', 'sunset']]) {
  const p = await b.newPage({ viewport: { width: 390, height: 560 }, deviceScaleFactor: 2 });
  await p.addInitScript(({ look }) => {
    const m = (from, subject, preview, h) => ({ id: subject, from, address: from, subject, preview, at: new Date().setHours(10, 17) - h * 36e5, link: '' });
    const mail = { status: 'ok', accounts: [{ index: 0, email: 'mila@example.test', unread: 5, mails: [m('Jonas Weber', 'Site plan, second pass', 'Hi Mila, I moved the entrance to the north side so the path no longer', 0), m('Ridge & Pine', 'Three huts, one weekend', 'Snow is holding above 1,400 m and the trail is open', 1.4), m('Tara Okafor', 'Thursday moved to 14:00', 'The client asked for an hour later. Same room, and', 2.4), m('Ana Ilić', 'Nedelja kod mame?', 'Ćao Mila, da li dolazite u nedelju? Pravim pitu od', 5), m('City Library', 'Your reservation is ready', 'The book you reserved is waiting at the front desk', 50)] }, { index: 1, email: 'studio@example.test', unread: 3, mails: [] }] };
    const no = { addListener() {} };
    window.chrome = { runtime: { sendMessage: async () => true }, storage: { onChanged: no, local: { get: async (d) => ({ ...d, look }), set: async () => {} }, session: { get: async () => ({ mail }) } } };
    globalThis.browser = window.chrome;
  }, { look });
  await p.goto(`http://127.0.0.1:${s.address().port}/popup.html`); await p.locator('.mail').first().waitFor(); if (gear) await p.click('#gear'); await p.waitForTimeout(300);
  await p.locator('body').screenshot({ path: `shots/${name}.png` }); 
}
await b.close(); s.close(); process.exit();
