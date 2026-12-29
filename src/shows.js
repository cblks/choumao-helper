import { STOP, LOOP, modes, rowMode, slot, withMusic, neighbor, afterEnd } from './playback.js';
import { convertAudio } from './convert.js';
import { backup, restore } from './backup.js';
import { uid, makeShow, openLibrary, loadSounds, persist } from './library.js';
const $ = (id) => document.getElementById(id);

const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const pad = (n) => String(n).padStart(2, '0');
const clock = (n) =>
  !Number.isFinite(n) ? '–:––' : Math.floor(n / 60) + ':' + pad(Math.floor(n % 60));
const audio = $('music');
const step = (row) => show.rows.findIndex((r) => r.id === row.id);
let show,
  lists = [],
  sounds = new Map(),
  current = null,
  musicUrl = '',
  locked = false,
  drag = null,
  abortBatch,
  chooseMedia,
  ready;
const remember = (key, v) => {
  try {
    localStorage.setItem(key, v);
  } catch {}
};
const recall = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function btn(label, cls, action, symbol) {
  const b = el('button', cls);
  if (symbol) {
    b.innerHTML = icon(symbol);
    b.setAttribute('aria-label', label);
  } else b.textContent = label;
  b.onclick = action;
  return b;
}
const notice = el('div', 'notice');
notice.setAttribute('role', 'status');
document.body.append(notice);
let noteTimer;
function tell(text) {
  notice.textContent = text;
  notice.classList.add('on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => notice.classList.remove('on'), 3200);
}
const sheet = el('dialog', 'sheet');
sheet.setAttribute('aria-labelledby', 'sheetTitle');
document.body.append(sheet);
sheet.addEventListener('click', (e) => {
  if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) sheet.close();
});
let dispose;
sheet.addEventListener('close', () => {
  if (!sheet.open) {
    dispose?.();
    dispose = null;
  }
});
function startSheet(title, tip = '') {
  dispose?.();
  dispose = null;
  const h = el('h2', '', title);
  h.id = 'sheetTitle';
  sheet.replaceChildren(
    h,
    btn('×', 'close', () => sheet.close()),
  );
  sheet.querySelector('.close').setAttribute('aria-label', '关闭');
  if (tip) sheet.append(el('p', 'tip', tip));
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function option(label, fn, cls = '') {
  const b = btn(label, 'option ' + cls, () => {
    sheet.close();
    fn();
  });
  sheet.append(b);
  return b;
}
function issue(message) {
  startSheet('小提示', message);
  option('知道了', () => {}, 'good');
}
function edit(label, initial, placeholder, done) {
  startSheet(label);
  const form = el('form', 'editForm'),
    inp = el('input');
  inp.value = initial;
  inp.placeholder = placeholder;
  inp.maxLength = 96;
  inp.autocomplete = 'off';
  inp.setAttribute('aria-label', label);
  inp.enterKeyHint = 'done';
  const ok = btn('保存', 'action');
  ok.type = 'submit';
  form.append(inp, ok);
  sheet.append(form);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!inp.value.trim()) {
      inp.focus();
      return;
    }
    sheet.close();
    done(inp.value.trim());
  };
  inp.focus();
  inp.select();
}
function confirmDelete(title, tip, fn) {
  startSheet(title, tip);
  option('确认删除', fn, 'danger');
  option('取消', () => {});
}

