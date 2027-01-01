// Reads Gmail's feed of unread emails. Written by hand because Chrome's background script has no XML parser.
// Everything here came from strangers' emails, so it is only ever treated as text.
export const GMAIL = 'https://mail.google.com';
export const feedUrl = (index) => `${GMAIL}/mail/u/${index}/feed/atom`;
export const inboxUrl = (index) => `${GMAIL}/mail/u/${index}/#inbox`;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const point = (n) => (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '');
export const decode = (text) => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, hex, dec, name) => (name ? NAMED[name.toLowerCase()] : point(parseInt(hex ?? dec, hex ? 16 : 10))));

const inside = (xml, tag) => xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1] ?? '';
const text = (xml, tag) => decode(inside(xml, tag)).replace(/\s+/g, ' ').trim();

/** A link that really leads to Gmail, or null. */
export function gmailLink(link) {
  try {
    const url = new URL(link);
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.origin === GMAIL && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** { email, unread, mails: [{ id, subject, preview, from, address, at, link }] }, newest first. Throws if this is not a feed. */
export function parseFeed(xml, index = 0) {
  if (!/<feed[\s>]/.test(xml)) throw new Error('Not a Gmail feed');
  const head = xml.split(/<entry[\s>]/, 1)[0];
  const unread = Number(text(head, 'fullcount'));
  if (!inside(head, 'fullcount') || !Number.isSafeInteger(unread) || unread < 0) throw new Error('Gmail sent no number');
  // The words around the address depend on the person's language.
  const email = text(head, 'title').match(/[^\s<>"]+@[^\s<>"]+/)?.[0] ?? '';
  const mails = [...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/g)].map(([, entry]) => {
    const author = inside(entry, 'author');
    const href = entry.match(/<link\s[^>]*?href="([^"]*)"/)?.[1] ?? '';
    const address = text(author, 'email');
    return {
      id: text(entry, 'id'),
      subject: text(entry.replace(/<author>[\s\S]*?<\/author>/, ''), 'title'),
      preview: text(entry, 'summary'),
      from: text(author, 'name') || address,
      address,
      at: Date.parse(text(entry, 'issued')) || 0,
      link: gmailLink(decode(href)) ?? inboxUrl(index),
    };
  });
  return { email, unread, mails: mails.sort((a, b) => b.at - a.at) };
}
