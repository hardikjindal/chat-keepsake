// Draws the book on a canvas, page by page, and packs the pages in a PDF. Phones need this: Apple's print engine ignores the page design.
// shortcut: pages are pictures, so their text cannot be searched. Embed fonts if people ask for that.
// All sizes are CSS pixels and follow the print rules in style.css.
import { TILE } from './background.js';

const MM = 96 / 25.4;
const DOTS = 220; // Per inch.
const MAX_AREA = 16e6; // iPhones refuse a larger canvas.
const LINE = 20;
const SERIF = "Georgia, 'Noto Serif', serif";
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const RTL = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

function pieces(word, long) {
  if (!NO_SPACES.test(word)) return long ? word.match(/[^/?&=]+[/?&=]*|[/?&=]+/g) : [word];
  const list = [];
  for (const { segment, isWordLike } of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(word)) {
    if (isWordLike || !list.length) list.push(segment);
    else list[list.length - 1] += segment;
  }
  return list;
}

// Splits text into lines no wider than width. measure(text) gives a width.
export function wrap(text, width, measure) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    if (measure(paragraph) <= width) {
      lines.push(paragraph);
      continue;
    }
    for (const word of paragraph.match(/\s*\S+/g) ?? [''])
      for (const piece of pieces(word, measure(word.trim()) > width)) {
        if (measure(line + piece) <= width) {
          line += piece;
          continue;
        }
        if (line) lines.push(line);
        line = piece.trimStart();
        if (measure(line) <= width) continue;
        // One long word.
        const letters = [...new Intl.Segmenter().segment(line)].map((s) => s.segment);
        line = '';
        for (const letter of letters) {
          if (line && measure(line + letter) > width) {
            lines.push(line);
            line = '';
          }
          line += letter;
        }
      }
    lines.push(line);
  }
  return lines;
}

