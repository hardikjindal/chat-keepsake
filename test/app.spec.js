import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { makeZip } from './make-zip.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const chat = [
  '24/12/2026, 9:00 pm - Anna: <b>Hello</b>',
  '25/12/2026, 9:00 am - Ben: IMG-1.png (file attached)',
  'Our tree',
  '25/12/2026, 9:01 am - Ben: IMG-2.png (file attached)',
  '02/01/2027, 9:00 am - Anna: Happy new year',
].join('\n');
const pick = (page, name, buffer) => page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer });

test.beforeEach(({ page }) => page.goto('/'));

test('makes a book with photos and sends nothing', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => { if (!/^blob:|\/icon[^/]*$/.test(r.url())) requests.push(r.url()); });
  await pick(page, 'chat.zip', makeZip({ 'WhatsApp Chat with Anna.txt': chat, 'IMG-1.png': png, 'IMG-2.png': 'broken', 'other.txt': 'a shared note' }));
  await expect(page.locator('#status')).toContainText('Found 4 messages and 2 photos');
  await page.fill('#title', 'Anna & Ben');
  await page.click('text=Make the book');
  await expect(page.locator('#status')).toContainText('Your book is ready. 1 photo could not be read');
  await expect(page.locator('#book .cover h2')).toHaveText('Anna & Ben');
  await expect(page.locator('#book h3')).toHaveText(['December 2026', 'January 2027']);
  await expect(page.locator('#book')).toContainText('<b>Hello</b>');
  await expect(page.locator('#book img')).toHaveCount(1);
  await expect(page.locator('#print')).toBeEnabled();
  expect(requests).toEqual([]);
});

test('uses the chosen dates and can leave photos out', async ({ page }) => {
  await pick(page, 'chat.zip', makeZip({ '_chat.txt': chat, 'IMG-1.png': png }));
  await page.fill('#from', '2026-12-25');
  await page.fill('#to', '2026-12-31');
  await page.uncheck('#photos');
  await page.click('text=Make the book');
  await expect(page.locator('#book .message')).toHaveCount(2);
  await expect(page.locator('#book img')).toHaveCount(0);
});

test('explains files it cannot use, then works with a good one', async ({ page }) => {
  await pick(page, 'photo.zip', Buffer.from('not a zip'));
  await expect(page.locator('#status')).toHaveText('This is not a complete zip file.');
  await pick(page, 'notes.txt', Buffer.from('shopping list'));
  await expect(page.locator('#status')).toContainText('No messages found');
  await expect(page.locator('#options')).toBeHidden();
  await pick(page, 'chat.txt', Buffer.from(chat));
  await expect(page.locator('#options')).toBeVisible();
});

test('leaves out ticked messages, or prints only those', async ({ page }) => {
  await pick(page, 'chat.txt', Buffer.from([
    '24/12/2026, 9:00 pm - Anna: one',
    '24/12/2026, 9:01 pm - Anna: two',
    '02/01/2027, 9:00 am - Ben: three',
  ].join('\n')));
  await page.click('text=Make the book');
  await page.emulateMedia({ media: 'print' });
  const names = page.locator('#book .message b:visible'), texts = page.locator('#book .message p:visible');
  await expect(names).toHaveText(['Anna', 'Ben']);
  const tick = async (label) => {
    await page.emulateMedia({ media: 'screen' });
    await page.getByLabel(label).click();
    await page.emulateMedia({ media: 'print' });
  };

  await tick('Tick message from Anna, 21:00');
  await expect(texts).toHaveText([/two/, /three/]);
  await expect(names, 'the name moves to the next message').toHaveText(['Anna', 'Ben']);
  await tick('Tick all messages of Saturday 2 January');
  await expect(texts).toHaveText([/two/]);
  await expect(page.locator('h3:visible')).toHaveText(['December 2026']);
  await expect(page.locator('#book .cover p')).toHaveText('24 December 2026 to 24 December 2026');

  await page.emulateMedia({ media: 'screen' });
  await page.selectOption('#mode', 'only');
  await expect(page.locator('#count')).toHaveText('2 of 3 messages in the book');
  await page.click('text=Make the book');
  await expect(page.locator('#count'), 'ticks survive a new book').toHaveText('2 of 3 messages in the book');
  await page.emulateMedia({ media: 'print' });
  await expect(texts).toHaveText([/one/, /three/]);
});

test('uses the chosen theme and page size', async ({ page, browserName }) => {
  await pick(page, 'chat.txt', Buffer.from(chat));
  await page.check('[value=forest]');
  await page.selectOption('#size', '');
  await page.fill('#width', '100');
  await page.fill('#height', '254');
  await page.click('text=Make the book');
  await expect(page.locator('#bar')).toBeVisible();
  await expect(page.locator('#book .cover h2')).toHaveCSS('color', 'rgb(47, 107, 60)');
  expect(await page.evaluate(() => document.adoptedStyleSheets[0].cssRules[0].cssText)).toContain('100mm 254mm');
  if (browserName !== 'chromium') return; // Only Chromium can make a PDF here.
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  const [, width, height] = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
  expect(Math.abs(width - 100 / 25.4 * 72)).toBeLessThan(2);
  expect(Math.abs(height - 720)).toBeLessThan(2);
});

