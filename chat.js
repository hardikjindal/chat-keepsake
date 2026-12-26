// Reads the text file that WhatsApp makes with "Export chat".
// Android: 25/12/2026, 9:41 pm - Asha: Hello
// iPhone:  [25/12/2026, 9:41:05 PM] Asha: Hello
const HEAD = /^[\u200e\u200f\ufeff]*(\[)?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?(?:\s*([ap])\.?\s?m\.?)?(?:\]\s|\s-\s)/i;
const PHOTO = /\.(jpe?g|png|webp)$/i;

function readHead(line) {
  const m = HEAD.exec(line);
  if (!m) return null;
  let hour = Number(m[5]);
  if (m[7]) hour = (hour % 12) + (m[7].toLowerCase() === 'p' ? 12 : 0);
  return { iphone: Boolean(m[1]), parts: [m[2], m[3], m[4]], time: `${String(hour).padStart(2, '0')}:${m[6]}`, rest: line.slice(m[0].length) };
}

function toDate([a, b, c], order) {
  const [y, m, d] = a.length === 4 ? [a, b, c] : order === 'mdy' ? [c, a, b] : [c, b, a];
  const year = y.length === 2 ? 2000 + Number(y) : Number(y);
  const date = new Date(Date.UTC(year, m - 1, d));
  const real = date.getUTCMonth() === m - 1 && date.getUTCDate() === Number(d);
  return real ? date.toISOString().slice(0, 10) : null;
}

// 03/04/2026 can be 3 April or 4 March. Look for a number over 12, then for the order in which time runs forwards.
function guessOrder(heads) {
  const over = (i) => heads.filter((h) => h.parts[0].length < 4 && Number(h.parts[i]) > 12).length;
  if (over(0) !== over(1)) return over(0) > over(1) ? 'dmy' : 'mdy';
  const backwards = (order) => {
    const dates = heads.map((h) => toDate(h.parts, order));
    return dates.filter((d, i) => i && d < dates[i - 1]).length;
  };
  return backwards('mdy') < backwards('dmy') ? 'mdy' : 'dmy';
}

function attachment(body, files) {
  const android = /^\u200e?(.+\.\w{2,5}) \([^()]+\)(?:\n|$)/.exec(body);
  const iphone = /\u200e?<[^:<>]+: ?([^<>]+\.\w{2,5})>/.exec(body);
  const found = [android, iphone].find((m) => m && files.has(m[1]));
  return found && { file: found[1], text: body.replace(found[0], '').trim() };
}

// Returns { messages: [{ date, time, sender, text, file, photo }], leftOut, order }.
// leftOut counts notices, deleted messages and media that is not in the export.
export function readChat(text, fileNames = [], order) {
  const files = new Set(fileNames);
  const lines = text.split(/\r?\n/);
  const heads = lines.map(readHead);
  order ||= guessOrder(heads.filter(Boolean));

  const raw = [];
  lines.forEach((line, i) => {
    const head = heads[i];
    const date = head && toDate(head.parts, order);
    if (date) raw.push({ ...head, date, body: head.rest });
    else if (raw.length) raw.at(-1).body += `\n${line}`;
  });

  const messages = [];
  for (const { date, time, iphone, body } of raw) {
    const m = /^([^:\n]+): ([\s\S]*)$/.exec(body);
    if (!m) continue;
    const sender = m[1].replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/^~\s*/, '').trim();
    const media = attachment(m[2], files);
    // iPhone marks its own notices with U+200E. Android writes <Media omitted>.
    if (!media && ((iphone && m[2].startsWith('\u200e')) || /^<[^<>]+>\s*$/.test(m[2]))) continue;
    const said = (media ? media.text : m[2])
      .replace(/\s*(?:\u200e<[^<>]+>|<This message was edited>)\s*$/, '')
      .replace(/^\u200e/, '')
      .trim();
    if (!said && !media) continue;
    if (/^(This message was deleted|You deleted this message)\.?$/.test(said)) continue;
    messages.push({ date, time, sender, text: said, file: media?.file, photo: Boolean(media && PHOTO.test(media.file)) });
  }
  return { messages, leftOut: raw.length - messages.length, order };
}
