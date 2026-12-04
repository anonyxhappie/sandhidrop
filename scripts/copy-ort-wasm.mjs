import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const source = resolve('node_modules/onnxruntime-web/dist');
const target = resolve('public/ort');
const required = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];

await mkdir(target, { recursive: true });
const available = new Set(await readdir(source));
for (const file of required) {
  if (!available.has(file)) {
    throw new Error('ONNX Runtime Web asset missing: ' + file + '. Available: ' + [...available].filter(name => name.startsWith('ort-wasm')).join(', '));
  }
  await copyFile(join(source, file), join(target, file));
}
console.log('Copied ONNX Runtime WebAssembly assets to public/ort:', required.join(', '));
