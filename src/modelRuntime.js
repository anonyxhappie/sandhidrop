import * as ort from 'onnxruntime-web';

const CACHE_NAME = 'sandhi-drop-models-v1';
const SENSE_URL = 'https://huggingface.co/77ethers/alpa-sense/resolve/main/onnx/model.onnx';
const TTS_URL = 'https://huggingface.co/77ethers/alpa/resolve/main/onnx/alpa-v0.2.onnx';

async function cachedModel(url, onProgress) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) return new Uint8Array(await cached.arrayBuffer());
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Model download failed (${response.status}). Check the model file URL in src/modelRuntime.js.`);
  const length = Number(response.headers.get('content-length')) || 0;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    await cache.put(url, new Response(buffer));
    return new Uint8Array(buffer);
  }
  const reader = response.body.getReader();
  const chunks = []; let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); received += value.length;
    onProgress?.(length ? Math.round(received / length * 100) : null);
  }
  const bytes = new Uint8Array(received); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  await cache.put(url, new Response(bytes));
  return bytes;
}

export class ModelRuntime {
  constructor() { this.sense = null; this.tts = null; this.status = { sense: 'idle', tts: 'idle' }; }
  async loadSense(onProgress) {
    if (this.sense) return this.sense;
    this.status.sense = 'loading';
    const bytes = await cachedModel(SENSE_URL, onProgress);
    this.sense = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
    this.status.sense = 'ready'; return this.sense;
  }
  async loadTts(onProgress) {
    if (this.tts) return this.tts;
    this.status.tts = 'loading';
    const bytes = await cachedModel(TTS_URL, onProgress);
    this.tts = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
    this.status.tts = 'ready'; return this.tts;
  }
  async decode(text) {
    if (!this.sense) throw new Error('Load Alpa-Sense before decoding.');
    throw new Error('Alpa-Sense preprocessing and output schema are not yet wired. The model artifact needs its tokenizer/config and documented input-output contract; no generated meaning will be presented as model output.');
  }
  async speak(text, voice = 'male') {
    if (!this.tts) throw new Error('Load Alpa TTS before chanting.');
    throw new Error('Alpa TTS phoneme/token preparation is not yet wired. The ONNX graph alone is not sufficient; its companion text reader and phoneme table must be bundled before inference.');
  }
}

export const modelRuntime = new ModelRuntime();
export const modelAssets = { sense: SENSE_URL, tts: TTS_URL };
