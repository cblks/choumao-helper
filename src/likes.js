const button = document.getElementById('likeBtn');
const label = document.getElementById('likeLabel');
const total = document.getElementById('likeCount');
const notice = document.getElementById('likeNotice');
const prefix = 'choumao-like-v1-';
const endpoint = '/.netlify/functions/likes';

function read(key) {
  try {
    return localStorage.getItem(prefix + key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(prefix + key, String(value));
  } catch {
    /* 允许只读浏览 */
  }
}

// 只有点爱心时才创建随机编号。多标签页共用同一把锁，重试沿用原编号。
async function browserId() {
  const ensure = () => {
    const previous = read('id');
    if (previous) return previous;
    const id = crypto.randomUUID();
    save('id', id);
    if (read('id') !== id) throw Error('storage');
    return id;
  };
  return navigator.locks ? navigator.locks.request(prefix + 'id', ensure) : ensure();
}

let busy = false;
let liked = read('done') === 'yes';
let count = read('count') === null ? null : Number(read('count'));
let timer;
function message(text) {
  notice.textContent = text;
  notice.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => notice.classList.remove('on'), 2700);
}
function paint() {
  button.disabled = liked || busy;
  button.classList.toggle('liked', liked);
  label.textContent = liked ? '已赞' : busy ? '发送中' : '点赞';
  total.textContent = count === null ? '' : count.toLocaleString('zh-CN');
  button.setAttribute(
    'aria-label',
    (liked ? '已点赞' : '给臭猫小助手点赞') + (count === null ? '' : '，累计 ' + count + ' 个赞'),
  );
}
async function request(id) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      ...(id
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          }
        : {}),
      signal: abort.signal,
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      credentials: 'same-origin',
    });
    if (
      !id &&
      (res.status === 404 ||
        (res.ok && !res.headers.get('content-type')?.includes('application/json')))
    ) {
      button.hidden = true;
      return;
    }
    if (!res.ok) throw Error('unavailable');
    const data = await res.json();
    if (!Number.isSafeInteger(data.count) || data.count < (id ? 1 : 0)) throw Error('invalid');
    // 旧的 CDN 读数可能稍晚到达，避免自己刚点完赞就回退。
    count = Math.max(count ?? 0, data.count);
    save('count', count);
    button.hidden = false;
  } finally {
    clearTimeout(timeout);
  }
}

button.addEventListener('click', async () => {
  if (liked || busy) return;
  if (!navigator.onLine) return message('联网后再来点赞吧');
  busy = true;
  paint();
  try {
    await request(await browserId());
    liked = true;
    save('done', 'yes');
    message('谢谢你给臭猫小助手点赞！');
  } catch (error) {
    message(
      error.message === 'storage' ? '需要允许网站存储才能点赞' : '暂时没能确认点赞，请稍后再试',
    );
  } finally {
    busy = false;
    paint();
  }
});

window.addEventListener('storage', ({ key }) => {
  if (!key?.startsWith(prefix)) return;
  liked = read('done') === 'yes';
  if (read('count') !== null) count = Math.max(count ?? 0, Number(read('count')));
  paint();
});

let lastRead = 0;
async function refresh() {
  if (!navigator.onLine || document.hidden || Date.now() - lastRead < 60000) return;
  lastRead = Date.now();
  try {
    await request();
    paint();
  } catch {
    lastRead = 0;
  }
}
paint();
refresh();
window.addEventListener('online', refresh);
document.addEventListener('visibilitychange', refresh);
