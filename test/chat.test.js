import test from 'node:test';
import assert from 'node:assert/strict';
import { readChat } from '../chat.js';
import { openZip } from '../zip.js';
import { makeZip } from './make-zip.js';

const brief = (chat) => chat.messages.map((m) => [m.date, m.time, m.sender, m.text]);

test('reads an Android chat with several lines, notices and missing media', () => {
  const chat = readChat([
    '25/12/2026, 9:41\u202fpm - Messages and calls are end-to-end encrypted.',
    '25/12/2026, 9:41\u202fpm - Anna: Hello',
    'second line: still Anna',
    '',
    'fourth line',
    '26/12/2026, 12:05\u202fam - Ben K: <Media omitted>',
    '26/12/2026, 12:06\u202fam - Ben K: Café at 8? 🎉 <This message was edited>',
    '26/12/2026, 12:07\u202fam - Anna: This message was deleted',
  ].join('\n'));
  assert.deepEqual(brief(chat), [
    ['2026-12-25', '21:41', 'Anna', 'Hello\nsecond line: still Anna\n\nfourth line'],
    ['2026-12-26', '00:06', 'Ben K', 'Café at 8? 🎉'],
  ]);
  assert.equal(chat.leftOut, 3);
});

test('reads an iPhone chat with its hidden marks', () => {
  const chat = readChat([
    '[12/25/26, 9:41:05\u202fPM] Family: \u200eMessages and calls are end-to-end encrypted.',
    '\u200e[12/25/26, 9:42:00\u202fPM] ~\u202fAnna: \u200e<attached: 00001-PHOTO.jpg>',
    '[12/25/26, 9:43:00\u202fPM] Ben: \u200eimage omitted',
    '[12/25/26, 9:44:00\u202fPM] Ben: Lovely! \u200e<This message was edited>',
  ].join('\r\n'), ['00001-PHOTO.jpg']);
  assert.equal(chat.order, 'mdy');
  assert.deepEqual(chat.messages.map((m) => [m.sender, m.text, m.file, m.photo]), [
    ['Anna', '', '00001-PHOTO.jpg', true],
    ['Ben', 'Lovely!', undefined, false],
  ]);
});

test('finds attachments by file name, whatever the wording, with captions', () => {
  const chat = readChat([
    '25.12.26, 21:41 - Anna: \u200eIMG-1.jpg (attached file)\nOur dog',
    '25.12.26, 21:42 - Anna: \u200ePTT-1.opus (attached file)',
    '25.12.26, 21:43 - Anna: notes.txt (old)',
  ].join('\n'), ['IMG-1.jpg', 'PTT-1.opus']);
  assert.deepEqual(chat.messages.map((m) => [m.text, m.file, m.photo]), [
    ['Our dog', 'IMG-1.jpg', true],
    ['', 'PTT-1.opus', false],
    ['notes.txt (old)', undefined, false],
  ]);
});

test('works out day and month order', () => {
  const chat = (...dates) => dates.map((d) => `${d}, 10:00 - A: x`).join('\n');
  assert.equal(readChat(chat('01/02/26', '13/02/26')).order, 'dmy');
  assert.equal(readChat(chat('02/01/26', '02/13/26')).order, 'mdy');
  assert.equal(readChat(chat('02/11/26', '02/12/26', '03/01/26')).order, 'mdy', 'time must run forwards');
  assert.equal(readChat(chat('2026-02-13')).messages[0].date, '2026-02-13');
  assert.equal(readChat(chat('01/02/26'), [], 'mdy').messages[0].date, '2026-01-02', 'the user can choose');
});

test('a pasted line with an impossible date stays in its message', () => {
  const chat = readChat('25/12/26, 10:00 - A: look\n99/99/26, 10:00 - B: pasted');
  assert.equal(chat.messages.length, 1);
  assert.match(chat.messages[0].text, /pasted/);
});

test('reads the zip64 form of very large exports', async () => {
  const good = makeZip({ '_chat.txt': 'hello', 'a.jpg': 'abc' }, true);
  const zip = await openZip(new Blob([good]));
  assert.deepEqual(zip.names, ['_chat.txt', 'a.jpg']);
  assert.equal(await (await zip.read('a.jpg')).text(), 'abc');
  await assert.rejects(openZip(new Blob([good.subarray(1)])), /damaged/);
});

test('reads zip entries and refuses broken files', async () => {
  const good = makeZip({ '_chat.txt': 'café'.repeat(100), 'café.jpg': 'abc' });
  const zip = await openZip(new Blob([good]));
  assert.deepEqual(zip.names, ['_chat.txt', 'café.jpg']);
  assert.equal(await (await zip.read('_chat.txt')).text(), 'café'.repeat(100));
  await assert.rejects(openZip(new Blob([good.subarray(0, 60)])), /not a complete zip/);
  await assert.rejects(openZip(new Blob(['hello'])), /not a complete zip/);
});
