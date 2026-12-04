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
  assert.equal(result.supported, false, JSON.stringify(result));
  assert.match(result.meaning, /not available/);
  assert.deepEqual(result.parts, ['अपरिचितं', 'पद्यम्']);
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
