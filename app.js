import { readChat } from './chat.js';
import { openZip } from './zip.js';

const $ = (id) => document.getElementById(id);
const DOTS = 8.4; // Photo pixels per millimetre of paper: about 210 dots per inch.
const paper = new CSSStyleSheet(), tint = new CSSStyleSheet();
document.adoptedStyleSheets = [paper, tint];
// Safari, and every browser on iPhone and iPad, cuts columns through photos and ignores the @page size, colour and numbers.
const apple = CSS.supports('font', '-apple-system-body');
$('book').classList.toggle('apple', apple);
$('apple').hidden = !apple;
let chat, zip, text, photoSize, links = [], items = [], ticked = new Set();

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
  $('bar').hidden = true;
  items = [];
}

function setPaper() {
  const [width, height] = $('size').value ? $('size').value.split(' ').map(Number) : [$('width').valueAsNumber, $('height').valueAsNumber];
  const columns = Number($('columns').value) || (width >= 200 ? 2 : 1);
  const photo = Math.round(height * 0.45);
  photoSize = Math.round(Math.max((width - 28) / columns, photo) * DOTS); // The side margins take 28 mm.
  paper.replaceSync(`@page { size: ${width}mm ${height}mm; } article { --photo: ${photo}mm; --cover: ${height - 34}mm; --columns: ${columns > 1 ? columns : 'auto'}; }`);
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
  ticked.clear();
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
  $('me').replaceChildren(...people.map((name) => new Option(name)));
  // The export is named after the other person, so the right side is for whoever is not in that name.
  $('me').value = people.find((name) => !file.name.includes(name)) ?? people[0];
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
  ticked.clear();
  chat = next;
  setDates();
});

function setLook() {
  $('book').dataset.theme = $('theme').value;
  $('book').dataset.layout = $('layout').value;
  // Colours the printed page to its edges. @page cannot read the theme's variables.
  tint.replaceSync(`@page { background: ${getComputedStyle($('book')).getPropertyValue('--paper')}; }`);
  $('mine').hidden = $('layout').value !== 'bubbles';
  for (const { m, box } of items) box.classList.toggle('mine', m.sender === $('me').value);
}
for (const id of ['theme', 'layout', 'me']) $(id).addEventListener('change', setLook);

// Photos are sized for the page, so a new page needs a new book. Ticks are kept.
for (const id of ['size', 'width', 'height', 'columns']) $(id).addEventListener('change', () => {
  if (!items.length) return;
  clearBook();
  say('The page changed. Choose "Make the book" again.');
});

$('size').addEventListener('change', () => {
  const own = !$('size').value;
  $('own').hidden = !own;
  $('width').disabled = $('height').disabled = !own;
});

// Smaller copies keep the page and the PDF light. One photo is opened at a time.
async function smallPhoto(name) {
  const bitmap = await createImageBitmap(await zip.read(name));
  const scale = Math.min(1, photoSize / Math.max(bitmap.width, bitmap.height));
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

function addTick(box, label) {
  const tick = add(box, 'input', 'pick');
  tick.type = 'checkbox';
  tick.setAttribute('aria-label', label);
  return tick;
}

// Hides what will not be printed, and keeps a name above the first printed message of each person.
function showChoice() {
  const only = $('mode').value === 'only';
  const used = new Set(), full = new Map();
  let day, sender, first, last, count = 0;
  for (const { m, box, tick, name, dayBox, monthBox } of items) {
    if (dayBox !== day) {
      day = dayBox;
      sender = null;
      full.set(day, true);
    }
    tick.checked = ticked.has(m);
    if (!tick.checked) full.set(day, false);
    const keep = tick.checked === only;
    box.classList.toggle('out', !keep);
    name.hidden = keep && m.sender === sender;
    if (!keep) continue;
    sender = m.sender;
    used.add(dayBox).add(monthBox);
    first ||= m;
    last = m;
    count++;
  }
  for (const el of $('book').querySelectorAll('h3, h4')) el.classList.toggle('out', !used.has(el));
  for (const [el, all] of full) el.querySelector('.pick').checked = all;
  const long = { day: 'numeric', month: 'long', year: 'numeric' };
  $('dates').textContent = first ? `${show(first.date, long)} to ${show(last.date, long)}` : '';
  $('count').textContent = `${count.toLocaleString('en')} of ${items.length.toLocaleString('en')} messages will be printed`;
  $('print').disabled = !count;
}

$('mode').addEventListener('change', showChoice);
$('book').addEventListener('change', ({ target }) => {
  const box = target.parentElement;
  for (const item of items)
    if (item.box === box || item.dayBox === box) ticked[target.checked ? 'add' : 'delete'](item.m);
  showChoice();
});

// 00000004-Anna Smith.vcf is a contact card. Names of recordings and videos say nothing to a reader.
function fileLabel(name) {
  if (/\.(opus|m4a|mp3|aac|ogg|amr)$/i.test(name)) return '🎤 Voice message';
  if (/\.(mp4|mov|3gp|avi|webm)$/i.test(name)) return '🎬 Video';
  const plain = name.replace(/^\d{8}-/, '');
  return /\.vcf$/i.test(plain) ? `👤 Contact: ${plain.slice(0, -4)}` : `📎 ${plain}`;
}

async function makeBook(messages) {
  const cover = add($('book'), 'header', 'cover');
  add(cover, 'h2', '', $('title').value).dir = 'auto';
  add(cover, 'p').id = 'dates';
  const book = add($('book'), 'div', 'pages');

  let month, day, monthBox, dayBox, unread = 0;
  const photos = [];
  for (const m of messages) {
    if (m.date.slice(0, 7) !== month) {
      month = m.date.slice(0, 7);
      monthBox = add(book, 'h3', '', show(m.date, { month: 'long', year: 'numeric' }));
    }
    if (m.date !== day) {
      day = m.date;
      const label = show(m.date, { weekday: 'long', day: 'numeric', month: 'long' });
      dayBox = add(book, 'h4');
      addTick(dayBox, `Tick all messages of ${label}`);
      add(dayBox, 'span', '', label);
    }
    const box = add(book, 'section', 'message');
    const tick = addTick(box, `Tick message from ${m.sender}, ${m.time}`);
    const name = add(box, 'b', '', m.sender);
    name.dir = 'auto';
    items.push({ m, box, tick, name, dayBox, monthBox });
    const bubble = add(box, 'div', 'bubble');
    if (m.photo && $('photos').checked) photos.push([add(bubble, 'div', 'photo'), m.file]);
    else if (m.file) add(bubble, 'i', '', m.photo ? '📷 Photo' : fileLabel(m.file));
    const p = add(bubble, 'p', m.text ? '' : 'bare', m.text);
    p.dir = 'auto';
    add(p, 'time', '', ` ${m.time}`);
  }

  setLook();
  showChoice();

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
  setPaper();
  if (!messages.length) return say('There are no messages between those dates.');
  const controls = document.querySelectorAll('main input, main select, main button');
  controls.forEach((el) => { el.disabled = true; });
  say('Making the book…');
  try {
    const unread = await makeBook(messages);
    $('bar').hidden = false;
    say(`Your book is ready.${unread ? ` ${unread} ${unread === 1 ? 'photo' : 'photos'} could not be read.` : ''} Tick messages to leave them out, or to print only those. For a PDF, choose "Save as PDF" in the print window. Leave its margins on "Default".`);
  } catch (error) {
    clearBook();
    say(`The book could not be made. ${error.message}`);
  } finally {
    controls.forEach((el) => { el.disabled = false; });
  }
});

$('print').addEventListener('click', () => print());
