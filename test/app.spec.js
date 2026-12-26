import { expect, test } from '@playwright/test';
import { makeZip } from './make-zip.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const chat = [
  '24/12/2026, 9:00 pm - Asha: <b>Hello</b>',
  '25/12/2026, 9:00 am - Ravi: IMG-1.png (file attached)',
  'Our tree',
  '25/12/2026, 9:01 am - Ravi: IMG-2.png (file attached)',
  '02/01/2027, 9:00 am - Asha: Happy new year',
].join('\n');
const pick = (page, name, buffer) => page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer });

test.beforeEach(({ page }) => page.goto('/'));

test('makes a book with photos and sends nothing', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => { if (!/^blob:|\/icon\.svg$/.test(r.url())) requests.push(r.url()); });
  await pick(page, 'chat.zip', makeZip({ 'WhatsApp Chat with Asha.txt': chat, 'IMG-1.png': png, 'IMG-2.png': 'broken', 'other.txt': 'a shared note' }));
  await expect(page.locator('#status')).toContainText('Found 4 messages and 2 photos');
  await page.fill('#title', 'Asha & Ravi');
  await page.click('text=Make the book');
  await expect(page.locator('#status')).toContainText('Your book is ready. 1 photo could not be read');
  await expect(page.locator('.cover h2')).toHaveText('Asha & Ravi');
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
  await expect(page.locator('.message')).toHaveCount(2);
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
