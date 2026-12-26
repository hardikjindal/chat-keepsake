// A tiny local server for trying the page. Usage: node serve.js [--phone]
// By default only this computer can connect. --phone also lets devices on the same Wi-Fi in.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';

const phone = process.argv.includes('--phone');
const port = Number(process.env.PORT) || 8140;
const site = new URL('./site/', import.meta.url);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain', xml: 'application/xml' };

createServer(async (req, res) => {
  let name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!name.includes('.')) name += '.html';
  const type = types[name.split('.').pop()];
  try {
    // Only files listed in the site folder are served, so no address can reach outside it.
    if (!type || !(await readdir(site)).includes(name)) return res.writeHead(404).end();
    const body = await readFile(new URL(name, site));
    res.writeHead(200, { 'content-type': /image|font/.test(type) ? type : `${type}; charset=utf-8`, 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(500).end();
  }
}).listen(port, phone ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`On this computer: http://localhost:${port}`);
  if (!phone) return;
  for (const net of Object.values(networkInterfaces()).flat())
    if (net.family === 'IPv4' && !net.internal) console.log(`On your phone, try: http://${net.address}:${port}`);
});