// 页面切换与本机节目单初始化
function toggleView(on) {
  if (locked || !$('working').hidden) {
    tell('请等当前操作完成，或先取消。');
    return;
  }
  if (on) $('player').pause();
  else audio.pause();
  $('shows').hidden = !on;
  $('converter').hidden = on;
  $('convertTab').setAttribute('aria-pressed', String(!on));
  $('showTab').setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('onShow', on);
  remember('choumao-view', on ? 'shows' : 'convert');
  window.scrollTo(0, 0);
  if (on && !ready) ready = init();
}
$('convertTab').onclick = () => toggleView(false);
$('showTab').onclick = () => toggleView(true);
function setLock(v) {
  locked = v;
  for (const id of ['showMenu', 'switchShow', 'newSlot', 'importMedia']) $(id).disabled = v;
  $('rows').classList.toggle('busy', v);
}
async function init() {
  setLock(true);
  try {
    lists = await openLibrary();
    if (!lists.length) lists = [await persist(makeShow('我的节目单'))];
    const s = lists.find((s) => s.id === recall('choumao-id')) || lists[0];
    await activate(s);
  } catch {
    $('showCount').textContent = '未能打开本机存储';
    issue('请检查剩余空间，在普通 Safari 窗口或主屏幕应用中重新打开。');
  } finally {
    setLock(false);
  }
}
async function activate(s, media) {
  const files = media || (await loadSounds(s));
  unload();
  show = s;
  sounds = files;
  remember('choumao-id', show.id);
  draw();
  window.scrollTo(0, 0);
}
function reportError(e) {
  issue(
    e.name === 'QuotaExceededError'
      ? '手机空间不足，请清理空间后再试。'
      : e.message || '未能完成，请再试一次。',
  );
}
async function guarded(fn) {
  if (locked) return;
  setLock(true);
  try {
    await fn();
  } catch (e) {
    reportError(e);
  } finally {
    setLock(false);
  }
}

// 写入事务成功后再刷新界面，失败时保留原来的音乐。
async function commit(patch, changes = new Map()) {
  const next = await persist({ ...show, ...patch }, changes);
  lists = lists.map((s) => (s.id === next.id ? next : s));
  for (const [k, v] of changes) {
    if (k === current) unload();
    if (v) sounds.set(k, v);
    else sounds.delete(k);
  }
  show = next;
  draw();
}
const update = (patch, changes) => guarded(() => commit(patch, changes));

