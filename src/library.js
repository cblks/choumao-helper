import { rowMode } from './playback.js';

export const uid = () => crypto.randomUUID();
export const makeShow = (name) => ({ id: uid(), name, rows: [], rev: 0, mode: 0 });
const wait = (req) =>
  new Promise((ok, no) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
let db;
export async function openLibrary() {
  const req = indexedDB.open('choumao-programs', 1);
  req.onupgradeneeded = () => {
    const d = req.result;
    const store = d.createObjectStore('shows', { keyPath: 'id' });
    d.createObjectStore('sounds');
    store.put(makeShow('我的节目单'));
  };
  db = await wait(req);
  db.onversionchange = () => db.close();
  const shows = await wait(db.transaction('shows').objectStore('shows').getAll());
  // 只在内存中补齐旧节目单的播放模式，打开时不改写任何文件。
  for (const show of shows) {
    for (const row of show.rows) row.mode = rowMode(row, show.mode);
  }
  return shows;
}
export async function loadSounds(show) {
  const store = db.transaction('sounds').objectStore('sounds');
  const sounds = new Map();
  await Promise.all(
    show.rows
      .filter((r) => r.type)
      .map(async (r) => {
        const bytes = await wait(store.get(r.id));
        if (bytes) sounds.set(r.id, new Blob([bytes], { type: r.type }));
      }),
  );
  return sounds;
}
// Commit the order and its audio together so a failed write never discards a previous track.
export async function persist(show, changes = new Map(), remove = false) {
  const data = await Promise.all(
    [...changes].map(async ([id, blob]) => [id, blob ? await blob.arrayBuffer() : null]),
  );
  const next = {
    ...show,
    rows: show.rows.map((row) => ({ ...row, mode: rowMode(row, show.mode) })),
    rev: show.rev + 1,
  };
  return new Promise((ok, no) => {
    const tx = db.transaction(['shows', 'sounds'], 'readwrite');
    const shows = tx.objectStore('shows'),
      sounds = tx.objectStore('sounds');
    const request = shows.get(show.id);
    let conflict = false;
    request.onsuccess = () => {
      if ((request.result?.rev ?? 0) !== show.rev) {
        conflict = true;
        tx.abort();
        return;
      }
      if (remove) shows.delete(show.id);
      else shows.put(next);
      for (const [id, bytes] of data)
        if (bytes) sounds.put(bytes, id);
        else sounds.delete(id);
    };
    tx.oncomplete = () => ok(next);
    tx.onabort = () =>
      no(
        new Error(
          conflict
            ? '节目单已在其他页面更改，请重新打开后再编辑。'
            : '无法保存，请检查手机剩余空间。',
        ),
      );
  });
}
