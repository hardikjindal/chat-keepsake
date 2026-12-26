# Contributing

Bug reports, fixes and new export formats are welcome. **Never add a real chat**, not even as a test. Use made-up names and words.

## Set up

You need Node 22 or later, and Chrome.

```
npm install
npm test
npm start
```

There is no build step and the website has no dependencies. Please keep it that way.

## Where things are

| File | Does |
|---|---|
| `site/chat.js` | Reads the exported text |
| `site/zip.js` | Opens the zip file |
| `site/app.js` | Runs the page and makes the book |
| `site/background.js` | Draws the backgrounds |
| `site/pdf.js` | Draws the pages and writes the PDF |

## Add an export format

This is a good first contribution. Add a made-up line in the new format to `test/chat.test.js`, watch it fail, then change `HEAD` in `site/chat.js` until it passes.

## Rules for changes

- The chat must never leave the device. Do not add requests, cookies, storage or outside scripts.
- `npm test` must pass. GitHub runs it in Chrome, Edge, Firefox and WebKit.
- By contributing, you agree that your change is under the [MIT licence](LICENSE).
