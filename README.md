# Stemail for Gmail

Shows your unread Gmail as a large number on the browser's toolbar. Click it to see your newest emails.

- Uses the Gmail you are signed in to in the browser. It never asks for a password.
- Can only reach `mail.google.com`. Nothing is sent anywhere else.
- Emails are kept in memory and are gone when the browser closes. Only your settings are saved.
- Shows several Gmail accounts if you are signed in to more than one.

## Trying it

Run `npm run build` first if there is no `dist` folder.

**Chrome:** open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick `dist/chrome`.
**Edge:** the same at `edge://extensions`, also with `dist/chrome`.
**Firefox 140 or newer:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick `dist/firefox/manifest.json`. Firefox removes it when it closes, until it is signed by Mozilla.

## Working on it

```
npm install
npm test               # reading the feed, finding new mail
npm run build          # dist/chrome, dist/firefox and the zip files for the stores
npm run test:chrome    # hidden Chrome with a pretend Gmail; add "-- msedge" for Edge
npm run test:firefox   # hidden Firefox with a pretend Gmail
```

The browser tests need `openssl`. They use empty temporary profiles, not your own browser.

Gmail's feed of unread emails (`/mail/u/0/feed/atom`) lists up to about 20 emails per account and covers the inbox.
