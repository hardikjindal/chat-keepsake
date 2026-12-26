// A tiny local server for trying the page. Usage: node serve.js [--phone]
// By default only this computer can connect. --phone also lets devices on the same Wi-Fi in.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';

const phone = process.argv.includes('--phone');
const port = Number(process.env.PORT) || 8140;
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
// Only the app's own files are served, never the whole folder.
const allowed = /^\/(index\.html|(?:app|background|chat|pdf|zip)\.js|style\.css|icon\.svg)$/;

createServer(async (req, res) => {
  const path = req.url.split('?')[0].replace(/^\/$/, '/index.html');
  if (!allowed.test(path)) return res.writeHead(404).end();
  try {
    const body = await readFile(new URL(`.${path}`, import.meta.url));
    res.writeHead(200, { 'content-type': `${types[path.split('.').pop()]}; charset=utf-8`, 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(500).end();
  }
}).listen(port, phone ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`On this computer: http://localhost:${port}`);
  if (!phone) return;
  for (const net of Object.values(networkInterfaces()).flat())
    if (net.family === 'IPv4' && !net.internal) console.log(`On your phone, try: http://${net.address}:${port}`);
});
