import test from 'node:test';
import assert from 'node:assert/strict';
import { readChat } from '../site/chat.js';
import { openZip } from '../site/zip.js';
import { wrap, writePdf } from '../site/pdf.js';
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

test('wraps lines without losing text, in any language', () => {
  const lines = (text) => wrap(text, 10, (s) => [...s].length);
  assert.deepEqual(lines('one two three\n\nfour'), ['one two', 'three', '', 'four']);
  assert.deepEqual(lines('see abcdefghijklmnop ok'), ['see', 'abcdefghij', 'klmnop ok']);
  assert.deepEqual(lines('at a.com/bcd?efgh=ij'), ['at a.com/', 'bcd?efgh=', 'ij']);
  const chinese = '今天天气很好我们一起去公园散步吧。';
  assert.equal(lines(chinese).join(''), chinese);
  assert.ok(lines(chinese).every((line) => [...line].length <= 10));
});

test('writes a PDF whose index points at every object', async () => {
  const jpeg = new Blob([new Uint8Array([255, 216, 0, 200, 255, 217])]);
  const pdf = Buffer.from(await writePdf([1, 2].map(() => ({ jpeg, width: 10, height: 20 })), 148, 210, 'Zoë 🎉').arrayBuffer()).toString('latin1');
  const starts = [...pdf.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(starts.length, 9);
  starts.forEach((at, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj\n`, at)));
  assert.ok(pdf.startsWith('xref', Number(/startxref\n(\d+)/.exec(pdf)[1])));
  assert.match(pdf, /MediaBox \[0 0 419\.53 595\.28\]/);
});