// 节目单管理、插入与排序
function insertSlot(at) {
  edit('先填节目名称', '', '例如 小兔乖乖', (name) => {
    const rows = show.rows.slice(),
      row = { name, id: uid(), mode: STOP };
    rows.splice(at, 0, row);
    guarded(async () => {
      await commit({ rows });
      reveal(row.id);
    });
  });
}
function switcher() {
  startSheet('切换节目单');
  for (const s of lists)
    option(
      (s.id === show.id ? '✓  ' : '') + s.name + '  ·  ' + s.rows.length + ' 个节目',
      () => {
        if (s.id !== show.id) guarded(() => activate(s));
      },
      s.id === show.id ? 'good' : '',
    );
  option(
    '＋ 新建节目单',
    () =>
      edit('新建节目单', '', '例如 小二班元旦汇演', (name) =>
        guarded(async () => {
          const s = await persist(makeShow(name));
          lists.push(s);
          await activate(s, new Map());
        }),
      ),
    'good',
  );
  option('从备份恢复', pickBackup);
}
function manage() {
  startSheet(show.name, '音乐保存在这台设备上，演出前建议备份。');
  option('修改节目单名称', () =>
    edit('节目单名称', show.name, '输入名称', (name) => update({ name })),
  );
  option('新建或切换节目单', switcher);
  option('备份节目单和音乐', exportAll);
  option('从备份恢复', pickBackup);
  if (lists.length > 1 || show.rows.length)
    option(
      '删除这份节目单',
      () =>
        confirmDelete('删除“' + show.name + '”？', '这份节目单和其中的音乐会从本机删除。', () =>
          guarded(async () => {
            const next =
              lists.find((s) => s.id !== show.id) || (await persist(makeShow('我的节目单')));
            await persist(show, new Map(show.rows.map((r) => [r.id, null])), true);
            lists = lists.filter((s) => s.id !== show.id);
            if (!lists.length) lists.push(next);
            await activate(next);
          }),
        ),
      'danger',
    );
}
$('showMenu').onclick = () => {
  if (show) manage();
};
$('switchShow').onclick = () => {
  if (show) switcher();
};
$('importMedia').onclick = () => {
  if (show) pick(show.rows.length);
};
$('newSlot').onclick = () => {
  if (show) insertSlot(show.rows.length);
};
function reveal(id) {
  const item = document.getElementById('row-' + id);
  if (!item) return;
  const box = item.getBoundingClientRect();
  if (
    box.top < 8 ||
    box.bottom > innerHeight - ($('deck').hidden ? 12 : $('deck').offsetHeight + 10)
  )
    item.scrollIntoView({ block: 'center' });
}
function newAt(at) {
  startSheet('插入到第 ' + (at + 1) + ' 个位置');
  option('导入音乐或视频', () => pick(at), 'good');
  option('先填节目名称占位', () => insertSlot(at));
}
function move(from, to) {
  if (to === from || to < 0 || to >= show.rows.length) return;
  const rows = show.rows.slice(),
    row = rows.splice(from, 1)[0];
  rows.splice(to, 0, row);
  guarded(async () => {
    await commit({ rows });
    reveal(row.id);
  });
}
function pickPosition(index) {
  startSheet('移到第几个节目？');
  const form = el('form', 'editForm'),
    s = el('select');
  s.setAttribute('aria-label', '目标位置');
  for (const [i, r] of show.rows.entries())
    s.add(new Option(pad(i + 1) + '  ' + r.name, i, false, i === index));
  form.append(s, btn('确定移动', 'action'));
  sheet.append(form);
  form.onsubmit = (e) => {
    e.preventDefault();
    sheet.close();
    move(index, Number(s.value));
  };
}
function rowMenu(r) {
  if (locked) return;
  const i = step(r);
  startSheet(pad(i + 1) + '  ' + r.name);
  option(sounds.has(r.id) ? '替换音乐，保留节目名' : '补上音乐', () => pick(i, r.id), 'good');
  option('播放模式 · ' + modes[rowMode(r)], () => chooseMode(r));
  option('修改节目名称', () =>
    edit('节目名称', r.name, '输入节目名称', (name) =>
      update({ rows: show.rows.map((x) => (x.id === r.id ? { ...x, name } : x)) }),
    ),
  );
  option('在前面插入节目', () => newAt(i));
  option('在后面插入节目', () => newAt(i + 1));
  if (show.rows.length > 1) option('移动到指定位置', () => pickPosition(i));
  if (sounds.has(r.id))
    option('只移除音乐，保留位置', () =>
      confirmDelete('移除这首音乐？', '节目名、位置和播放模式会保留，之后可以重新补音乐。', () =>
        update(
          { rows: show.rows.map((x) => (x.id === r.id ? slot(x) : x)) },
          new Map([[r.id, null]]),
        ),
      ),
    );
  option(
    '删除节目',
    () =>
      confirmDelete('删除“' + r.name + '”？', '后面的节目会自动往前排。', () => {
        update({ rows: show.rows.filter((x) => x.id !== r.id) }, new Map([[r.id, null]]));
      }),
    'danger',
  );
}

