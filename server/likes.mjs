import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

const key = 'supporters';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// 记录和总数属于同一个版本。并发写入时，只有拿到最新版本的请求才能更新。
async function addLike(store, id) {
  const digest = createHash('sha256').update(id).digest('base64url');
  for (let attempt = 0; attempt < 6; attempt++) {
    const prev = await store.getWithMetadata(key, { type: 'json' });
    const ids = prev === null ? [] : prev.data;
    if (!Array.isArray(ids) || (prev && !prev.etag)) throw Error('Invalid stored data');
    if (ids.includes(digest)) return ids.length;
    const count = ids.length + 1;
    const { modified } = await store.setJSON(key, [...ids, digest], {
      metadata: { count },
      ...(prev ? { onlyIfMatch: prev.etag } : { onlyIfNew: true }),
    });
    if (modified) return count;
    await wait(10 + Math.random() * 35 * (attempt + 1));
  }
  throw Error('Busy');
}

const failure = (status) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function handleLikes(request, openStore) {
  try {
    if (request.method === 'GET') {
      // 访客只需要总数，无需读取或传输点赞者清单。
      const entry = await openStore().getMetadata(key);
      const count = entry === null ? 0 : entry.metadata.count;
      if (!Number.isSafeInteger(count) || count < 0) return failure(503);
      return Response.json(
        { count },
        {
          headers: {
            'Cache-Control': 'no-store',
            'Netlify-CDN-Cache-Control': 'public, s-maxage=60',
          },
        },
      );
    }
    if (request.method !== 'POST') return failure(405);
    if (request.headers.get('origin') !== new URL(request.url).origin) return failure(403);
    if (request.headers.get('content-type') !== 'application/json') return failure(415);
    if (Number(request.headers.get('content-length')) > 128) return failure(413);
    const body = await request.text();
    if (body.length > 128) return failure(413);
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return failure(400);
    }
    if (
      !data ||
      typeof data.id !== 'string' ||
      !uuid.test(data.id) ||
      Object.keys(data).length !== 1
    )
      return failure(400);
    const count = await addLike(openStore(), data.id);
    return Response.json({ count }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return failure(503);
  }
}
