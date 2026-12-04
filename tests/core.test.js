import test from 'node:test';
import assert from 'node:assert/strict';
import { phonemizeSanskrit } from '../src/alpaText.js';
import { analyzeSanskrit, getDailyChallenge } from '../src/sanskritEngine.js';

test('Alpa phonemizer produces aligned ONNX token and weight sequences', () => {
  const result = phonemizeSanskrit('रामः');
  assert.equal(result.tokens.length, result.weight.length);
  assert.equal(result.symbols[0], '<bos>');
  assert.equal(result.symbols.at(-1), '<eos>');
  assert.ok(result.symbols.includes('H'));
  assert.ok(result.tokens.every(Number.isInteger));
});

test('Alpa phonemizer rejects empty input', () => {
  assert.throws(() => phonemizeSanskrit('   '), /Enter Sanskrit text/);
});

test('curated Gita verse returns a sourced local reference analysis', () => {
  const result = analyzeSanskrit('कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।');
  assert.equal(result.supported, true);
  assert.deepEqual(result.parts.slice(0, 4), ['कर्मणि', 'एव', 'अधिकारः', 'ते']);
  assert.match(result.meaning, /right is to action/);
});

test('unknown Sanskrit input is never given an invented translation', () => {
  const result = analyzeSanskrit('अपरिचितं पद्यम्');
  assert.match(result.meaning, /not a validated sentence translation|not available/);
});

test('daily challenge is stable for a given calendar day', () => {
  const date = new Date('2026-12-04T12:00:00Z');
  assert.deepEqual(getDailyChallenge(date), getDailyChallenge(date));
});

test('dictionary compound segmentation can split a known compound', () => {
  const result = analyzeSanskrit('महाकाय');
  assert.equal(result.kind, 'dictionary-candidate');
  assert.deepEqual(result.parts, ['महा', 'काय']);
});

test('dictionary-validated reverse sandhi splits a common vowel junction', () => {
  const result = analyzeSanskrit('devālaya');
  assert.equal(result.kind, 'dictionary-candidate');
  assert.deepEqual(result.parts, ['देव', 'आलय']);
});

import { encode as encodeSense, phonemeProfile, slp1ToDevanagari } from '../src/alpaSenseFrontend.js';
import { parseCot } from '../src/alpaSenseParser.js';

test('Alpa-Sense frontend produces 62-symbol IDs and 20-channel aligned features', () => {
  const result = encodeSense('कर्मण्येवाधिकारस्ते');
  assert.equal(result.ids.length, result.symbols.length);
  assert.equal(result.features.length, result.symbols.length);
  assert.ok(result.features.every(row => row.length === 20));
  assert.ok(result.ids.every(Number.isInteger));
  assert.equal(result.symbols[0], '<bos>');
  assert.equal(result.symbols.at(-1), '<eos>');
});

test('Alpa-Sense phoneme profiles expose Pāṇinian articulation classes', () => {
  const profile = phonemeProfile('k');
  assert.equal(profile.deva, 'क');
  assert.ok(profile.sthana.length > 0);
  assert.ok(profile.abhyantara.length > 0);
});

test('Alpa-Sense Atomic output parser extracts sense-first structure', () => {
  const parsed = parseCot('<sandhi> karma + eva\\n<phrase_sense>Action alone.\\n<word>karma\\n<type>yaugika\\n<sense>action\\n</word>');
  assert.deepEqual(parsed.sandhiWords, ['karma', 'eva']);
  assert.equal(parsed.phraseSense, 'Action alone.');
  assert.equal(parsed.words[0].surface, 'karma');
  assert.equal(parsed.words[0].sense, 'action');
});

test('SLP1 output converts back to Devanagari', () => {
  assert.equal(slp1ToDevanagari('karmani'), 'कर्मणि');
});
