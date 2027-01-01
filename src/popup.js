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

function mailRow(mail) {
  const mark = make('i', { textContent: ([...mail.from.replace(/^[^\p{L}\p{N}]+/u, '')][0] ?? '?').toUpperCase(), ariaHidden: 'true' });
  mark.style.background = `hsl(${hue(mail.address || mail.from)} 45% 38%)`;
  return make('button', { type: 'button', className: 'mail', title: mail.subject, onclick: () => go({ type: 'mail', link: mail.link }) },
    mark, make('strong', { textContent: mail.from || 'Unknown sender' }), make('time', { textContent: mail.at ? when(mail.at) : '' }),
    make('span', { textContent: mail.subject || '(no subject)' }), make('small', { textContent: mail.preview }));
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
  say(state.status === 'offline' ? 'Gmail can’t be reached right now. Trying again soon.' : '');
  box.replaceChildren(...state.accounts.flatMap((account) => [
    make('button', { type: 'button', className: 'account', title: 'Open this inbox', onclick: () => go({ type: 'inbox', index: account.index }) },
      make('span', { textContent: account.email || 'Gmail' }), ...(account.unread ? [make('b', { textContent: account.unread })] : ['Open'])),
    ...account.mails.map(mailRow),
    ...(account.unread > account.mails.length ? [make('button', { type: 'button', className: 'wide', textContent: `${account.unread - account.mails.length} more in Gmail`, onclick: () => go({ type: 'inbox', index: account.index }) })] : []),
  ]));
  box.scrollTop = at;
}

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
show((await api.storage.session.get('mail')).mail);
again();