test('shows bubbles on the right side, with readable file names', async ({ page }) => {
  await pick(page, 'WhatsApp Chat with Anna.zip', makeZip({
    '_chat.txt': [
      '24/12/2026, 9:00 pm - Anna: Hello',
      '24/12/2026, 9:01 pm - Ben: 00000004-Aunt May.vcf (file attached)',
      '24/12/2026, 9:02 pm - Ben: PTT-1.opus (file attached)',
    ].join('\n'),
    '00000004-Aunt May.vcf': 'x',
    'PTT-1.opus': 'x',
  }));
  await expect(page.locator('#me')).toHaveValue('Ben');
  await page.selectOption('#size', '210 297');
  await page.click('text=Make the book');
  await expect(page.locator('#book .mine')).toHaveText([/Contact: Aunt May 21:01/, /Voice message 21:02/]);
  await page.selectOption('#me', 'Anna');
  await expect(page.locator('#book .mine')).toHaveText([/Hello/]);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.pages')).toHaveCSS('column-count', '2');
  await page.evaluate(() => document.querySelector('#book').classList.add('apple'));
  await expect(page.locator('.pages'), 'Apple cuts columns through photos').toHaveCSS('column-count', 'auto');
  await page.emulateMedia({ media: 'screen' });
  await page.selectOption('#columns', '1');
  await expect(page.locator('#status')).toContainText('The page changed');
  await expect(page.locator('#bar')).toBeHidden();
});

test('downloads a PDF of the chosen messages', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const long = Array.from({ length: 60 }, (_, i) => `line ${i}`).join('\n');
  await pick(page, 'chat.zip', makeZip({ '_chat.txt': `${chat}\n03/01/2027, 9:00 am - Ben: ${long}`, 'IMG-1.png': png, 'IMG-2.png': 'broken' }));
  await page.fill('#title', 'Anna / Ben');
  await page.click('text=Make the book');
  const save = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#pdf')]);
    return [download.suggestedFilename(), (await readFile(await download.path())).toString('latin1')];
  };
  const [name, pdf] = await save();
  expect(name).toBe('Anna Ben.pdf');
  expect(pdf).toMatch(/^%PDF-1\.4[^]*%%EOF\n$/);
  expect(pdf).toContain('/Count 4 ');
  await page.getByLabel('Tick all messages of Sunday 3 January').click();
  await expect(page.locator('#save'), 'an old PDF is not offered').toBeHidden();
  expect((await save())[1]).toContain('/Count 2 ');
  expect(errors).toEqual([]);
});

test('previews backgrounds and puts them in the PDF', async ({ page }) => {
  await pick(page, 'chat.txt', Buffer.from(chat));
  const sample = page.locator('#sample');
  await page.check('[name=background][value=""]');
  await expect(sample).toHaveCSS('background-image', 'none');
  await page.check('[value=messenger]');
  await page.check('[value=doodles]');
  await expect(sample).toHaveCSS('background-image', /blob:/);
  await expect(page.locator('#plainPrint')).toBeVisible();

  await page.check('[value=colour]');
  await page.fill('#colour', '#336699');
  await expect(sample).toHaveCSS('background-color', 'rgb(51, 102, 153)');
  await expect(sample).toHaveCSS('background-image', 'none');

  await page.check('[value=picture]');
  await page.setInputFiles('#picture', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('broken') });
  await expect(page.locator('#status')).toContainText('This picture could not be opened');
  await page.setInputFiles('#picture', { name: 'a.png', mimeType: 'image/png', buffer: png });
  await expect(sample).toHaveCSS('background-image', /blob:/);
  await page.click('text=Make the book');
  await expect(page.locator('#book')).toHaveCSS('background-image', /blob:/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#pdf')]);
  expect((await readFile(await download.path())).toString('latin1')).toContain('/Count 2 ');
});

test('makes a book from the sample chat, on a narrow screen', async ({ page }) => {
  await page.click('#trySample');
  await expect(page.locator('#status')).toContainText('Found 13 messages');
  await expect(page.locator('#me')).toHaveValue('Ben');
  await page.click('text=Make the book');
  await expect(page.locator('#book .message')).toHaveCount(13);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways scrolling').toBeLessThanOrEqual(0);
});

test('the answers for search engines match the page', async ({ page }) => {
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const said = data['@graph'].find((x) => x['@type'] === 'FAQPage').mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
  const shown = await page.locator('.faq details').evaluateAll((all) => all.map((d) => [d.querySelector('summary').textContent, d.querySelector('p').textContent]));
  expect(said).toEqual(shown);
  for (const file of ['share.png', 'icon-180.png', 'robots.txt', 'sitemap.xml', 'llms.txt', 'jakarta.woff2'])
    expect((await page.request.get(`/${file}`)).status(), file).toBe(200);
});

test('has policies, and keeps their promise to store nothing', async ({ page, context }) => {
  for (const [link, title] of [['Privacy policy', 'Privacy Policy'], ['Cookie policy', 'Cookie Policy'], ['Terms of use', 'Terms of Use']]) {
    await page.click(`footer >> text=${link}`);
    await expect(page.locator('h1')).toHaveText(title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.click('.brand');
  }
  await page.click('#trySample');
  await page.click('text=Make the book');
  await expect(page.locator('#bar')).toBeVisible();
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});
