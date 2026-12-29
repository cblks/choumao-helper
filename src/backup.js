import { rowMode } from './playback.js';
import { makeShow, uid } from './library.js';
import {
  ZipWriter,
  ZipReader,
  BlobWriter,
  BlobReader,
  TextReader,
  TextWriter,
  configure,
} from '@zip.js/zip.js/index-native.js';
configure({ useWebWorkers: false });

// ZIP 内的 music/ 存放音频，show.json 以数组顺序记录节目及尚未补齐的空位。
const clean = (s) =>
  s
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
    .trim()
    .slice(0, 72) || '节目';
const formats = {
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/flac': 'flac',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/aiff': 'aiff',
};
export async function backup(show, sounds, update) {
  const writer = new ZipWriter(new BlobWriter('application/zip'), {
    level: 0,
    useWebWorkers: false,
  });
  const rows = [];
  for (const [i, row] of show.rows.entries()) {
    const r = { name: row.name, mode: rowMode(row, show.mode) };
    if (row.type) {
      const b = sounds.get(row.id);
      if (!b) throw Error('有一首音乐无法读取，请先替换后再备份。');
      const ext = formats[row.type] || 'audio';
      r.file = 'music/' + String(i + 1).padStart(2, '0') + '-' + clean(row.name) + '.' + ext;
      r.type = row.type;
      await writer.add(r.file, new BlobReader(b), { level: 0 });
    }
    rows.push(r);
    update(i + 1, show.rows.length);
  }
  await writer.add(
    'show.json',
    new TextReader(JSON.stringify({ choumao: 1, name: show.name, mode: show.mode, rows })),
    { level: 0 },
  );
  const blob = await writer.close();
  return new File([blob], clean(show.name) + '-节目单.zip', { type: 'application/zip' });
}
export async function restore(file, probe, update) {
  const reader = new ZipReader(new BlobReader(file), {
    useWebWorkers: false,
    checkSignature: true,
  });
  try {
    const entries = await reader.getEntries();
    const files = new Map(entries.map((e) => [e.filename, e]));
    const meta = files.get('show.json');
    const invalid = () => {
      throw new Error('请选用“臭猫小助手”导出的完整节目单 ZIP 备份。');
    };
    if (!meta || meta.uncompressedSize > 2000000 || meta.compressionMethod !== 0) invalid();
    const data = JSON.parse(await meta.getData(new TextWriter()));
    if (
      data.choumao !== 1 ||
      typeof data.name !== 'string' ||
      !Array.isArray(data.rows) ||
      data.rows.length > 5000
    )
      invalid();
    const show = makeShow(data.name.slice(0, 64) + '（恢复）'),
      sounds = new Map(),
      used = new Set();
    if ([0, 1, 2].includes(data.mode)) show.mode = data.mode;
    for (const [i, entry] of data.rows.entries()) {
      if (typeof entry.name !== 'string' || !entry.name.trim()) invalid();
      const row = { id: uid(), name: entry.name.slice(0, 96), mode: rowMode(entry, show.mode) };
      if (entry.file) {
        const item = files.get(entry.file);
        if (
          !item ||
          item.directory ||
          item.encrypted ||
          item.compressionMethod !== 0 ||
          used.has(entry.file) ||
          !/^audio\/[a-zA-Z0-9.+-]+$/.test(entry.type)
        )
          invalid();
        used.add(entry.file);
        const blob = await item.getData(new BlobWriter(entry.type));
        row.duration = await probe(blob);
        row.type = blob.type;
        sounds.set(row.id, blob);
      }
      show.rows.push(row);
      update(i + 1, data.rows.length);
    }
    return { show, sounds };
  } finally {
    await reader.close();
  }
}