// 节目列表与触屏拖动
function draw() {
  $('showName').textContent = show.name;
  const n = show.rows.length,
    missing = show.rows.filter((r) => !sounds.has(r.id)).length;
  $('showCount').textContent =
    n + ' 个节目' + (n ? ' · ' + (missing ? missing + ' 个待补音乐' : '音乐已齐') : '');
  $('stored').textContent = '已存本机';
  $('emptyShow').hidden = !!n;
  $('orderHelp').hidden = !n;
  const frag = document.createDocumentFragment();
  for (const [i, r] of show.rows.entries()) {
    const item = el('li', 'song');
    item.id = 'row-' + r.id;
    item.dataset.key = r.id;
    const has = sounds.has(r.id);
    const grip = btn(
      '移动 ' + r.name,
      'grip',
      (e) => {
        if (!locked && !e.detail) pickPosition(i);
      },
      'gripIcon',
    );
    grip.onpointerdown = (e) => startDrag(e, item, i);
    grip.oncontextmenu = (e) => e.preventDefault();
    const num = el('span', 'number', pad(i + 1));
    const info = el('div', 'songInfo');
    const title = btn(r.name, 'songTitle', () => rowMenu(r));
    const details = el('div', 'songDetails');
    const mode = rowMode(r);
    const setting = btn(modes[mode] + ' ▾', 'rowMode', () => chooseMode(r));
    setting.dataset.mode = String(mode);
    setting.setAttribute('aria-label', r.name + '，播放模式，' + modes[mode]);
    details.append(
      el(
        'small',
        has ? '' : 'pending',
        has ? clock(r.duration) : r.type ? '需重新补音乐' : '待补音乐',
      ),
      setting,
    );
    info.append(title, details);
    const play = has
      ? btn('播放 ' + r.name, 'playRow', () => toggleSong(r.id), 'playIcon')
      : btn('补音乐', 'fillSlot', () => {
          if (!locked) pick(i, r.id);
        });
    const more = btn('管理 ' + r.name, 'rowMore', () => rowMenu(r), 'moreIcon');
    item.append(grip, num, info, play, more);
    frag.append(item);
  }
  $('rows').replaceChildren(frag);
  if (!current) {
    const first = show.rows.find((r) => sounds.has(r.id));
    if (first) cue(first.id);
  }
  syncPlayer();
}
function startDrag(e, item, i) {
  if (locked || drag || show.rows.length < 2 || !e.isPrimary || e.button !== 0) return;
  const grip = e.currentTarget;
  const d = (drag = { y: e.clientY, top: e.clientY, from: i, to: i });
  grip.setPointerCapture(e.pointerId);
  function tick() {
    if (d !== drag) return;
    const bottom = $('deck').hidden ? innerHeight : $('deck').getBoundingClientRect().top;
    const speed =
      d.y < 70
        ? -Math.min(14, (70 - d.y) / 3)
        : d.y > bottom - 45
          ? Math.min(14, (d.y - bottom + 45) / 3)
          : 0;
    if (speed) window.scrollBy(0, speed);
    const box = item.getBoundingClientRect();
    const delta = d.y - d.top + window.scrollY - d.scroll;
    d.to = Math.max(0, Math.min(show.rows.length - 1, d.from + Math.round(delta / box.height)));
    for (const [j, node] of Array.from($('rows').children).entries()) {
      let shift = 0;
      if (j > d.from && j <= d.to) shift = -box.height;
      if (j < d.from && j >= d.to) shift = box.height;
      node.style.transform = 'translateY(' + (node === item ? delta : shift) + 'px)';
    }
    d.frame = requestAnimationFrame(tick);
  }
  function begin() {
    if (d.active || d !== drag) return;
    d.active = true;
    d.scroll = window.scrollY;
    item.classList.add('moving');
    tick();
  }
  d.timer = setTimeout(begin, 200);
  grip.onpointermove = (ev) => {
    if (ev.pointerId === e.pointerId) {
      d.y = ev.clientY;
      if (Math.abs(d.y - d.top) > 5) begin();
    }
  };
  const end = (ev) => {
    if (d !== drag) return;
    drag = null;
    clearTimeout(d.timer);
    cancelAnimationFrame(d.frame);
    grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null;
    item.classList.remove('moving');
    for (const child of $('rows').children) child.style.transform = '';
    if (ev.type === 'pointerup') {
      if (!d.active) pickPosition(i);
      else move(i, d.to);
    }
  };
  grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = end;
}

