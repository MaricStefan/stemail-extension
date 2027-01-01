<h1 align="center"><img src=".github/assets/banner.webp" alt="Stemail for Gmail: your unread emails on the browser's toolbar, in a number you can read"></h1>

<p align="center">
  <a href="https://github.com/MaricStefan/stemail-extension/releases/latest"><img src=".github/assets/get-chrome.webp" width="280" alt="Download for Chrome and Edge"></a>
  &nbsp;
  <a href="https://github.com/MaricStefan/stemail-extension/releases/latest"><img src=".github/assets/get-firefox.webp" width="280" alt="Download for Firefox"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/release/MaricStefan/stemail-extension?label=version&color=b8436f&style=flat-square" alt="Latest version">
  <img src="https://img.shields.io/badge/size-46%20KB-b8436f?style=flat-square" alt="46 KB">
  <img src="https://img.shields.io/badge/password-never%20asked-b8436f?style=flat-square" alt="Never asks for a password">
</p>

<table>
  <tr>
    <td width="50%" valign="top"><img src=".github/assets/sunset.webp" alt="The newest emails in the Sunset colors"></td>
    <td width="50%" valign="top"><img src=".github/assets/settings.webp" alt="Settings for notifications, how often to check, and colors"></td>
  </tr>
  <tr>
    <td valign="top"><b>Your newest emails, one click away</b><br>Click one to open it in Gmail, or mark it as read, delete it or report spam right there. Signed in to several accounts? You see them all.</td>
    <td valign="top"><b>Quiet, and in your colors</b><br>New mail shows up in the corner of your screen. Notifications can hide the sender and subject. Pick one of eight backgrounds.</td>
  </tr>
</table>

## Private by design

- It uses the Gmail you are signed in to in the browser. It **never asks for a password**.
- It can only reach `mail.google.com`. Nothing is sent anywhere else.
- It changes an email only when you press a button on it. Deleted emails go to Gmail's Trash. For some accounts Gmail asks for your approval once before these buttons work.
- Emails are kept in memory and are gone when the browser closes. Only your settings are saved. [Privacy policy](PRIVACY.md)

## Installing

Download the zip file for your browser from the [latest release](https://github.com/MaricStefan/stemail-extension/releases/latest), under **Assets**.

### Chrome and Edge

1. Extract the zip file to a folder you will keep.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick that folder.
4. Click the puzzle icon next to the address bar and pin **Stemail for Gmail**.

### Firefox 140 or newer

Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick the zip file. Firefox removes it when it closes, until it is signed by Mozilla.

The extension is not in the browser stores yet, so it does not update by itself.

<details>
<summary><b>Working on it</b></summary>

```
npm install
npm test               # reading the feed, finding new mail
npm run build          # dist/chrome, dist/firefox and the zip files
npm run test:chrome    # hidden Chrome with a pretend Gmail; add "-- msedge" for Edge
npm run test:firefox   # hidden Firefox with a pretend Gmail
```

The browser tests need `openssl`. They use empty temporary profiles, not your own browser.

[Privacy policy](PRIVACY.md) · [Texts and pictures for the stores](store/LISTING.md)

Gmail's feed of unread emails (`/mail/u/0/feed/atom`) lists up to about 20 emails per account and covers the inbox.

Google does not document the requests behind mark as read, delete and report spam (`src/act.js`), so a change at Gmail can break them. The list keeps working without them. Their shape was learned from [Notifier for Gmail](https://github.com/inbasic/ignotifier).

</details>

---

<p align="center">Want all your mail in one calm place? Try <a href="https://github.com/MaricStefan/stemail"><b>Stemail</b></a>, the email app for Windows and Mac.</p>
