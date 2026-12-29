import { build } from 'esbuild';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

// 只发布明确列出的静态文件，避免把开发目录、备份或本地配置带进离线缓存。
const files = [
  'index.html',
  'app.webmanifest',
  'style.css',
  'shows.css',
  'kittens.webp',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
];
fs.mkdirSync('dist', { recursive: true });
const assets = [...files, 'app.js', 'worker.js', 'mp3.wasm', 'licenses.txt'].sort();
for (const file of fs.readdirSync('dist')) {
  if (file !== 'sw.js' && !assets.includes(file))
    throw new Error('dist 中有额外文件，请移出后再构建。' + file);
}
for (const file of files) fs.copyFileSync('public/' + file, 'dist/' + file);

await build({
  entryPoints: { app: 'src/app.js', worker: 'src/audio-worker.js' },
  outdir: 'dist',
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'safari16',
  minify: true,
  legalComments: 'inline',
});
fs.copyFileSync('node_modules/wasm-media-encoders/wasm/mp3.wasm', 'dist/mp3.wasm');

const read = (path) => fs.readFileSync(path, 'utf8');
const notices = [read('LICENSE'), read('docs/NOTICE.md'), read('docs/LAME-COPYING.txt')];
for (const name of ['mediabunny', 'wasm-media-encoders', '@swc/helpers', '@zip.js/zip.js']) {
  const folder = 'node_modules/' + name + '/';
  const { version } = JSON.parse(read(folder + 'package.json'));
  notices.push(name + ' ' + version + '\n' + read(folder + 'LICENSE'));
}
fs.writeFileSync('dist/licenses.txt', notices.join('\n\n'));

// 文件名、内容或离线策略变化，都要换一个缓存版本。

const offline = read('src/offline.js');
const hash = createHash('sha256').update(offline);
for (const file of assets) hash.update(file).update(fs.readFileSync('dist/' + file));
const version = hash.digest('hex').slice(0, 12);
fs.writeFileSync(
  'dist/sw.js',
  [
    'const version=' + JSON.stringify(version) + ';',
    'const assets=' + JSON.stringify(assets.map((f) => './' + f)) + ';',
    offline,
  ].join('\n'),
);
console.log('已生成 dist/，离线缓存版本 ' + version);
