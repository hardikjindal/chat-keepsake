// Draws the page backgrounds. The doodles are our own: WhatsApp's wallpaper belongs to WhatsApp.
export const TILE = 240; // Side of a pattern tile in CSS pixels.
const SHARP = 3; // Canvas pixels per CSS pixel, for print.

// Each shape fits a box of 24 × 24.
const HEART = 'M12 20C4 14 3 9 6 6.5C8.5 4.5 11 6 12 8.5C13 6 15.5 4.5 18 6.5C21 9 20 14 12 20Z';
const STAR = 'M12 3l2.6 6 6.4.6-4.8 4.3 1.4 6.3L12 16.9 6.4 20.2l1.4-6.3L3 9.6 9.4 9Z';
const DOODLES = [
  HEART,
  'M4 6h16v10h-9l-4 4v-4H4Z',
  'M3 8h4l2-3h6l2 3h4v11H3ZM15.5 13.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0',
  'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 9h2a2.5 2.5 0 0 1 0 5h-2M8 3v2M12 3v2',
  STAR,
  'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0M19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0',
  'M3 6h18v12H3ZM3 6l9 7 9-7',
  'M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0M9 9v1M15 9v1M8 14c2 3 6 3 8 0',
  'M5 19C4 10 10 4 20 4c0 10-6 16-15 15ZM5 19L14 10',
  'M19 15A8 8 0 1 1 10 4a7 7 0 0 0 9 11Z',
  'M4 10h16v10H4ZM3 7h18v3H3ZM12 7v13M12 7C8 7 7 3 9 3s3 4 3 4 1-4 3-4 1 4-3 4',
  'M12 15c-4 0-6-4-6-7a6 6 0 0 1 12 0c0 3-2 7-6 7ZM12 15c-2 3 2 4 0 7',
  'M3 11L21 4l-6 17-3-7ZM12 14L21 4',
];

function newCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return canvas;
}

export function pattern(kind, paper, line) {
  const canvas = newCanvas(TILE * SHARP, TILE * SHARP), pen = canvas.getContext('2d');
  pen.scale(SHARP, SHARP);
  pen.fillStyle = paper;
  pen.fillRect(0, 0, TILE, TILE);
  pen.fillStyle = pen.strokeStyle = line;
  pen.lineJoin = pen.lineCap = 'round';
  const shape = (path, x, y, size, turn, solid) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.scale(size / 24, size / 24);
    pen.translate(-12, -12);
    pen.lineWidth = 1.2 * 24 / size;
    pen[solid ? 'fill' : 'stroke'](new Path2D(path));
    pen.restore();
  };
  pen.globalAlpha = 0.6;
  if (kind === 'squares') for (let at = 0; at < TILE; at += 20) { pen.fillRect(at, 0, 0.7, TILE); pen.fillRect(0, at, TILE, 0.7); }
  if (kind === 'dots') for (let i = 0; i < 144; i++) {
    pen.beginPath();
    pen.arc(10 + (i % 12) * 20, 10 + Math.floor(i / 12) * 20, 1.3, 0, 7);
    pen.fill();
  }
  if (kind === 'hearts' || kind === 'stars') for (let i = 0; i < 16; i++) {
    const row = Math.floor(i / 4), x = 15 + (i % 4) * 60 + (row % 2) * 30;
    shape(kind === 'hearts' ? HEART : STAR, x, 30 + row * 60, i % 3 ? 13 : 20, (i % 5 - 2) * 0.15, true);
  }
  if (kind === 'doodles') for (let i = 0; i < 25; i++) {
    const x = 24 + (i % 5) * 48, y = 24 + Math.floor(i / 5) * 48;
    shape(DOODLES[i * 5 % DOODLES.length], x + (i * 7 % 9) - 4, y + (i * 5 % 9) - 4, 27 + i * 3 % 5, (i * 4 % 9 - 4) * 0.14);
  }
  return canvas;
}

// Fits a picture to the whole page, cropped at the edges. fade: 0 keeps it, 1 hides it.
export async function picture(file, width, height, paper, fade) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const sharp = Math.min(1 / scale, 2000 / Math.max(width, height));
  const canvas = newCanvas(width * sharp, height * sharp), pen = canvas.getContext('2d');
  pen.fillStyle = paper;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.globalAlpha = 1 - fade;
  const w = bitmap.width * scale * sharp, h = bitmap.height * scale * sharp;
  pen.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  bitmap.close();
  return canvas;
}