// 播放器只在有音乐的节目之间切换，跳过占位。
function adjacent(dir) {
  return neighbor(show.rows, sounds, current, dir);
}
function unload() {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  if (musicUrl) URL.revokeObjectURL(musicUrl);
  musicUrl = '';
  current = null;
}
function cue(id) {
  if (!sounds.has(id)) return;
  if (current === id && !audio.error) return;
  unload();
  current = id;
  audio.loop = rowMode(show.rows.find((r) => r.id === id)) === LOOP;
  musicUrl = URL.createObjectURL(sounds.get(id));
  audio.src = musicUrl;
  audio.load();
}
function syncTime() {
  if (!current || !show) return;
  const d = Number.isFinite(audio.duration)
    ? audio.duration
    : show.rows.find((r) => r.id === current)?.duration || 0;
  $('total').textContent = clock(d);
  $('elapsed').textContent = clock(audio.currentTime);
  $('seek').max = d || 1;
  $('seek').value = audio.currentTime || 0;
  $('seek').style.setProperty('--progress', (d ? (100 * audio.currentTime) / d : 0) + '%');
}
function syncPlayer() {
  if (!show) return;
  const playing = !audio.paused && !audio.ended;
  $('deck').hidden = !current;
  $('shows').classList.toggle('docked', !!current);
  for (const item of $('rows').children) {
    const active = item.dataset.key === current,
      play = item.querySelector('.playRow');
    item.classList.toggle('selected', active);
    if (play) {
      const on = active && playing;
      play.innerHTML = icon(on ? 'pauseIcon' : 'playIcon');
      play.setAttribute(
        'aria-label',
        (on ? '暂停 ' : '播放 ') + item.querySelector('.songTitle').textContent,
      );
    }
  }
  if (!current) return;
  const idx = show.rows.findIndex((r) => r.id === current);
  if (idx === -1) return;
  $('nowTitle').textContent = pad(idx + 1) + '  ' + show.rows[idx].name;
  const mode = rowMode(show.rows[idx]);
  $('mode').textContent = modes[mode] + ' ▾';
  $('mode').setAttribute('aria-label', '当前节目播放模式，' + modes[mode]);
  audio.loop = mode === LOOP;
  $('toggle').innerHTML = icon(playing ? 'pauseIcon' : 'playIcon');
  $('toggle').setAttribute('aria-label', playing ? '暂停' : '播放');
  $('prev').disabled = !adjacent(-1);
  $('next').disabled = !adjacent(1);
  syncTime();
}
function playSong(id) {
  $('player').pause();
  cue(id);
  if (audio.ended) audio.currentTime = 0;
  audio.play().catch((e) => {
    if (current === id && e.name !== 'AbortError')
      tell(
        e.name === 'NotAllowedError' ? '请轻点播放按钮继续。' : '这首音乐无法播放，请替换文件。',
      );
    syncPlayer();
  });
  syncPlayer();
}
function toggleSong(id) {
  if (current === id && !audio.paused) audio.pause();
  else playSong(id);
}
function skip(dir) {
  const r = adjacent(dir);
  if (!r) return;
  // 下一首是现场开播键，上一首在暂停时仍可用于预选。
  if (dir < 0 && audio.paused) {
    cue(r.id);
    syncPlayer();
  } else playSong(r.id);
  reveal(r.id);
}
$('prev').onclick = () => skip(-1);
$('next').onclick = () => skip(1);
$('toggle').onclick = () => {
  if (current) toggleSong(current);
};
$('seek').oninput = (e) => {
  if (current && Number.isFinite(audio.duration)) audio.currentTime = Number(e.target.value);
  syncTime();
};
function chooseMode(row) {
  if (locked || !row) return;
  const selected = rowMode(row);
  startSheet(
    pad(step(row) + 1) + '  ' + row.name,
    '只设置这个节目。切到下一首时，会自动用下一首的设置。',
  );
  const hints = [
    '结束后等你点「下一首」',
    '播完自动接下一首，跳过空位',
    '一直重复，直到暂停或切歌',
  ];
  modes.forEach((name, mode) => {
    const choice = option(
      name,
      () => {
        if (mode === selected) return;
        const rows = show.rows.map((r) => (r.id === row.id ? { ...r, mode } : r));
        update({ rows });
      },
      'modeChoice' + (selected === mode ? ' good' : ''),
    );
    choice.append(el('small', '', hints[mode]));
    if (selected === mode) {
      choice.setAttribute('aria-current', 'true');
      choice.append(el('span', 'modeCheck', '✓'));
    }
  });
}
$('mode').onclick = () => chooseMode(show?.rows.find((r) => r.id === current));
for (const name of ['play', 'pause', 'loadedmetadata']) audio.addEventListener(name, syncPlayer);
audio.ontimeupdate = syncTime;
audio.onended = () => {
  if (!current || !audio.ended) return;
  const target = afterEnd(show, sounds, current);
  if (target) {
    playSong(target.id);
    reveal(target.id);
  } else {
    audio.currentTime = 0;
    syncPlayer();
    tell(adjacent(1) ? '本首已结束，点「下一首」开始下个节目。' : '本首已结束');
  }
};
audio.onerror = () => {
  if (current && audio.getAttribute('src')) tell('这首音乐暂时无法播放，请重新补音乐。');
};

