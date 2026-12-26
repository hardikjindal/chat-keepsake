# Chat Keepsake

**Chat Keepsake turns an exported WhatsApp chat into a book you can print, with photos.** It runs in your browser. Your chat is never uploaded.

> Early trial. Not affiliated with WhatsApp. It has been tested with made-up chats, not yet with a wide range of real exports.

## Use

1. In WhatsApp, open a chat and choose **Export chat**. Include media if you want photos.
2. Open Chat Keepsake and choose the exported file.
3. Pick a title and dates, then choose **Make the book**.
4. Choose **Print or save as PDF**. Pages are A5.

Other people wrote parts of the chat. Ask them before you share the book.

## Limits

- Videos and voice messages appear only as a file name.
- Notices, deleted messages and media missing from the export are left out. Deleted messages are recognised in English only.
- Zip files over 4 GB do not open.
- Large chats make long books. A test chat with 5,000 messages and 300 photos made 619 pages.
- Page numbers need a recent version of Chrome or Edge.

## Run it on your computer

```
npm start
```

Then open http://localhost:8140. To try it on a phone on the same Wi-Fi, use `npm run phone`.

## Test

```
npm install
npm test
```

`chat.js` reads the chat, `zip.js` opens the export and `app.js` makes the book. Never add a real chat to this repository, even as a test.
