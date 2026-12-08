# Sandhi Drop

A mobile-first, installable Sanskrit PWA. Verse text stays in the browser. The app shell and bundled ONNX WebAssembly runtime are cached by the service worker; Alpa-Sense v0.3 and Alpa v0.2 model weights and metadata are cached locally for repeat/offline use.

## Run locally

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Current implementation

| Capability | Status |
|---|---|
| Responsive dark/light UI and Devanagari input | Implemented |
| Paste, drag/drop and local text-file import | Implemented |
| Sandhi segmentation | Alpa-Sense v0.3 inference with local dictionary fallback; curated reference coverage for three sample passages |
| General arbitrary-verse Alpa-Sense inference | Integrated: sense-first phrase meaning, sandhi output, word-level morphology and semantic tags |
| Alpa v0.2 Sanskrit speech, male/female | Browser ONNX inference pipeline integrated; requires real-device validation |
| Share-card export and Web Share | Implemented |
| Daily sandhi challenge | Rotates across five curated examples by calendar day |
| PWA installability and app-shell caching | Implemented |
| Alpa-Sense + Alpa TTS + ONNX WASM cache | Implemented; browser storage eviction remains possible |
| Automated tests and production build | GitHub Actions |

The primary analysis uses Alpa-Sense v0.3's two-stage INT8 ONNX encoder/decoder, its canonical 62-symbol Sanskrit frontend, 20 articulatory/prosodic features per input token, and its Atomic Pāṇinian output parser. The English phrase sense is streamed before the word-level derivations. If model loading or inference fails, the app falls back to conservative local reverse-sandhi and dictionary-scored compound candidates; that fallback does not invent a translation.

## Alpa-Sense v0.3

Alpa-Sense is an Apache-2.0 41.5M-parameter model packaged as a 40.22 MiB INT8 ONNX encoder and cached decoder-step graph. The app uses the published 62-symbol frontend, 20-channel feature vectors, 8,192-piece transfer tokenizer and SHA-256-verified model artifacts. Inference runs in a module Web Worker with one-thread ONNX Runtime WebAssembly; encoder/decoder weights and tokenizer metadata are cached in Cache Storage.

Sources:
- [Alpa-Sense model card and ONNX artifacts](https://huggingface.co/77ethers/alpa-sense)
- [Alpa browser demo and frontend reference](https://alpa.blog/sense/)

## Alpa TTS

Alpa v0.2 is a Sanskrit speech model released under Apache-2.0. The app downloads:

- ONNX graph: `onnx/alpa-v0.2.onnx`
- Model/phoneme metadata: `onnx/alpa-v0.2.json`
- Browser-side Sanskrit phonemizer ported from `alpa/text.py`

The ONNX inputs are `tokens`, `weight`, `voice`, `speed`, `pitch_shift`, and `pitch_range`. The app checks the model's frontend fingerprint before inference. Audio is generated in-browser at 24 kHz. Alpa produces speech, not metrical chanting, and the model card documents a 512-token call limit.

Sources:
- [Alpa model card and files](https://huggingface.co/77ethers/alpa)
- [Alpa browser frontend source](https://huggingface.co/77ethers/alpa/blob/main/alpa/text.py)
- [Alpa ONNX interface metadata](https://huggingface.co/77ethers/alpa/blob/main/onnx/alpa-v0.2.json)

## GitHub Pages deployment

The repository is configured to deploy `main` to GitHub Pages through `.github/workflows/deploy.yml`. The live site is the custom domain `https://sandhidrop.heyakshay.in/`, so Vite `base` is `/`. In repository Settings → Pages, the publishing source must be **GitHub Actions** (not “Deploy from a branch”), otherwise GitHub serves the unbuilt source `index.html` and the app stays blank.

Every push to `main` runs the test suite, builds the app, uploads `dist/`, and deploys it.

## Privacy and offline behaviour

- Verse text is not sent to a server.
- Alpa-Sense model graphs, tokenizer metadata, and Alpa TTS model weights are fetched on first use and cached in browser Cache Storage. The ONNX WebAssembly runtime is bundled with the Vite build and cached as a same-origin app asset.
- The PWA shell and same-origin build assets are cached by the service worker.
- First installation/model download requires an internet connection.
- Browser storage can be evicted by the operating system; offline availability should be checked on target devices.
- Google Fonts are an optional external visual dependency. The app remains usable with system fallback fonts if they are unavailable offline.

## Known limitations before production sign-off

1. Alpa-Sense v0.3 is integrated against the published model contract, but its generated analyses still require expert review across a broad corpus before being treated as authoritative Pāṇinian scholarship.
2. The local fallback lexicon is lemma/frequency based, not a complete inflectional morphology database.
3. Both ONNX pipelines need runtime testing on current iOS Safari and Android Chrome, including offline cold-start, storage eviction, memory pressure and long-text handling.
4. Alpa TTS produces speech, not metrical chanting.

No feature should be described as a full Pāṇinian analysis until it has been validated against a broad, expert-reviewed test corpus.
