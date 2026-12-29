import fs from 'node:fs';
import { handleLikes } from '../server/likes.mjs';

// 本机预览独立计数，不连线上服务，也不将数据写进 dist。
const folder = new URL('../node_modules/.cache/choumao/', import.meta.url);
const path = new URL('preview-likes.json', folder);
function load() {
  if (!fs.existsSync(path)) return null;
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  return { data, metadata: { count: data.length }, etag: String(data.length) };
}
const localStore = {
  getMetadata: load,
  getWithMetadata: load,
  setJSON(key, data, options) {
    const current = load();
    if (options.onlyIfNew ? current !== null : current?.etag !== options.onlyIfMatch)
      return { modified: false };
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path, JSON.stringify(data));
    return { modified: true };
  },
};

export async function previewLikes(req, res, port) {
  try {
    const url = 'http://127.0.0.1:' + port + req.url;
    let body = '';
    for await (const part of req) {
      body += part;
      if (body.length > 128) {
        res.writeHead(413).end();
        return;
      }
    }
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: body || undefined,
    });
    const response = await handleLikes(request, () => localStore);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch {
    res.writeHead(500).end();
  }
}