// 导入前先通过浏览器读取时长，避免把不能播放的文件写入节目单。
function probe(blob, signal) {
  return new Promise((ok, no) => {
    const media = new Audio(),
      url = URL.createObjectURL(blob);
    const abort = () => finish(new DOMException('已取消', 'AbortError'));
    const timer = setTimeout(() => finish(Error('读取超时，请确认文件已下载到手机。')), 25000);
    function finish(error) {
      const seconds = media.duration;
      clearTimeout(timer);
      media.onerror = media.onloadedmetadata = media.ondurationchange = null;
      signal?.removeEventListener('abort', abort);
      media.removeAttribute('src');
      media.load();
      URL.revokeObjectURL(url);
      if (error) no(error);
      else ok(seconds);
    }
    media.onloadedmetadata = media.ondurationchange = () => {
      if (Number.isFinite(media.duration) && media.duration > 0) finish();
    };
    media.onerror = () => finish(Error('无法播放此文件，建议使用 MP3 或 M4A。'));
    media.preload = 'metadata';
    signal?.addEventListener('abort', abort, { once: true });
    media.src = url;
    media.load();
  });
}
function pick(at, id = null) {
  if (locked) return;
  const choose = (accept) => {
    chooseMedia = { at, id, showId: show.id };
    const inp = $('mediaFiles');
    inp.multiple = !id;
    inp.accept = accept;
    inp.value = '';
    inp.click();
  };
  startSheet(
    id ? '为“' + show.rows[at].name + '”选音乐' : '导入到第 ' + (at + 1) + ' 个位置',
    id
      ? sounds.has(id)
        ? '新文件保存成功后才会替换原来的音乐。'
        : '补上音乐后会保留节目名称和位置。'
      : '可以多选。视频会自动提取声音，导入后可拖动排序。',
  );
  option(
    '从“文件”选音乐或视频',
    () => choose('audio/*,video/*,.mp3,.m4a,.wav,.aac,.mp4,.mov,.m4v'),
    'good',
  );
  option('从相册选视频', () => choose('video/*'));
}
function showWork(text, n, cancel = false) {
  $('showBusy').hidden = false;
  $('showWork').textContent = text;
  $('importBar').value = n;
  $('stopImport').hidden = !cancel;
}
function endWork() {
  $('showBusy').hidden = true;
  abortBatch = null;
}
$('stopImport').onclick = () => abortBatch?.abort();
$('mediaFiles').onchange = () => {
  const files = Array.from($('mediaFiles').files);
  $('mediaFiles').value = '';
  if (files.length && chooseMedia && chooseMedia.showId === show.id)
    importFiles(files, chooseMedia.at, chooseMedia.id);
};
const mime = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
};
function importFiles(files, at, id = null) {
  guarded(async () => {
    const controller = (abortBatch = new AbortController()),
      signal = controller.signal;
    let added = 0,
      last;
    const failed = [];
    try {
      for (const [i, f] of files.entries()) {
        if (signal.aborted) break;
        const ext = f.name.split('.').pop().toLowerCase();
        const video =
          !mime[ext] && (f.type.startsWith('video/') || ['mp4', 'm4v', 'mov'].includes(ext));
        const report = (n) =>
          showWork(
            (video ? '提取声音' : '导入音乐') +
              ' ' +
              (i + 1) +
              ' / ' +
              files.length +
              ' · ' +
              f.name,
            (100 * (i + n / 100)) / files.length,
            true,
          );
        report(0);
        let blob, duration;
        try {
          if (!f.size) throw Error('文件为空。');
          if (video) blob = await convertAudio(f, report, signal);
          else {
            const type = mime[ext] || f.type.split(';')[0];
            if (!type.startsWith('audio/')) throw Error('不支持该格式。');
            blob = new Blob([await f.arrayBuffer()], { type });
          }
          if (signal.aborted) break;
          duration = await probe(blob, signal);
        } catch (e) {
          if (signal.aborted) break;
          failed.push(f.name + '：' + e.message);
          continue;
        }
        if (signal.aborted) break;
        const rows = show.rows.slice();
        const stem = f.name.replace(/\.[^.]+$/, '').trim();
        const name =
          !stem || /^[0-9a-f]{24,}$/i.test(stem)
            ? '节目 ' + pad(at + added + 1)
            : stem.slice(0, 96);
        const row = withMusic(id ? rows[at] : { id: uid(), name, mode: STOP }, blob.type, duration);
        rows.splice(at + added, id ? 1 : 0, row);
        await commit({ rows }, new Map([[row.id, blob]]));
        last = row.id;
        added++;
        if (id) break;
      }
    } finally {
      endWork();
    }
    if (last) reveal(last);
    if (failed.length)
      issue(
        '已导入 ' +
          added +
          ' 首，' +
          failed.length +
          ' 个文件未能导入。\n' +
          failed.slice(0, 3).join('\n'),
      );
    else if (signal.aborted) tell('已取消，已保存 ' + added + ' 首');
    else tell(id ? '已更新音乐，节目位置已保留' : '已添加 ' + added + ' 首音乐');
    if (added) navigator.storage?.persist?.().catch(() => {});
  });
}

