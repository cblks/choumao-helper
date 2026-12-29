import { previewLikes } from './preview-likes.mjs';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../dist/', import.meta.url);
const files = new Set(readdirSync(root));
const types = {
  html: 'text/html',
  webmanifest: 'application/manifest+json',
  css: 'text/css',
  js: 'text/javascript',
  webp: 'image/webp',
  png: 'image/png',
  wasm: 'application/wasm',
  txt: 'text/plain',
};
const port = Number(process.env.PORT || 4173);
createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/.netlify/functions/likes') return previewLikes(req, res, port);
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!files.has(file) || !['HEAD', 'GET'].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-cache' });
  res.end(readFileSync(new URL(file, root)));
}).listen(port, '127.0.0.1', () => console.log('本机预览 http://127.0.0.1:' + port + '/'));
