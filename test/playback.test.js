import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { ZipWriter, BlobWriter, TextReader } from '@zip.js/zip.js/index-native.js';
import { makeShow, openLibrary, persist } from '../src/library.js';
import { restore } from '../src/backup.js';
import { STOP, NEXT, LOOP, rowMode, slot, withMusic, neighbor, afterEnd } from '../src/playback.js';

test('旧节目单按原模式初始化，明确设置的播完停止不被覆盖，新节目默认停', async () => {
  const request = indexedDB.open('choumao-programs', 1);
  request.onupgradeneeded = () => {
    const db = request.result;
    db.createObjectStore('sounds');
    db.createObjectStore('shows', { keyPath: 'id' }).put({
      id: 'old',
      name: '原节目单',
      mode: LOOP,
      rev: 7,
      rows: [
        { id: 'a', name: '游戏' },
        { id: 'b', name: '表演', mode: STOP },
      ],
    });
  };
  await new Promise((ok, no) => {
    request.onsuccess = () => {
      request.result.close();
      ok();
    };
    request.onerror = () => no(request.error);
  });
  const [show] = await openLibrary();
  assert.equal(show.rev, 7);
  assert.deepEqual(
    show.rows.map((r) => r.mode),
    [LOOP, STOP],
  );
  show.rows.push(withMusic({ id: 'c', name: '谢幕' }, 'audio/mpeg', 20));
  show.rows[1].mode = NEXT;
  await persist(show);
  assert.deepEqual(
    (await openLibrary())[0].rows.map((r) => r.mode),
    [LOOP, NEXT, STOP],
  );
});
test('第一版 ZIP 的全局设置保留到每个节目，异常值回退到播完停止', async () => {
  const writer = new ZipWriter(new BlobWriter('application/zip'), { level: 0 });
  const meta = { choumao: 1, name: '彩排', mode: NEXT, rows: [{ name: '甲' }, { name: '乙' }] };
  await writer.add('show.json', new TextReader(JSON.stringify(meta)), { level: 0 });
  const { show } = await restore(
    await writer.close(),
    () => {},
    () => {},
  );
  assert.deepEqual(
    show.rows.map((r) => r.mode),
    [NEXT, NEXT],
  );
  assert.equal(rowMode({ mode: 99 }, -1), STOP);
});
test('调序、移除、替换和补音乐保留每个节目的独立模式', () => {
  const one = { id: '1', name: '表演', mode: STOP },
    two = { id: '2', name: '游戏', mode: LOOP };
  const rows = [one, two].reverse();
  const music = withMusic(rows[0], 'audio/mpeg', 28);
  assert.deepEqual(slot(music), two);
  assert.deepEqual(withMusic(slot(music), 'audio/wav', 33), {
    ...two,
    type: 'audio/wav',
    duration: 33,
  });
  assert.equal(withMusic(music, 'audio/aac', 12).mode, LOOP);
  assert.equal(rows[1].mode, STOP);
});
test('节目切换遵从每一首的模式，自动和手动都跳过空位，末尾不回绕', () => {
  const show = makeShow('演出');
  show.rows = [STOP, LOOP, NEXT, STOP, LOOP, NEXT].map((mode, i) => ({ id: i + 1, mode }));
  const sounds = new Set([1, 2, 3, 5, 6]);
  assert.equal(afterEnd(show, sounds, 1), undefined);
  assert.equal(neighbor(show.rows, sounds, 1, 1).id, 2);
  assert.equal(afterEnd(show, sounds, 2).id, 2);
  assert.equal(neighbor(show.rows, sounds, 2, 1).id, 3);
  assert.equal(afterEnd(show, sounds, 3).id, 5);
  assert.equal(afterEnd(show, sounds, 5).id, 5);
  assert.equal(neighbor(show.rows, sounds, 5, -1).id, 3);
  assert.equal(neighbor(show.rows, sounds, 6, 1), undefined);
  assert.equal(afterEnd(show, sounds, 6), undefined);
});
