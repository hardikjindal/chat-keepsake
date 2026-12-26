# Chat Keepsake

**Chat Keepsake turns an exported WhatsApp chat into a book you can print, with photos.** It runs in your browser. Your chat is never uploaded.

> Early trial. Not affiliated with WhatsApp. It has been tested with made-up chats, not yet with a wide range of real exports.

## Use

1. In WhatsApp, open a chat and choose **Export chat**. Include media if you want photos.
2. Open Chat Keepsake and choose the exported file.
3. Pick a title, dates, style, theme, background and page size, then choose **Make the book**.
4. Tick messages, or whole days, to leave them out or to print only those.
5. Choose **Download PDF**, or **Print** (not shown in Safari or on iPhone and iPad).

**Download PDF** gives the same design on every device, but its pages are pictures, so you cannot search the text. For a smaller PDF with text you can search, choose **Print** in Chrome or Edge on a computer, then **Save as PDF**. Leave the margins on **Default**, or page numbers can disappear.

Messages show as chat bubbles or as simple text, in one or two columns. There are six themes. The background can be plain, a ready-made pattern, your own colour or your own picture, and a preview shows the result before you make the book. Only **Download PDF** keeps patterns and pictures. Page sizes are A4, A5, A6, Letter, half letter, 6 × 9 in, 8 × 8 in, or your own.

Other people wrote parts of the chat. Ask them before you share the book.

## Limits

- Videos and voice messages appear only as a label.
- Notices, deleted messages and media missing from the export are left out. Deleted messages are recognised in English only. In other languages, tick them to leave them out.
- Chat Keepsake sets no limit on messages, photos or file size, but browsers do. In tests on a computer, **Print** in Chrome worked with 25,000 messages and failed at 50,000. **Download PDF** made 50,000 messages into 4,631 A5 pages, a file of about 800 MB. Phones have less memory, so make a long chat in parts, using the dates.
- Large chats make long books. A test chat with 5,000 messages and 300 photos made 222 A4 pages or 649 A5 pages.
- Ticks are lost when you close the page, choose another file or change the date order.
- Printed page numbers need a recent version of Chrome or Edge.
- Safari, and every browser on iPhone and iPad, cannot print this design well, so they offer only **Download PDF**. Print that file instead.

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

`chat.js` reads the chat, `zip.js` opens the export, `app.js` makes the book, `background.js` draws the backgrounds and `pdf.js` makes the PDF. Never add a real chat to this repository, even as a test.
