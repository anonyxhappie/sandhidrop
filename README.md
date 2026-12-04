# Sandhi Drop

A mobile-first, installable Sanskrit PWA. Verse text stays in the browser. The app shell and bundled ONNX WebAssembly runtime are cached by the service worker; Alpa v0.2 model weights and metadata are cached locally for repeat/offline use.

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
| Sandhi segmentation | Reverse-sandhi candidates plus dictionary-scored compound candidates; curated reference coverage for three sample passages |
| General arbitrary-verse Alpa-Sense inference | Not implemented; no verifiable public model artifact or input/output contract was available at integration time |
| Alpa v0.2 Sanskrit speech, male/female | Browser ONNX inference pipeline integrated; requires real-device validation |
| Share-card export and Web Share | Implemented |
| Daily sandhi challenge | Rotates across five curated examples by calendar day |
| PWA installability and app-shell caching | Implemented |
| Model + ONNX WASM cache for offline speech | Implemented; browser storage eviction remains possible |
| Automated tests and production build | GitHub Actions |

The local analysis uses reverse vowel/consonant/visarga sandhi rules and an 8,749-entry IAST frequency lexicon adapted from Wiktionary data. It can propose dictionary-supported splits and compounds, but the lexicon is lemma/frequency based rather than a complete inflectional dictionary. Three supplied passages have curated segmentation and English paraphrases. For other text, no English translation is invented. Candidate splits are not proof of grammatical or syntactic validity.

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

The repository is configured to deploy `main` to GitHub Pages through `.github/workflows/deploy.yml`. Vite is configured for the project path `/sandhidrop/`. In repository Settings → Pages, the publishing source must be **GitHub Actions**.

Every push to `main` runs the test suite, builds the app, uploads `dist/`, and deploys it.

## Privacy and offline behaviour

- Verse text is not sent to a server.
- The Alpa model and metadata are fetched on first use and cached in browser Cache Storage. The ONNX WebAssembly runtime is bundled with the Vite build and cached as a same-origin app asset.
- The PWA shell and same-origin build assets are cached by the service worker.
- First installation/model download requires an internet connection.
- Browser storage can be evicted by the operating system; offline availability should be checked on target devices.
- Google Fonts are an optional external visual dependency. The app remains usable with system fallback fonts if they are unavailable offline.

## Known limitations before production sign-off

1. The original Alpa-Sense reference in the initial scaffold could not be verified as a publicly accessible model repository. General-purpose sandhi splitting, morphology and English meaning remain unimplemented.
2. The frequency lexicon is not an inflectional morphology database. The three curated passages and five daily exercises are a small expert-checkable reference set, not comprehensive Sanskrit grammar.
3. Alpa TTS is integrated against the published ONNX contract, but it still needs runtime testing on current iOS Safari and Android Chrome, including offline cold-start and long-text handling.
4. The UI currently calls the voice action “Speak”; Alpa is speech synthesis, not chant synthesis.

No feature should be described as a full Pāṇinian analysis until it has been validated against a broad, expert-reviewed test corpus.
