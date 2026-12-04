import * as ort from 'onnxruntime-web';
import { phonemizeSanskrit } from './alpaText';

const CACHE_NAME = 'sandhi-drop-models-v2';
const TTS_URL = 'https://huggingface.co/77ethers/alpa/resolve/main/onnx/alpa-v0.2.onnx';
const TTS_CONFIG_URL = 'https://huggingface.co/77ethers/alpa/resolve/main/onnx/alpa-v0.2.json';
const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/';
const ORT_WASM_URL = `${ORT_CDN}ort-wasm-simd-threaded.wasm`;
let wasmObjectUrl = null;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = ORT_CDN;

async function cachedBytes(url, onProgress) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) return new Uint8Array(await cached.arrayBuffer());
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}) for ${new URL(url).pathname.split('/').pop()}.`);
  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    await cache.put(url, new Response(bytes));
    return bytes;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress?.(total ? Math.round(received / total * 100) : null);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  await cache.put(url, new Response(bytes));
  return bytes;
}

export class ModelRuntime {
  constructor() {
    this.tts = null;
    this.ttsConfig = null;
    this.status = { tts: 'idle' };
  }

  async loadTts(onProgress) {
    if (this.tts) return this.tts;
    this.status.tts = 'loading';
    try {
      const [modelBytes, configBytes] = await Promise.all([
        cachedBytes(TTS_URL, onProgress),
        cachedBytes(TTS_CONFIG_URL)
      ]);
      this.ttsConfig = JSON.parse(new TextDecoder().decode(configBytes));
      if (!wasmObjectUrl) {
        const wasmBytes = await cachedBytes(ORT_WASM_URL, onProgress);
        wasmObjectUrl = URL.createObjectURL(new Blob([wasmBytes], { type: 'application/wasm' }));
        ort.env.wasm.wasmPaths = { wasm: wasmObjectUrl };
      }
      if (this.ttsConfig.model !== 'alpa-v0.2' || this.ttsConfig.frontend_fingerprint !== '605680d636eba1c6b48119392b97d43de2b71f8abfc52ead230d0f2074ef69f2') {
        throw new Error('Alpa model/frontend version mismatch. Refusing to synthesize with an incompatible phoneme table.');
      }
      this.tts = await ort.InferenceSession.create(modelBytes, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all'
      });
      this.status.tts = 'ready';
      return this.tts;
    } catch (error) {
      this.status.tts = 'error';
      throw error;
    }
  }

  async speak(text, voice = 'male', onProgress) {
    if (!this.tts) await this.loadTts(onProgress);
    const encoded = phonemizeSanskrit(text);
    if (encoded.tokens.length > (this.ttsConfig?.max_tokens || 512)) {
      throw new Error('Alpa TTS supports up to 512 phoneme tokens per call. Split the verse at a sentence boundary.');
    }
    const voiceIndex = voice === 'female' ? 0 : 1;
    const tensor = (data, type, dims) => new ort.Tensor(type, data, dims);
    const tokens = tensor(BigInt64Array.from(encoded.tokens, BigInt), 'int64', [1, encoded.tokens.length]);
    const weight = tensor(BigInt64Array.from(encoded.weight, BigInt), 'int64', [1, encoded.weight.length]);
    const voiceTensor = tensor(BigInt64Array.from([BigInt(voiceIndex)]), 'int64', [1]);
    const scalar = value => tensor(Float32Array.from([value]), 'float32', [1]);
    const output = await this.tts.run({
      tokens,
      weight,
      voice: voiceTensor,
      speed: scalar(0.95),
      pitch_shift: scalar(0),
      pitch_range: scalar(1)
    });
    const samples = output.audio?.data;
    if (!samples?.length) throw new Error('Alpa TTS returned no audio samples.');
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContextClass({ sampleRate: this.ttsConfig.sample_rate || 24000 });
    await context.resume();
    const buffer = context.createBuffer(1, samples.length, this.ttsConfig.sample_rate || 24000);
    buffer.copyToChannel(Float32Array.from(samples), 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => context.close().catch(() => {});
    source.start();
    return { samples: samples.length, duration: samples.length / (this.ttsConfig.sample_rate || 24000), phonemes: encoded.symbols };
  }
}

export const modelRuntime = new ModelRuntime();
export const modelAssets = { tts: TTS_URL, ttsConfig: TTS_CONFIG_URL };
