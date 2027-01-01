// Checks Gmail every minute or so, shows the number on the toolbar button and tells about new emails.
import { check, notesFor, unreadIn } from './check.js';
import { gmailLink, inboxUrl } from './feed.js';
import { numberIcon } from './icon.js';
import { ORIGIN, api, readSettings } from './settings.js';

const ALARM = 'check';
const LOGO = { 16: 'icons/16.png', 32: 'icons/32.png' };
// Emails are kept in memory only, never on disk. They are gone when the browser closes.
const readState = async () => (await api.storage.session.get('mail')).mail ?? null;

async function draw(state) {
  const count = unreadIn(state);
  const trouble = ['out', 'permission'].includes(state.status);
  const words = state.status === 'permission' ? 'Stemail needs your permission to read Gmail'
    : state.status === 'out' ? 'Sign in to Gmail to see your emails'
    : `${count ? `${count} unread ${count === 1 ? 'email' : 'emails'}` : 'No unread emails'}${state.status === 'offline' ? ' (Gmail can’t be reached)' : ''}`;
  await Promise.all([
    api.action.setIcon(count && !trouble ? { imageData: Object.fromEntries([16, 24, 32, 48].map((s) => [s, numberIcon(count, s)])) } : { path: LOGO }),
    api.action.setBadgeText({ text: trouble ? '!' : '' }),
    api.action.setBadgeBackgroundColor({ color: '#d3150f' }),
    api.action.setTitle({ title: words }),
  ]);
}

async function run(search) {
  const before = await readState();
  const allowed = await api.permissions.contains(ORIGIN);
  const { state, fresh } = allowed ? await check(before, { search }) : { state: { status: 'permission', accounts: [], checked: 0 }, fresh: [] };
  await api.storage.session.set({ mail: state });
  await draw(state);
  const settings = await readSettings();
  if (!settings.notify) return;
  for (const [i, note] of notesFor(fresh, settings.details).entries()) {
    // The id carries the link, so a click still works after the background script was put to sleep.
    await api.notifications.create(`${Date.now()}-${i}|${note.link ?? inboxUrl(0)}`, { type: 'basic', iconUrl: api.runtime.getURL('icons/128.png'), title: note.title, message: note.message });
  }
}

// One check at a time. A search that arrives during a plain check waits for its turn.
let running = null;
let wanted = false;
function refresh(search = false) {
  if (running) {
    wanted ||= search;
    return running;
  }
  running = (async () => {
    try {
      await run(search);
      while (wanted) {
        wanted = false;
        await run(true);
      }
    } finally {
      running = null;
    }
  })();
  return running;
}
const quietly = (search) => refresh(search).catch((err) => console.warn('Check failed:', err.message));

async function schedule() {
  const { every } = await readSettings();
  const alarm = await api.alarms.get(ALARM);
  if (alarm?.periodInMinutes !== every) await api.alarms.create(ALARM, { periodInMinutes: every });
}

/** Goes to the Gmail tab that is already open for this account, or opens one. */
async function openInbox(index) {
  const [tab] = await api.tabs.query({ url: `https://mail.google.com/mail/u/${index}/*` });
  if (!tab) return api.tabs.create({ url: inboxUrl(index) });
  await api.windows.update(tab.windowId, { focused: true });
  return api.tabs.update(tab.id, { active: true });
}
async function openMail(link) {
  await api.tabs.create({ url: gmailLink(link) ?? inboxUrl(0) });
  setTimeout(() => quietly(false), 6000); // by then Gmail has marked it as read
}

api.runtime.onInstalled.addListener(() => { schedule(); quietly(true); });
api.runtime.onStartup.addListener(() => { schedule(); quietly(true); });
api.alarms.onAlarm.addListener(() => quietly(false));
api.permissions.onAdded.addListener(() => quietly(true));
api.permissions.onRemoved.addListener(() => quietly(false));
api.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.every) schedule(); });
api.notifications.onClicked.addListener((id) => {
  api.notifications.clear(id);
  openMail(id.slice(id.indexOf('|') + 1));
});
api.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== api.runtime.id) return false;
  const jobs = { check: () => refresh(true), inbox: () => openInbox(Number(message.index) || 0), mail: () => openMail(message.link) };
  if (!Object.hasOwn(jobs, message?.type)) return false;
  jobs[message.type]().then(() => reply(true), () => reply(false));
  return true;
});
schedule();