// ZIP 备份与恢复
function exportAll() {
  guarded(async () => {
    showWork('正在打包节目单…', 0);
    let file;
    try {
      file = await backup(show, sounds, (i, n) =>
        showWork('备份音乐 ' + i + ' / ' + n, (100 * i) / n),
      );
    } finally {
      endWork();
    }
    const link = URL.createObjectURL(file);
    startSheet(
      '备份已准备好',
      '包含 ' +
        show.rows.length +
        ' 个节目的顺序、播放模式、空位和音乐。请将 ZIP 文件保存到“文件”中。',
    );
    const download = el('a', 'option good', '下载备份 ZIP');
    download.href = link;
    download.download = file.name;
    if (navigator.canShare?.({ files: [file] })) {
      sheet.append(
        btn('存储到文件或分享', 'option good', async () => {
          try {
            await navigator.share({ files: [file] });
          } catch (e) {
            if (e.name !== 'AbortError') download.click();
          }
        }),
      );
    }
    sheet.append(download);
    dispose = () => setTimeout(() => URL.revokeObjectURL(link), 60000);
  });
}
function pickBackup() {
  $('backupFile').value = '';
  $('backupFile').click();
}
$('backupFile').onchange = () => {
  const file = $('backupFile').files[0];
  if (!file) return;
  $('backupFile').value = '';
  guarded(async () => {
    showWork('正在读取备份…', 0);
    try {
      const { show: s, sounds: media } = await restore(file, probe, (i, n) =>
        showWork('恢复节目 ' + i + ' / ' + n, (100 * i) / n),
      );
      const restored = await persist(s, media);
      lists.push(restored);
      await activate(restored, media);
      tell('已恢复为一份新节目单');
    } catch (e) {
      throw new Error(
        e.name === 'QuotaExceededError'
          ? '手机空间不足，未能恢复。'
          : '未能恢复。请检查备份包是否完整，以及手机剩余空间。',
      );
    } finally {
      endWork();
    }
  });
};
document.addEventListener('add-conversion', async (e) => {
  if (locked) return;
  toggleView(true);
  await ready;
  if (!show) return;
  const file = e.detail;
  startSheet('加入“' + show.name + '”', file.name);
  option('添加到节目单末尾', () => importFiles([file], show.rows.length), 'good');
  for (const [i, r] of show.rows.entries())
    if (!sounds.has(r.id))
      option('补到 ' + pad(i + 1) + '  ' + r.name, () => importFiles([file], i, r.id));
});
if (recall('choumao-view') === 'shows') toggleView(true);
