// A pretend mail.google.com on this computer. It only gives the feed to a browser that sends its sign-in cookies.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { join } from 'node:path';
import { feed } from './samples.js';

export async function pretendGmail(folder) {
  const key = join(folder, 'key.pem');
  const cert = join(folder, 'cert.pem');
  const openssl = (...args) => execFileSync('openssl', args, { cwd: folder, stdio: 'ignore' });
  // A throwaway authority and a certificate from it. Only the test browsers' temporary profiles accept them.
  openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'ca-key.pem', '-out', 'ca.pem', '-days', '2', '-subj', '/CN=Stemail test', '-addext', 'keyUsage=critical,keyCertSign');
  openssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'key.pem', '-out', 'request.pem', '-subj', '/CN=mail.google.com');
  writeFileSync(join(folder, 'names.txt'), 'subjectAltName=DNS:mail.google.com\nbasicConstraints=CA:FALSE\n');
  openssl('x509', '-req', '-in', 'request.pem', '-CA', 'ca.pem', '-CAkey', 'ca-key.pem', '-CAcreateserial', '-out', 'cert.pem', '-days', '2', '-extfile', 'names.txt');
  const gmail = { accounts: [], down: false, asked: [], opened: [], acted: [], refuse: 0, token: 'AT-1', approved: true };
  const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
    const index = req.url.match(/^\/mail\/u\/(\d+)\/feed\/atom$/)?.[1];
    if (req.url === '/signin') return res.writeHead(200, { 'content-type': 'text/html', 'set-cookie': ['plain=1; Path=/; Secure', 'lax=1; Path=/; Secure; HttpOnly; SameSite=Lax', 'strict=1; Path=/; Secure; HttpOnly; SameSite=Strict', 'none=1; Path=/; Secure; SameSite=None'] }).end('<title>Signed in</title>');
    const inside = req.url.match(/^\/mail\/u\/(\d+)\/s\/(\?.*)?$/);
    if (inside && req.method === 'GET') return res.writeHead(200, { 'content-type': 'text/html', ...(gmail.token ? { 'set-cookie': `GMAIL_AT=${gmail.token}; Path=/mail/u/${inside[1]}; Secure` } : {}) }).end('<script>var GM_ID_KEY = "key7";</script>');
    if (inside && !gmail.approved) return req.resume().on('end', () => res.writeHead(200, { 'content-type': 'text/html' }).end(`<script>location = "https://mail.google.com/mail/u/${inside[1]}/spreauth"</script>`));
    if (inside) {
      let sent = '';
      req.on('data', (d) => { sent += d; });
      req.on('end', () => {
        const query = new URLSearchParams(inside[2]);
        const [, code, thread] = JSON.parse(sent.match(/name="s_jr"\r\n\r\n(.*)\r\n/)[1])[1][0][3];
        const good = query.get('ik') === 'key7' && query.get('at') === gmail.token && (req.headers.cookie ?? '').includes('strict=1') && gmail.refuse <= 0;
        gmail.refuse -= 1;
        // The feed is left as it is, because the real one can be late too.
        if (good) gmail.acted.push({ index: Number(inside[1]), code, thread });
        res.writeHead(200, { 'content-type': 'text/plain' }).end(`)]}'\n${good ? '20&[null,[[null,null]]]' : '50&[null,[[null,[null,"Invalid action token",10]]]]'}`);
      });
      return undefined;
    }
    if (!index) {
      gmail.opened.push(req.url);
      return res.writeHead(200, { 'content-type': 'text/html' }).end('<title>Pretend Gmail</title>');
    }
    gmail.asked.push({ index: Number(index), cookies: req.headers.cookie ?? '' });
    if (gmail.down) return res.writeHead(503).end();
    const account = ['plain', 'lax', 'strict', 'none'].every((c) => (req.headers.cookie ?? '').includes(`${c}=1`)) && gmail.accounts[index];
    if (!account) return res.writeHead(401, { 'www-authenticate': 'BASIC realm="mail.google.com"' }).end('Unauthorized');
    return res.writeHead(200, { 'content-type': 'application/atom+xml; charset=UTF-8' }).end(feed(account.email, account.mails, { unread: account.unread ?? account.mails.length, index }));
  });
  server.listen(0, '127.0.0.1');
  await new Promise((r) => { server.once('listening', r); });
  return Object.assign(gmail, { port: server.address().port, authority: readFileSync(join(folder, 'ca.pem'), 'utf8').replace(/-----[^-]+-----|\s/g, ''), close: () => { server.closeAllConnections(); server.close(); } });
}
