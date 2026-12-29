async function readAudio(data) {
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const context = new Context(2, 1, 44100);
  let decoded = await context.decodeAudioData(data);
  if (decoded.numberOfChannels > 2) {
    const mix = new Context(2, decoded.length, decoded.sampleRate);
    const node = mix.createBufferSource();
    node.buffer = decoded;
    node.connect(mix.destination);
    node.start();
    decoded = await mix.startRendering();
  }
  return decoded;
}

// All decoding and encoding stays on this device. Each batch uses one worker at a time.
export async function convertAudio(file, report, signal) {
  signal.throwIfAborted?.();
  return new Promise((resolve, reject) => {
    const worker = new Worker('./worker.js');
    let pcm,
      position = 0,
      finished = false;
    function finish(error, blob) {
      if (finished) return;
      finished = true;
      worker.terminate();
      pcm = null;
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(blob);
    }
    const abort = () => finish(new DOMException('已取消', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = () => finish(new Error('转换工具加载失败，请联网重新打开页面。'));
    worker.onmessage = async ({ data }) => {
      if (finished) return;
      try {
        if (data.type === 'progress') return report(data.value);
        if (data.type === 'error')
          return finish(
            new Error(
              data.code === 'silent' ? '视频中没有音轨。' : '无法生成 MP3，试试换一个文件。',
            ),
          );
        if (data.type === 'decode' || data.type === 'original') {
          report(23);
          try {
            pcm = await readAudio(data.data || (await file.arrayBuffer()));
          } catch (e) {
            if (finished || !data.data || file.size > 128 * 1024 * 1024) throw e;
            pcm = await readAudio(await file.arrayBuffer());
          }
          if (finished) return;
          if (!pcm.length) throw Error();
          report(30);
          worker.postMessage({
            type: 'configure',
            channels: pcm.numberOfChannels,
            sampleRate: pcm.sampleRate,
          });
        } else if (data.type === 'next') {
          const len = Math.min(32768, pcm.length - position);
          const samples = Array.from({ length: pcm.numberOfChannels }, (_, i) => {
            const values = new Float32Array(len);
            pcm.copyFromChannel(values, i, position);
            return values;
          });
          position += len;
          report(30 + Math.floor((69 * position) / pcm.length));
          worker.postMessage(
            { type: 'samples', samples, end: position === pcm.length },
            samples.map((a) => a.buffer),
          );
        } else if (data.type === 'done') finish(null, data.blob);
      } catch {
        finish(new Error('无法读取声音。请确认视频有声音，或换一段较短的视频再试。'));
      }
    };
    worker.postMessage({ type: 'extract', file });
  });
}
