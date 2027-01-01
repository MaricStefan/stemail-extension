# Texts for the browser stores

Used for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons. Pictures are in this folder; `node pictures.js` makes them again.

## Name

Stemail for Gmail

## Summary

Shows how many unread Gmail emails you have, and your newest ones. Uses the Gmail you are signed in to. No password needed.

## Description

Stemail for Gmail turns its toolbar button into the number of your unread emails, large enough to read at a glance.

Click it to see your newest unread emails, and click one to open it in Gmail.

WHAT IT DOES
• Shows a large unread number on the toolbar
• Lists your newest unread emails with sender, subject and first words
• Marks emails as read, deletes them or reports spam without opening Gmail
• Shows every Gmail account you are signed in to
• Tells you about new mail, and can hide the sender and subject
• Checks every 1, 5 or 15 minutes, as you choose
• Comes in eight calm backgrounds

PRIVATE BY DESIGN
• Uses the Gmail you are already signed in to and never asks for a password
• Can only reach mail.google.com
• Keeps emails in memory only; they are gone when the browser closes
• No ads, no tracking, no account with us

GOOD TO KNOW
• It counts the inbox. Gmail sends up to about 20 of the newest unread emails per account; the rest open in Gmail.
• You need to be signed in to Gmail in this browser.
• For some accounts Gmail asks for your approval once before mark as read, delete and report spam work. The popup opens that page for you.

The source code is public: https://github.com/MaricStefan/stemail-extension

Stemail for Gmail is not made or endorsed by Google. Gmail is a trademark of Google LLC.

## Category

Chrome: Communication. Edge: Communication. Firefox: Alerts & Updates.

## Single purpose

Show the user's unread Gmail emails on the browser toolbar, notify them about new ones, and let them mark those emails as read, delete them or report them as spam.

## Why each permission is needed

- alarms: Checks Gmail for new mail at the interval the user chose (1, 5 or 15 minutes).
- notifications: Tells the user when new mail arrives. Can be turned off.
- cookies: Reads one cookie, Gmail's action token (GMAIL_AT), which Gmail requires when the user presses Mark as read, Delete or Report spam. It is sent back to Gmail only.
- storage: Remembers the user's settings, and keeps the newest unread emails in session memory so the popup opens at once.
- https://mail.google.com/*: Reads Gmail's feed of unread emails (/mail/u/0/feed/atom) with the user's existing sign-in, and sends the user's mark as read, delete and report spam requests to Gmail. This is the only site the extension contacts.
- Remote code: No. All code is in the package.

## Data use

Handled on the user's computer and never sent to the developer: personally identifiable information (the Gmail address), personal communications (sender, subject and first words of unread emails). Not sold, not used for anything else, not used for creditworthiness or lending.

Privacy policy: https://github.com/MaricStefan/stemail-extension/blob/main/PRIVACY.md

## Notes for reviewers

To test: sign in to any Gmail account in the browser that has unread mail in its inbox, then click the toolbar button. Point at an email to see its three buttons. Signed out, the button shows "!" and the popup offers a sign-in link. There is no build step beyond copying src/ and adding the version and the browser's own manifest lines (build.js). Nothing is minified.
