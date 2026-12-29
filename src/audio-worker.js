import {
  Input,
  BlobSource,
  MP4,
  QTFF,
  Output,
  Mp4OutputFormat,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacketSink,
} from 'mediabunny';
import { createEncoder } from 'wasm-media-encoders';
let encoder, pieces;
const progress = (value) => postMessage({ type: 'progress', value });
async function extract(file) {
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF] });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) {
      postMessage({ type: 'error', code: 'silent' });
      return;
    }
    const codec = await track.getCodec();
    const config = await track.getDecoderConfig();
    if (!codec || !config) throw new Error('codec');
    const target = new BufferTarget();
    const output = new Output({ target, format: new Mp4OutputFormat({ fastStart: 'in-memory' }) });
    const audio = new EncodedAudioPacketSource(codec);
    output.addAudioTrack(audio);
    await output.start();
    const packets = new EncodedPacketSink(track);
    const duration = await track.computeDuration();
    let first = null,
      last = 0;
    for await (const packet of packets.packets()) {
      const init = first === null;
      if (init) first = packet.timestamp;
      const t = packet.timestamp - first;
      await audio.add(packet.clone({ timestamp: t }), init ? { decoderConfig: config } : undefined);
      const n = Math.min(20, Math.floor((t / (duration || 1)) * 20));
      if (n > last) {
        progress(n);
        last = n;
      }
    }
    if (first === null) {
      postMessage({ type: 'error', code: 'silent' });
      return;
    }
    await output.finalize();
    const data = target.buffer;
    postMessage({ type: 'decode', data }, [data]);
  } finally {
    input.dispose();
  }
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'extract') {
      try {
        await extract(data.file);
      } catch {
        postMessage({ type: 'original' });
      }
    } else if (data.type === 'configure') {
      const wasm = await fetch('./mp3.wasm');
      if (!wasm.ok) throw new Error('mp3');
      encoder = await createEncoder('audio/mpeg', await wasm.arrayBuffer());
      encoder.configure({ channels: data.channels, sampleRate: data.sampleRate, vbrQuality: 2 });
      pieces = [];
      postMessage({ type: 'next' });
    } else if (data.type === 'samples') {
      const block = encoder.encode(data.samples);
      if (block.length) pieces.push(block.slice());
      if (!data.end) {
        postMessage({ type: 'next' });
        return;
      }
      pieces.push(encoder.finalize().slice());
      const blob = new Blob(pieces, { type: 'audio/mpeg' });
      if (!blob.size) throw new Error('empty');
      postMessage({ type: 'done', blob });
    }
  } catch {
    postMessage({ type: 'error', code: 'encode' });
  }
};
