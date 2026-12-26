# Chat Keepsake

**Chat Keepsake turns an exported WhatsApp chat into a PDF book you can print, with photos.** It runs in your browser, so your chat is never uploaded.

**Use it now: [keepsake.strikingstories.com](https://keepsake.strikingstories.com/)**

[![A book page with chat bubbles, next to the words: The chats you love, kept in a book](site/share.png)](https://keepsake.strikingstories.com/)

Free, no sign-up, no ads and no analytics. Made by [Striking Stories](https://strikingstories.com/). Not affiliated with WhatsApp or Meta.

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

## Tested with

One real iPhone export, on an iPhone, and made-up chats in the common Android and iPhone date formats. If your export does not open, [tell us](https://github.com/hardikjindal/chat-keepsake/issues) the date format it uses. Never attach a real chat.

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

Everything the website serves is in `site/`. There, `chat.js` reads the chat, `zip.js` opens the export, `app.js` makes the book, `background.js` draws the backgrounds and `pdf.js` makes the PDF. Never add a real chat to this repository, even as a test.

To change something, see [CONTRIBUTING.md](CONTRIBUTING.md). Plans are in [TODO.md](TODO.md).

## Policies

[Privacy](https://keepsake.strikingstories.com/privacy), [cookies](https://keepsake.strikingstories.com/cookies) and [terms](https://keepsake.strikingstories.com/terms) for the website, and [how to report a security problem](SECURITY.md).

## Publish

`npm run deploy` puts the `site` folder on Cloudflare. It needs access to the Striking Stories account. To host your own copy, change the address in `wrangler.jsonc`, the pages and text files in `site/`, and write your own policies.

## Licence

The code is under the [MIT licence](LICENSE). The Plus Jakarta Sans font is under the [SIL Open Font License](site/jakarta-license.txt). The Striking Stories name and logo are not part of either licence.
