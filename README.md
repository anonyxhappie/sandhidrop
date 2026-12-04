# Sandhi Drop

A mobile-first Sanskrit exploration PWA. The UI, file import, share-card renderer and service-worker app shell are client-side. ONNX Runtime Web and browser model caching are scaffolded.

## Run locally

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Status

- [x] Responsive dark/light interface and Devanagari input
- [x] Drag/drop and local text-file import
- [x] Animated typographic split preview (not a linguistic analysis)
- [x] 1080 × 1920 share-card download / Web Share
- [x] PWA manifest, icon, service worker shell caching
- [x] ONNX Runtime Web dependency and browser-side model download/cache scaffold
- [ ] Alpa-Sense tokenizer, input tensor contract, generation loop and output schema
- [ ] Alpa TTS text reader / phoneme table and audio output pipeline
- [ ] Verified model URLs, integrity metadata and compatibility tests
- [ ] Curated, source-attributed daily challenge schedule

**Important:** Loading an ONNX graph is not equivalent to a working text-to-text or TTS pipeline. The app does not fabricate English meanings, Pāṇinian analyses or speech. The model companion code and exact artifacts must be inspected and integrated before those controls can claim to work. The Alpa-Sense URL constant is provisional and must be checked against the repository's actual ONNX filename.

## Model references

- [Alpa-Sense](https://huggingface.co/77ethers/alpa-sense)
- [Alpa TTS](https://huggingface.co/77ethers/alpa)
- [Alpa project](https://github.com/77ethers/Alpa)
- [Sense demo](https://alpa.blog/sense/)

## Privacy and offline behaviour

Verse text is not transmitted by this app. Model files are downloaded directly from Hugging Face and stored in Cache Storage. The service worker caches the app shell and same-origin assets. Browser storage may be evicted by the OS; offline availability must be tested on target browsers.

The Google-hosted font is an optional network dependency. Bundle a local font file for strict no-network-after-install operation.
