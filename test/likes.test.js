import test from 'node:test';
import assert from 'node:assert/strict';
import { handleLikes } from '../server/likes.mjs';

const site = 'https://example.org';
const path = site + '/.netlify/functions/likes';
function client() {
  let record = null;
  const store = {
    getMetadata: async () => record,
    getWithMetadata: async () => structuredClone(record),
    async setJSON(key, data, options) {
      if (options.onlyIfNew ? record !== null : record?.etag !== options.onlyIfMatch)
        return { modified: false };
      record = { data, metadata: options.metadata, etag: crypto.randomUUID() };
      return { modified: true };
    },
  };
  const send = (body, origin = site) =>
    handleLikes(
      new Request(
        path,
        body === undefined
          ? {}
          : {
              method: 'POST',
              headers: { 'content-type': 'application/json', origin },
              body: JSON.stringify(body),
            },
      ),
      () => store,
    );
  return {
    send,
    get: async () => (await send()).json(),
    post: async (id) => (await send({ id })).json(),
    store,
  };
}
test('初始为零，刷新和重试不重复计数，接口只返回总数', async () => {
  const c = client(),
    id = crypto.randomUUID();
  assert.deepEqual(await c.get(), { count: 0 });
  assert.deepEqual(await c.post(id), { count: 1 });
  assert.deepEqual(await c.post(id), { count: 1 });
  assert.deepEqual(await c.post(crypto.randomUUID()), { count: 2 });
  assert.deepEqual(await c.get(), { count: 2 });
  assert.ok(!(await c.store.getWithMetadata()).data.includes(id));
});
test('并发提交只计不同的浏览器编号，写入冲突不会丢赞', async () => {
  const c = client();
  const ids = Array.from({ length: 5 }, () => crypto.randomUUID());
  await Promise.all([...ids, ...ids].map((id) => c.post(id)));
  assert.deepEqual(await c.get(), { count: 5 });
});
test('跨站、无效编号、附加数据和超长请求不能写入', async () => {
  const c = client(),
    id = crypto.randomUUID();
  assert.equal((await c.send({ id }, 'https://elsewhere.example')).status, 403);
  assert.equal((await c.send({ id: 'bad' })).status, 400);
  assert.equal((await c.send({ id, name: 'test' })).status, 400);
  assert.equal((await c.send({ id: 'a'.repeat(160) })).status, 413);
  assert.deepEqual(await c.get(), { count: 0 });
});
test('存储不可用时不报告虚假的零赞或成功', async () => {
  const err = await handleLikes(new Request(path), () => {
    throw Error('offline');
  });
  assert.equal(err.status, 503);
});