// pages: [{ jpeg: Blob, width, height }] in pixels. width and height: the paper in millimetres.
export function writePdf(pages, width, height, title) {
  const parts = [], starts = [];
  let size = 0;
  const put = (part) => { parts.push(part); size += part.size ?? part.length; }; // Text here is always ASCII.
  const object = (body, jpeg) => {
    starts.push(size);
    put(`${starts.length} 0 obj\n${body}\n`);
    if (jpeg) { put('stream\n'); put(jpeg); put('\nendstream\n'); }
    put('endobj\n');
  };
  const [w, h] = [width, height].map((n) => (n / 25.4 * 72).toFixed(2));
  const name = [...title].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  put('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  object(`<< /Title <feff${name}> >>`);
  pages.forEach((page, i) => {
    const id = 4 + i * 3, draw = `${w} 0 0 ${h} 0 0 cm /P Do`;
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(`<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.size} >>`, page.jpeg);
  });
  const table = size;
  put(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

// paper: { width, height, photo } in millimetres and columns. look: { bubbles, font, ink, accent, paper, mine, theirs, line, back }.
// back: { color, image: canvas, whole: true for one picture per page, plates: true to put text on plain plates }.
// messages: [{ month, day, name, mine, label, text, time, image }]. month, day and name are set only where they are shown.
export async function drawBook({ title, dates, messages, paper, look, onPage }) {
  const width = paper.width * MM, height = paper.height * MM;
  const scale = Math.min(DOTS / 96, Math.sqrt(MAX_AREA / (width * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const pen = canvas.getContext('2d');
  const pages = [];
  const left = 14 * MM, top = 15 * MM, bottom = height - 18 * MM, gap = 8 * MM;
  const room = (width - 2 * left - gap * (paper.columns - 1)) / paper.columns;
  let column = 0, y = top;

  const measure = (font) => (text) => { pen.font = font; return pen.measureText(text).width; };
  const write = (text, x, at, font, color, align = 'left', rtl = false) => {
    pen.font = font;
    pen.fillStyle = color;
    pen.textAlign = align;
    pen.direction = rtl ? 'rtl' : 'ltr';
    pen.fillText(text, x, at);
  };
  const rule = (from, to, at, color) => { pen.fillStyle = color; pen.fillRect(from, at, to - from, 1); };
  const { plates } = look.back;
  const plate = (x, at, wide, tall, round) => {
    if (!plates) return;
    pen.fillStyle = look.paper;
    pen.beginPath();
    pen.roundRect(x, at, wide, tall, round);
    pen.fill();
  };
  const newPage = () => {
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    const { color, image, whole } = look.back;
    pen.fillStyle = color;
    pen.fillRect(0, 0, width + 1, height + 1);
    if (image && whole) pen.drawImage(image, 0, 0, width, height);
    else if (image) for (let across = 0; across < width; across += TILE) for (let down = 0; down < height; down += TILE) pen.drawImage(image, across, down, TILE, TILE);
    column = 0;
    y = top;
  };
  const endPage = async () => {
    if (pages.length) write(String(pages.length + 1), width / 2, height - 8 * MM, `10.7px ${SERIF}`, look.ink, 'center');
    const jpeg = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    if (!jpeg) throw new Error('This device ran out of memory.');
    pages.push({ jpeg, width: canvas.width, height: canvas.height });
    onPage(pages.length);
  };
  const nextColumn = async () => {
    y = top;
    if (++column < paper.columns) return;
    await endPage();
    newPage();
  };

  // Cover
  newPage();
  pen.strokeStyle = look.accent;
  for (const inset of [0.5, 3.5]) pen.strokeRect(left + inset, top + inset, width - 2 * (left + inset), bottom - top - 2 * inset);
  let big = 38.4, lines;
  do {
    lines = wrap(title, width - 2 * left - 64, measure(`${big}px ${SERIF}`));
    big *= 0.9;
  } while (big > 10 && lines.length * big * 1.4 > (bottom - top) * 0.6);
  big /= 0.9;
  const wide = Math.max(measure(`13.3px ${look.font}`)(dates), ...lines.map(measure(`${big}px ${SERIF}`)));
  let at = (top + bottom - lines.length * big * 1.25 - 80) / 2;
  plate(width / 2 - wide / 2 - 32, at - 20, wide + 64, lines.length * big * 1.25 + 126, 8);
  for (const line of lines) write(line, width / 2, at += big * 1.25, `${big}px ${SERIF}`, look.accent, 'center', RTL.test(title));
  rule(width / 2 - 40, width / 2 + 40, at + 34, look.accent);
  write(dates, width / 2, at + 72, `13.3px ${look.font}`, look.ink, 'center');
  await endPage();
  newPage();

  const body = `13.33px ${look.font}`, label = `italic ${body}`, small = `11.2px ${look.font}`;
  for (const m of messages) {
    const edge = plates ? 3 : 0;
    const padX = !look.bubbles ? edge * 2.7 : m.image ? 4.8 : 11.2, padTop = !look.bubbles ? edge : m.image ? 4.8 : 6.4, padEnd = look.bubbles ? 6.4 : edge;
    const inset = look.bubbles && m.image ? 6.4 : 0; // A caption sits a little inside the edge of its photo.
    const most = (look.bubbles ? room * 0.88 : room) - 2 * padX;
    const rtl = RTL.test(m.text);

    const heads = [
      m.month && [y > top ? 32 : 0, 33, (at) => {
        const font = `25.6px ${SERIF}`, wide = measure(font)(m.month) + 32;
        plate(x + (room - wide) / 2, at, wide, 33, 8);
        write(m.month, x + room / 2, at + 25, font, look.accent, 'center');
      }],
      m.day && [y > top || m.month ? 17.6 : 0, 28, (at) => {
        const font = `italic 13.6px ${look.font}`, half = measure(font)(m.day) / 2 + 12;
        plate(x + room / 2 - half, at, half * 2, 21, 10);
        write(m.day, x + room / 2, at + 15, font, look.accent, 'center');
        if (plates) return;
        rule(x, x + room / 2 - half, at + 10, look.line);
        rule(x + room / 2 + half, x + room, at + 10, look.line);
      }],
      m.name && [m.day || y === top ? 0 : 9.6, 20, (at) => {
        const right = look.bubbles && m.mine, font = `bold 12.8px ${look.font}`, wide = measure(font)(m.name) + 16, inset = plates ? 8 : 0;
        plate(right ? x + room - wide : x, at, wide, 18, 8);
        write(m.name, right ? x + room - inset : x + inset, at + 14, font, look.accent, right ? 'right' : 'left');
      }],
    ].filter(Boolean);
    const headHeight = heads.reduce((sum, [before, tall]) => sum + before + tall, 0);

    let photoWidth = 0, photoHeight = 0;
    if (m.image) {
      const { naturalWidth: w, naturalHeight: h } = m.image;
      const fit = Math.min(1, most / w, Math.min(paper.photo * MM, Math.max(20, bottom - top - headHeight - padTop - padEnd - LINE)) / h);
      [photoWidth, photoHeight] = [w * fit, h * fit];
    }
    const textRoom = (m.image && look.bubbles ? Math.max(photoWidth, Math.min(most, 150)) : most) - 2 * inset;
    const rows = [
      ...(m.label ? wrap(m.label, textRoom, measure(label)).map((text) => ({ text, font: label })) : []),
      ...(m.text ? wrap(m.text, textRoom, measure(body)).map((text) => ({ text, font: body, rtl })) : []),
    ];
    for (const row of rows) row.width = measure(row.font)(row.text);
    // The time follows the last line, or gets its own.
    const timeWidth = measure(small)(m.time);
    if (!rows.length || rows.at(-1).width + 5 + timeWidth > textRoom) rows.push({ text: '', font: body, rtl, width: 0, alone: !rows.length });
    rows.at(-1).time = m.time;
    const inside = Math.max(photoWidth, ...rows.map((r) => r.width + (r.time ? (r.text ? 5 : 0) + timeWidth : 0) + 2 * inset));
    const boxWidth = inside + 2 * padX;

    // Keep the headings, the photo and the first lines together.
    const first = photoHeight + Math.min(rows.length, 3) * LINE + padTop + padEnd;
    if (y > top && y + headHeight + first > bottom) await nextColumn();
    let x = left + column * (room + gap);
    for (const [before, tall, draw] of heads) {
      if (y > top) y += before;
      draw(y);
      y += tall;
    }

    let photo = m.image;
    while (photo || rows.length) {
      const used = padTop + (photo ? photoHeight : 0) + padEnd;
      const fits = Math.max(1, Math.floor((bottom - y - used) / LINE));
      const now = rows.splice(0, fits);
      const tall = used + now.length * LINE;
      const boxLeft = look.bubbles && m.mine ? x + room - boxWidth : x;
      if (look.bubbles) {
        pen.beginPath();
        pen.roundRect(boxLeft + 0.5, y + 0.5, boxWidth - 1, tall - 1, m.mine ? [14, 3, 14, 14] : [3, 14, 14, 14]);
        pen.fillStyle = m.mine ? look.mine : look.theirs;
        pen.fill();
        pen.strokeStyle = look.line;
        pen.stroke();
      } else plate(boxLeft, y, boxWidth, tall, 6);
      let line = y + padTop;
      if (photo) {
        await photo.decode();
        pen.save();
        pen.beginPath();
        pen.roundRect(boxLeft + padX, line, photoWidth, photoHeight, 7);
        pen.clip();
        pen.drawImage(photo, boxLeft + padX, line, photoWidth, photoHeight);
        pen.restore();
        line += photoHeight;
        photo = null;
      }
      const from = boxLeft + padX + inset, to = look.bubbles || plates ? boxLeft + boxWidth - padX - inset : x + room;
      for (const row of now) {
        const base = line + 14.5;
        write(row.text, row.rtl ? to : from, base, row.font, look.ink, row.rtl ? 'right' : 'left', row.rtl);
        if (row.time) {
          const space = row.text ? row.width + 5 : 0;
          if (row.alone && look.bubbles) write(row.time, to, base, small, '#5f544c', 'right');
          else write(row.time, row.rtl ? to - space : from + space, base, small, '#5f544c', row.rtl ? 'right' : 'left');
        }
        line += LINE;
      }
      y += tall;
      if (!rows.length) break;
      await nextColumn();
      x = left + column * (room + gap);
    }
    y += look.bubbles ? 4.8 : 5.6;
  }
  await endPage();
  canvas.width = 0;
  return writePdf(pages, paper.width, paper.height, title);
}
