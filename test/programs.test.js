import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import 'fake-indexeddb/auto';
import { createEncoder } from 'wasm-media-encoders';
import { Input, BlobSource, MP3 } from 'mediabunny';
import { ZipWriter, BlobWriter, TextReader } from '@zip.js/zip.js/index-native.js';
import { makeShow, uid, openLibrary, loadSounds, persist } from '../src/library.js';
import { backup, restore } from '../src/backup.js';

const noop = () => {};
const track = () => ({ id: uid(), name: '开场 / 返场', type: 'audio/mpeg' });

// 用静音现场生成真实 MP3，测试和仓库都不需要个人素材。
async function silence(samples) {
  const wasm = await readFile(
    new URL('../node_modules/wasm-media-encoders/wasm/mp3.wasm', import.meta.url),
  );
  const encoder = await createEncoder('audio/mpeg', wasm);
  encoder.configure({ sampleRate: 44100, channels: 1, vbrQuality: 2 });
  return new Blob(
    [encoder.encode([new Float32Array(samples)]).slice(), encoder.finalize().slice()],
    { type: 'audio/mpeg' },
  );
}

async function duration(blob) {
  const input = new Input({ source: new BlobSource(blob), formats: [MP3] });
  try {
    const audio = await input.getPrimaryAudioTrack();
    assert.equal(await audio.getCodec(), 'mp3');
    return await audio.computeDuration();
  } finally {
    input.dispose();
  }
}

test('ZIP 往返保留同名曲目、原始音频、占位、顺序和播放模式', async () => {
  const show = makeShow('汇演:上午场');
  show.mode = 2;
  show.rows = [{ ...track(), mode: 0 }, { id: uid(), name: '待补的舞蹈', mode: 1 }, track()];
  const sounds = new Map([
    [show.rows[0].id, await silence(11025)],
    [show.rows[2].id, await silence(22050)],
  ]);
  const file = await backup(show, sounds, noop);
  assert.equal(file.name, '汇演-上午场-节目单.zip');
  const copy = await restore(file, duration, noop);
  assert.notEqual(copy.show.id, show.id);
  assert.equal(copy.show.mode, 2);
  assert.deepEqual(
    copy.show.rows.map((r) => r.mode),
    [0, 1, 2],
  );
  assert.equal(copy.sounds.size, 2);
  assert.deepEqual(
    copy.show.rows.map((r) => r.name),
    show.rows.map((r) => r.name),
  );
  assert.ok(!copy.show.rows[1].type);
  assert.ok(copy.show.rows[2].duration > copy.show.rows[0].duration);
  for (const i of [0, 2]) {
    const id = copy.show.rows[i].id,
      old = show.rows[i].id;
    assert.notEqual(id, old);
    assert.deepEqual(await copy.sounds.get(id).arrayBuffer(), await sounds.get(old).arrayBuffer());
  }
});

test('备份遇到丢失的音乐会中止', async () => {
  const show = makeShow('未完成');
  show.rows = [track()];
  await assert.rejects(backup(show, new Map(), noop), /无法读取/);
});

test('恢复拒绝缺失音频的 ZIP，避免把缺失曲目当作正常空位', async () => {
  const writer = new ZipWriter(new BlobWriter('application/zip'), { level: 0 });
  const meta = {
    choumao: 1,
    name: '缺少文件',
    rows: [{ name: '开场', type: 'audio/mpeg', file: 'music/01.mp3' }],
  };
  await writer.add('show.json', new TextReader(JSON.stringify(meta)), { level: 0 });
  await assert.rejects(restore(await writer.close(), duration, noop), /完整节目单/);
});

test('本机保存后能重读，过期页面写入会回滚，删除音乐可保留节目', async () => {
  const [first] = await openLibrary();
  assert.equal(first.mode, 0);
  const row = track();
  const sound = await silence(4410);
  const saved = await persist({ ...first, rows: [row] }, new Map([[row.id, sound]]));
  await assert.rejects(persist(first, new Map([[row.id, null]])), /其他页面/);
  assert.deepEqual((await openLibrary())[0], saved);
  assert.deepEqual(
    await (await loadSounds(saved)).get(row.id).arrayBuffer(),
    await sound.arrayBuffer(),
  );
  const slot = { id: row.id, name: row.name, mode: 0 };
  const next = await persist({ ...saved, rows: [slot] }, new Map([[row.id, null]]));
  assert.equal((await loadSounds(saved)).size, 0);
  assert.deepEqual(next.rows, [slot]);
});
