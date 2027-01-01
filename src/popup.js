import { unreadIn } from './check.js';
import { LOOKS, ORIGIN, api, readSettings } from './settings.js';

const $ = (id) => document.getElementById(id);
const SIGN_IN = 'https://mail.google.com/mail/';
/** Emails are shown with textContent only, so nothing in them can become part of the page. */
const make = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};
const send = (message) => api.runtime.sendMessage(message).catch(() => false);
const go = async (message) => { await send(message); window.close(); };

function when(at) {
  const date = new Date(at);
  const days = (new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000;
  if (days < 1) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return date.toLocaleDateString([], days < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' });
}
const hue = (word) => [...word].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 360, 7);

const ACTIONS = [
  ['read', 'Mark as read', 'M4 12.5l5 5L20 6.5'],
  ['spam', 'Report spam', 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5M12 16.5v.1'],
  ['trash', 'Delete', 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'],
];
function icon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}
let trouble = '';
let allow = null; // the account Gmail wants an approval for
const readNow = new Map(); // emails marked as read since the popup opened; they stay in the list, faded
const busy = new Set(); // emails being dealt with; the list can be drawn again meanwhile
async function deal(action, account, mail) {
  const name = `${account.index}|${mail.id}`;
  trouble = '';
  allow = null;
  busy.add(name);
  await draw();
  const result = await send({ type: 'act', action, index: account.index, id: mail.id });
  busy.delete(name);
  if (result === 'ok' && action === 'read') readNow.set(name, { ...mail, index: account.index, read: true });
  if (result === 'open') trouble = 'Gmail has to be opened in this browser first. Open your inbox, then try again.';
  else if (result === 'allow') {
    trouble = `Gmail wants your approval once before Stemail can do that for ${account.email || 'this account'}.`;
    allow = account.index;
  } else if (typeof result === 'string' && result.startsWith('failed: ')) trouble = `Gmail didn’t accept that. Reason: ${result.slice(8)}.`;
  // Only an older background script gives no reason: the browser keeps it until the extension is reloaded.
  else if (result !== 'ok') trouble = 'Stemail was updated, but the browser still runs the old version. Reload Stemail on the browser’s extensions page.';
  await draw();
}

function mailRow(mail, account) {
  const row = make('div', { className: 'row' }, openButton(mail));
  row.classList.toggle('read', Boolean(mail.read));
  if (!mail.thread || mail.read) return row;
  row.classList.toggle('busy', busy.has(`${account.index}|${mail.id}`));
  row.inert = row.classList.contains('busy');
  row.append(make('div', { className: 'acts' }, ...ACTIONS.map(([action, words, path]) => make('button', { type: 'button', title: words, ariaLabel: `${words}: ${mail.subject || '(no subject)'}`, onclick: () => deal(action, account, mail) }, icon(path)))));
  return row;
}
/** The unread emails, with those marked as read a moment ago still in their places. */
const listed = (account) => [...account.mails, ...[...readNow.values()].filter((m) => m.index === account.index && !account.mails.some((n) => n.id === m.id))].sort((a, b) => b.at - a.at);
function openButton(mail) {
  const mark = make('i', { textContent: ([...mail.from.replace(/^[^\p{L}\p{N}]+/u, '')][0] ?? '?').toUpperCase(), ariaHidden: 'true' });
  mark.style.background = `hsl(${hue(mail.address || mail.from)} 45% 38%)`;
  return make('button', { type: 'button', className: 'mail', title: mail.subject, onclick: () => go({ type: 'mail', link: mail.link }) },
    mark, make('strong', { textContent: mail.from || 'Unknown sender' }), make('time', { textContent: mail.at ? when(mail.at) : '' }),
    make('span', { textContent: mail.subject || '(no subject)' }, ...(mail.read ? [] : [make('em', { title: 'Unread', ariaLabel: 'Unread', role: 'img' })])), make('small', { textContent: mail.preview }));
}

function show(state) {
  const box = $('mails');
  const count = unreadIn(state);
  const say = (words) => { $('note').textContent = words; $('note').hidden = !words; };
  if (!state) {
    say('Checking Gmail…');
    return;
  }
  const at = box.scrollTop;
  if (state.status === 'permission') {
    $('title').textContent = 'Allow Gmail';
    say('Stemail needs your permission to read your unread emails from mail.google.com. It can’t see any other site.');
    box.replaceChildren(make('button', { type: 'button', className: 'wide', textContent: 'Allow', onclick: () => api.permissions.request(ORIGIN) }));
    return;
  }
  if (state.status === 'out') {
    $('title').textContent = 'Not signed in';
    say('Sign in to Gmail in this browser, then open this again.');
    box.replaceChildren(make('button', { type: 'button', className: 'wide', textContent: 'Sign in to Gmail', onclick: async () => { await api.tabs.create({ url: SIGN_IN }); window.close(); } }));
    return;
  }
  $('title').textContent = state.accounts.length ? (count ? `${count} unread` : 'All caught up') : 'Gmail';
  say(state.status === 'offline' ? 'Gmail can’t be reached right now. Trying again soon.' : trouble);
  if (allow !== null && state.status !== 'offline') $('note').append(make('button', { type: 'button', className: 'wide', textContent: 'Open Gmail’s approval page', onclick: () => go({ type: 'allow', index: allow }) }));
  box.replaceChildren(...state.accounts.flatMap((account) => [
    make('button', { type: 'button', className: 'account', title: 'Open this inbox', onclick: () => go({ type: 'inbox', index: account.index }) },
      make('span', { textContent: account.email || 'Gmail' }), ...(account.unread ? [make('b', { textContent: account.unread })] : ['Open'])),
    ...listed(account).map((mail) => mailRow(mail, account)),
    ...(account.unread > account.mails.length ? [make('button', { type: 'button', className: 'wide', textContent: `${account.unread - account.mails.length} more in Gmail`, onclick: () => go({ type: 'inbox', index: account.index }) })] : []),
  ]));
  box.scrollTop = at;
}

const draw = async () => show((await api.storage.session.get('mail')).mail);

const settings = await readSettings();
const save = (key, value) => { settings[key] = value; return api.storage.local.set({ [key]: value }); };
for (const key of ['notify', 'details']) {
  $(key).checked = settings[key];
  $(key).onchange = (e) => save(key, e.target.checked);
}
$('every').value = settings.every;
$('every').onchange = (e) => save('every', Number(e.target.value));
function wear() {
  const [, fill, accent] = LOOKS[settings.look] ?? LOOKS.night;
  document.documentElement.style.setProperty('--look', fill);
  document.documentElement.style.setProperty('--accent', accent);
  for (const b of $('looks').children) b.setAttribute('aria-pressed', String(b.dataset.look === settings.look));
}
$('looks').append(...Object.entries(LOOKS).map(([id, [name, fill]]) => {
  const b = make('button', { type: 'button', textContent: name, onclick: () => { save('look', id); wear(); } });
  b.dataset.look = id;
  b.style.setProperty('--fill-of', fill);
  return b;
}));
wear();
$('version').textContent = `Version ${api.runtime.getManifest().version}`;
$('try').onclick = async () => {
  const result = await send({ type: 'note' });
  $('tried').textContent = result === 'ok' ? 'Sent. If nothing appeared, turn on notifications for this browser in your system’s settings, and turn off Do not disturb.'
    : 'The browser isn’t allowed to show notifications.';
  $('tried').hidden = false;
};
// With the browser zoomed in, a popup gets less room than 600 px. Once it has stopped growing, the list is fitted to what there is.
let settle;
const fit = () => {
  clearTimeout(settle);
  settle = setTimeout(() => {
    if (document.documentElement.scrollHeight > innerHeight && innerHeight > 250) document.querySelector('main').style.maxHeight = `${innerHeight - 20}px`;
  }, 150);
};
new ResizeObserver(fit).observe(document.body);
addEventListener('resize', fit);
$('gear').onclick = () => {
  const open = $('settings').hidden;
  $('settings').hidden = !open;
  $('mails').hidden = open;
  $('gear').setAttribute('aria-expanded', String(open));
};
const again = async () => {
  $('again').classList.add('busy');
  await send({ type: 'check' });
  $('again').classList.remove('busy');
};
$('again').onclick = again;

api.storage.onChanged.addListener((changes, area) => { if (area === 'session' && changes.mail) show(changes.mail.newValue); });
await draw();
again();
