import { convertAudio } from './convert.js';
import './shows.js';
import './likes.js';

const $ = (id) => document.getElementById(id);
let source = null,
  result = null,
  url = '',
  job = null;
const prettySize = (n) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const defaultName = '臭猫';
const title = () =>
  ($('rename')
    .value.trim()
    .replace(/\.mp3$/i, '')
    .replace(/[\u0000-\u001f\\/:*?"<>|]+/g, '-')
    .replace(/^[. ]+|[. ]+$/g, '') || defaultName) + '.mp3';
function setError(message = '') {
  $('error').textContent = message;
  $('error').hidden = !message;
}
function screen(state) {
  $('start').hidden = state !== 'idle';
  $('editor').hidden = state === 'idle';
  $('working').hidden = state !== 'busy';
  $('result').hidden = state !== 'done';
  $('convert').hidden = state !== 'edit';
  $('change').disabled = state === 'busy';
  $('rename').disabled = state === 'busy';
}
function clearOutput() {
  if (url) {
    $('player').pause();
    $('player').removeAttribute('src');
    $('player').load();
    URL.revokeObjectURL(url);
    $('download').removeAttribute('href');
  }
  result = null;
  url = '';
  setError();
}
function stop() {
  if (job) {
    job.abort();
    job = null;
  }
}
function progress(n) {
  $('stage').textContent = n < 22 ? '正在提取音轨' : n < 30 ? '正在读取声音' : '正在转换 MP3';
  $('percent').textContent = n + '%';
  document.querySelector('progress').value = n;
}
function fail(message) {
  stop();
  screen('edit');
  setError(message);
}
function pick() {
  $('picker').value = '';
  $('picker').click();
}
$('choose').onclick = pick;
$('change').onclick = pick;
$('picker').onchange = () => {
  const file = $('picker').files[0];
  if (!file) return;
  clearOutput();
  source = file;
  $('sourceName').textContent = file.name;
  $('sourceSize').textContent = prettySize(file.size);
  $('rename').value = defaultName;
  $('wechatHelp').open = false;
  screen('edit');
};
$('rename').addEventListener('click', (e) => {
  if (e.target.value === defaultName) e.target.setSelectionRange(0, defaultName.length);
});
$('rename').addEventListener('blur', (e) => {
  if (!e.target.value.trim()) e.target.value = defaultName;
});
$('rename').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) e.target.blur();
});
$('rename').oninput = () => {
  if (result) $('download').download = title();
};
$('cancel').onclick = () => {
  stop();
  screen('edit');
};
$('again').onclick = () => {
  clearOutput();
  source = null;
  $('picker').value = '';
  screen('idle');
};
$('helpBtn').onclick = () => $('guide').showModal();
$('guide').addEventListener('click', (e) => {
  if (e.target === $('guide')) {
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      e.target.close();
  }
});
function shareable(file) {
  try {
    return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
  } catch {
    return false;
  }
}
const asFile = () => new File([result], title(), { type: 'audio/mpeg' });
$('convert').onclick = async () => {
  if (job || !source) return;
  setError();
  screen('busy');
  progress(1);
  const control = (job = new AbortController());
  try {
    const blob = await convertAudio(source, progress, control.signal);
    if (control !== job) return;
    job = null;
    result = blob;
    url = URL.createObjectURL(result);
    $('resultSize').textContent = prettySize(result.size);
    $('player').src = url;
    $('download').href = url;
    $('download').download = title();
    const share = shareable(asFile());
    $('saveLabel').textContent = share ? '保存或分享' : '下载 MP3';
    $('download').hidden = !share;
    screen('done');
  } catch (e) {
    if (job === control) fail(e.message || '转换未完成，请换一段视频。');
  }
};
$('sendToShow').onclick = () => {
  if (result) document.dispatchEvent(new CustomEvent('add-conversion', { detail: asFile() }));
};
$('save').onclick = async () => {
  if (!result) return;
  setError();
  $('download').download = title();
  const f = asFile();
  if (!shareable(f)) {
    $('download').click();
    return;
  }
  try {
    await navigator.share({ files: [f] });
  } catch (e) {
    if (e.name !== 'AbortError') setError('分享没有成功，请点“下载 MP3”保存。');
  }
};
async function offline() {
  const label = $('offline');
  try {
    if (!('serviceWorker' in navigator)) throw Error();
    await navigator.serviceWorker.register('./sw.js');
    const reg = await navigator.serviceWorker.ready;
    const channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => {
      label.textContent = data ? '已可离线使用' : '请联网重新打开以准备离线使用';
      label.classList.toggle('ready', !!data);
    };
    reg.active.postMessage('check', [channel.port2]);
  } catch {
    label.textContent = '离线功能暂不可用';
  }
}
offline();
