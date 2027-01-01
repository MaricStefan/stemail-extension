# Privacy policy of Stemail for Gmail

Last changed: 1 January 2027

Stemail for Gmail is a browser extension that shows your unread Gmail emails on the browser's toolbar. Its developer never receives your data. There is no server, no account with us, no ads and no tracking.

## What it reads

The extension asks `mail.google.com` for Gmail's own list of unread emails, using the Gmail you are already signed in to in the browser. That list contains:

- your Gmail address and the number of unread emails
- for the newest unread emails: the sender's name and address, the subject, the first words, the time and a link to the email

When you press **Mark as read**, **Report spam** or **Delete** on an email, the extension also reads Gmail's page key and Gmail's own action token (a cookie named `GMAIL_AT`), and sends them back to Gmail with the request. It looks at no other cookie, and does not save the key or the token.

It never sees or asks for your password.

## What it does with it

It shows the number on the toolbar button, the newest emails when you click the button, and a notification when new mail arrives. You can turn notifications off, or hide the sender and subject in them. Notifications are shown by your browser and operating system, which may keep them in their own notification list.

It changes an email only when you press one of those three buttons. Delete moves the email to Gmail's Trash.

It uses this information for nothing else.

## What it keeps

- **Emails and your address** are kept in the browser's memory only, and are gone when the browser closes.
- **Your settings** (notifications, how often to check, colors) are saved in the browser on your computer. Removing the extension deletes them.

## What it shares

Nothing. The extension connects only to `mail.google.com`. Your data is not sold, not sent to the developer or anyone else, not used for advertising or to judge creditworthiness, and not read by any person.

The use of information received from Google follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Permissions

- **mail.google.com**: to read the list of unread emails, and to mark as read, delete or report the ones you choose
- **Cookies**: to read Gmail's action token, which Gmail requires for those three buttons
- **Alarms**: to check for new mail every 1, 5 or 15 minutes
- **Notifications**: to tell you about new mail
- **Storage**: to remember your settings, and the newest emails while the browser is open

## Changes and questions

Changes to this policy appear on this page, with a new date. Questions: [open an issue on GitHub](https://github.com/MaricStefan/stemail-extension/issues). Issues are public, so leave out personal details.

Stemail for Gmail is not made or endorsed by Google. Gmail is a trademark of Google LLC.
