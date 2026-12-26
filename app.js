import { readChat } from './chat.js';
import { openZip } from './zip.js';

const $ = (id) => document.getElementById(id);
const PHOTO_SIZE = 1000; // Longest side in pixels: about 250 dots per inch on an A5 page.
let chat, zip, text, links = [];

const say = (message) => { $('status').textContent = message; };
const add = (parent, tag, className, content) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content) el.textContent = content;
  parent.append(el);
  return el;
};
const show = (date, options) => new Date(`${date}T00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });

function clearBook() {
  links.forEach((link) => URL.revokeObjectURL(link));
  links = [];
  $('book').replaceChildren();
  $('print').hidden = true;
}

function setDates() {
  const dates = chat.messages.map((m) => m.date).sort();
  $('from').value = dates[0];
  $('to').value = dates.at(-1);
}

$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  if (!file) return;
  clearBook();
  $('options').hidden = true;
  zip = null;
  say('Reading the chat…');
  try {
    if (/\.txt$/i.test(file.name)) {
      text = await file.text();
      chat = readChat(text);
    } else {
      zip = await openZip(file);
      chat = { messages: [] };
      // People also send .txt files in chats, so keep the one with the most messages.
      for (const name of zip.names.filter((n) => /\.txt$/i.test(n))) {
        const thisText = await (await zip.read(name)).text();
        const thisChat = readChat(thisText, zip.names);
        if (thisChat.messages.length > chat.messages.length) [chat, text] = [thisChat, thisText];
      }
    }
    if (!chat.messages.length) throw new Error('No messages found. Choose the file that WhatsApp made with "Export chat".');
  } catch (error) {
    say(error.message);
    return;
  }
  const people = [...new Set(chat.messages.map((m) => m.sender))];
  $('title').value = people.length <= 3 ? people.join(' and ') : 'Our chat';
  $('order').value = chat.order;
  setDates();
  $('options').hidden = false;
  const photos = chat.messages.filter((m) => m.photo).length;
  say(`Found ${chat.messages.length.toLocaleString('en')} messages and ${photos.toLocaleString('en')} photos. Left out ${chat.leftOut.toLocaleString('en')} notices, deleted messages and missing media.`);
});

$('order').addEventListener('change', () => {
  const next = readChat(text, zip?.names, $('order').value);
  if (!next.messages.length) {
    $('order').value = chat.order;
    return say('The dates in this file do not fit that order.');
  }
  clearBook();
  chat = next;
  setDates();
});

// Smaller copies keep the page and the PDF light. One photo is opened at a time.
async function smallPhoto(name) {
  const bitmap = await createImageBitmap(await zip.read(name));
  const scale = Math.min(1, PHOTO_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  canvas.width = 0;
  if (!blob) throw new Error('This device ran out of memory.');
  return blob;
}

async function addPhoto(box, name) {
  const link = URL.createObjectURL(await smallPhoto(name));
  links.push(link);
  const img = document.createElement('img');
  img.alt = '';
  const loaded = new Promise((done, fail) => { img.onload = done; img.onerror = fail; });
  img.src = link;
  await loaded;
  box.append(img);
}

async function makeBook(messages) {
  const book = $('book');
  const cover = add(book, 'header', 'cover');
  add(cover, 'h2', '', $('title').value).dir = 'auto';
  const long = { day: 'numeric', month: 'long', year: 'numeric' };
  add(cover, 'p', '', `${show(messages[0].date, long)} to ${show(messages.at(-1).date, long)}`);

  let month, day, sender, unread = 0;
  const photos = [];
  for (const m of messages) {
    if (m.date.slice(0, 7) !== month) {
      month = m.date.slice(0, 7);
      add(book, 'h3', '', show(m.date, { month: 'long', year: 'numeric' }));
    }
    if (m.date !== day) {
      day = m.date;
      sender = null;
      add(book, 'h4', '', show(m.date, { weekday: 'long', day: 'numeric', month: 'long' }));
    }
    const box = add(book, 'section', 'message');
    if (m.sender !== sender) {
      sender = m.sender;
      add(box, 'b', '', sender).dir = 'auto';
    }
    if (m.photo && $('photos').checked) photos.push([add(box, 'div', 'photo'), m.file]);
    else if (m.file) add(box, 'i', '', m.photo ? 'Photo' : `File: ${m.file}`);
    const p = add(box, 'p', '', m.text);
    p.dir = 'auto';
    add(p, 'time', '', ` ${m.time}`);
  }

  for (const [i, [box, name]] of photos.entries()) {
    if (i % 10 === 0) say(`Adding photo ${i + 1} of ${photos.length}…`);
    try {
      await addPhoto(box, name);
    } catch {
      unread++;
      add(box, 'i', '', 'This photo could not be read');
    }
  }
  return unread;
}

$('options').addEventListener('submit', async (event) => {
  event.preventDefault();
  const messages = chat.messages.filter((m) => m.date >= $('from').value && m.date <= $('to').value);
  clearBook();
  if (!messages.length) return say('There are no messages between those dates.');
  const controls = document.querySelectorAll('main input, main select, main button');
  controls.forEach((el) => { el.disabled = true; });
  say('Making the book…');
  try {
    const unread = await makeBook(messages);
    $('print').hidden = false;
    say(`Your book is ready.${unread ? ` ${unread} ${unread === 1 ? 'photo' : 'photos'} could not be read.` : ''} For a PDF, choose "Save as PDF" in the print window.`);
  } catch (error) {
    clearBook();
    say(`The book could not be made. ${error.message}`);
  } finally {
    controls.forEach((el) => { el.disabled = false; });
  }
});

$('print').addEventListener('click', () => print());
