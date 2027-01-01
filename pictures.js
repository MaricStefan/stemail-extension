// Takes pictures of the popup with made-up mail, for the GitHub page: node pictures.js
// It also makes the pictures for the browser stores, in store/.
// Stemail's scripts/readme-art.js then draws the banner around them.
import { chromium } from 'playwright-core'; import { createServer } from 'node:http'; import { mkdirSync, readFileSync } from 'node:fs'; import { extname } from 'node:path';
const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const s = createServer((q, r) => { try { const f = 'src' + q.url.split('?')[0]; const d = readFileSync(f); r.writeHead(200, { 'content-type': T[extname(f)] ?? 'image/png' }).end(d); } catch { r.writeHead(404).end(); } }).listen(0, '127.0.0.1'); await new Promise((r) => s.once('listening', r));
const b = await chromium.launch({ channel: 'chrome' });
for (const [name, look, gear] of [['art-mail', 'night'], ['art-settings', 'sunset', 1], ['art-sunset', 'sunset']]) {
  const p = await b.newPage({ viewport: { width: 390, height: 560 }, deviceScaleFactor: 2 });
  await p.addInitScript(({ look }) => {
    const m = (from, subject, preview, h) => ({ id: subject, thread: '1', from, address: from, subject, preview, at: new Date().setHours(10, 17) - h * 36e5, link: '' });
    const mail = { status: 'ok', accounts: [{ index: 0, email: 'mila@example.test', unread: 5, mails: [m('Jonas Weber', 'Site plan, second pass', 'Hi Mila, I moved the entrance to the north side so the path no longer', 0), m('Ridge & Pine', 'Three huts, one weekend', 'Snow is holding above 1,400 m and the trail is open', 1.4), m('Tara Okafor', 'Thursday moved to 14:00', 'The client asked for an hour later. Same room, and', 2.4), m('Ana Ilić', 'Nedelja kod mame?', 'Ćao Mila, da li dolazite u nedelju? Pravim pitu od', 5), m('City Library', 'Your reservation is ready', 'The book you reserved is waiting at the front desk', 50)] }, { index: 1, email: 'studio@example.test', unread: 3, mails: [] }] };
    const no = { addListener() {} };
    window.chrome = { runtime: { sendMessage: async () => true, getManifest: () => ({ version: '1.0' }) }, storage: { onChanged: no, local: { get: async (d) => ({ ...d, look }), set: async () => {} }, session: { get: async () => ({ mail }) } } };
    globalThis.browser = window.chrome;
  }, { look });
  await p.goto(`http://127.0.0.1:${s.address().port}/popup.html`); await p.locator('.mail').first().waitFor(); if (gear) await p.click('#gear'); else await p.locator('.mail').nth(1).hover(); // shows the three buttons
  await p.addStyleTag({ content: '#version { display: none }' }); await p.waitForTimeout(300);
  await p.locator('body').screenshot({ path: `shots/${name}.png` }); 
}

// Store pictures: no see-through parts, in the exact sizes the stores ask for.
const at = (file) => `data:image/png;base64,${readFileSync(file, 'base64')}`;
const logo = at('src/icons/128.png');
const ridge = (fill, points) => `<path fill="${fill}" d="M0 400 ${points} L1600 400Z"/>`;
const scene = `<svg viewBox="0 0 1600 400" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;width:100%;height:42%">${ridge('#7a3b7e', 'L0 190 L190 90 L330 175 L520 40 L700 170 L850 95 L1010 190 L1190 50 L1360 165 L1480 105 L1600 180')}${ridge('#4b2a68', 'L0 270 L160 200 L340 275 L560 150 L760 270 L930 205 L1120 290 L1330 165 L1600 285')}${ridge('#251a48', 'L0 340 L240 275 L470 345 L720 260 L990 350 L1260 270 L1600 345')}</svg>`;
const page = (w, h, body) => `<style>*{box-sizing:border-box;margin:0}body{width:${w}px;height:${h}px;overflow:hidden;position:relative;color:#fff;font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;background:linear-gradient(#1d1747,#4a2a72 30%,#b8436f 62%,#ffa45e)}h1{font-size:62px;line-height:1.08;letter-spacing:-.02em}p{font-size:28px;line-height:1.35;font-weight:600;margin-top:22px}.pop{position:absolute;right:90px;border-radius:20px;box-shadow:0 24px 70px #0b0a2acc,0 0 0 1px #ffffff38}</style>${scene}${body}`;
const numbers = [3, 12, 28].map((n) => `<b style="display:inline-grid;place-items:center;width:150px;height:150px;border-radius:30px;background:#d3150f;font-size:${n > 9 ? 96 : 108}px;margin-right:26px">${n}</b>`).join('');
const slide = (title, line, popup) => page(1280, 800, `<div style="position:absolute;left:84px;top:210px;width:560px"><img src="${logo}" width="92" style="margin-bottom:26px"><h1>${title}</h1><p>${line}</p></div>${popup}`);
const pop = (name) => `<img class="pop" src="${at(`shots/${name}.png`)}" width="480" style="top:50%;transform:translateY(-50%)">`;
mkdirSync('store', { recursive: true });
for (const [name, w, h, html] of [
  ['1-mail', 1280, 800, slide('Your newest emails, one click away', 'Open it in Gmail, or mark it as read, delete it or report spam right there.', pop('art-mail'))],
  ['2-number', 1280, 800, page(1280, 800, `<div style="position:absolute;inset:150px 84px 0;text-align:center"><div style="padding-left:26px">${numbers}</div><h1 style="margin-top:56px">A number you can read</h1><p>The toolbar button turns into your unread count.</p></div>`)],
  ['3-settings', 1280, 800, slide('Quiet, and in your colors', 'Hide the sender and subject in notifications. Pick one of eight backgrounds.', pop('art-settings'))],
  ['tile-440x280', 440, 280, page(440, 280, `<div style="position:absolute;inset:44px 0 0;text-align:center"><img src="${logo}" width="84"><h1 style="font-size:40px;margin-top:10px">Stemail for Gmail</h1></div>`)],
  ['logo-300x300', 300, 300, `<style>body{margin:0;background:linear-gradient(135deg,#33205f,#b8436f,#ffa45e);display:grid;place-items:center;height:300px}</style><img src="${process.env.LOGO ? at(process.env.LOGO) : logo}" width="230">`],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: `store/${name}.png` });
  await p.close();
}
await b.close(); s.close(); process.exit();
