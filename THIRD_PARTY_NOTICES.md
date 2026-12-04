# Third-party notices

## Sanskrit frequency vocabulary

`src/sanskritVocab.json` is derived from the vocabulary in the `hemanth/sanskrit-tokenizer` project:

- Source: https://github.com/hemanth/sanskrit-tokenizer
- Upstream file: `src/sanskrit_tokenizer/vocab.py`
- Underlying data source: Wiktionary, “Appendix:Sanskrit frequency list 1”
- Data licence: Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0)
- Upstream project code licence: MIT

The bundled word/frequency data is provided under CC BY-SA 3.0. Attribution and the share-alike terms apply to this dataset and adaptations of it. The data contains lexical lemmas and corpus frequencies; it is not a complete inflectional lexicon and does not establish that a generated segmentation is grammatically valid.

## Alpa Sanskrit text-to-speech

Alpa v0.2 model weights and its browser phoneme reader are published by 77ethers under Apache-2.0:

- Model: https://huggingface.co/77ethers/alpa
- Text frontend: https://huggingface.co/77ethers/alpa/blob/main/alpa/text.py
- ONNX metadata: https://huggingface.co/77ethers/alpa/blob/main/onnx/alpa-v0.2.json

The browser frontend in `src/alpaText.js` is an independent JavaScript port of the published Sanskrit phonemizer. The model and frontend are not endorsed by the Sandhi Drop maintainers.
