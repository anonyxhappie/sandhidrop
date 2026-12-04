// Alpa-Sense canonical Sanskrit phoneme frontend in JavaScript:
// A 1:1 mirror of src/alpa_sense/phonemes.py (FRONTEND_VERSION = 1, 62 symbols, 20 Paninian features),
// plus lossless SLP1 -> Devanagari and SLP1 -> IAST renderers for displaying neural padaccheda & morphology.

export const FRONTEND_VERSION = 1;
export const MAX_INPUT_PHONEMES = 256;

export const PAD = "<pad>", BOS = "<bos>", EOS = "<eos>", SP = "<sp>", UNK = "<unk>";
const SPECIALS = [PAD, BOS, EOS, SP, UNK];
export const DANDA = "|", DOUBLE_DANDA = "||", AVAGRAHA = "'";
const PUNCTUATION = [",", "?", "!", DANDA, DOUBLE_DANDA, AVAGRAHA];
export const VOWELS = ["a", "A", "i", "I", "u", "U", "f", "F", "x", "X", "e", "E", "o", "O"];
export const CONSONANTS = [
  "k", "K", "g", "G", "N",
  "c", "C", "j", "J", "Y",
  "w", "W", "q", "Q", "R",
  "t", "T", "d", "D", "n",
  "p", "P", "b", "B", "m",
  "y", "r", "l", "v",
  "S", "z", "s", "h", "L",
];
export const MARKS = ["M", "H", "~"];
export const PHONES = [...VOWELS, ...CONSONANTS, ...MARKS];
export const SYMBOLS = Object.freeze([...SPECIALS, ...PUNCTUATION, ...PHONES]);
export const SYMBOL_TO_ID = new Map(SYMBOLS.map((s, i) => [s, i]));

const PHONE_SET = new Set(PHONES);
const VOWEL_SET = new Set(VOWELS);
const CONSONANT_SET = new Set(CONSONANTS);
const MARK_SET = new Set(MARKS);
const LONG_VOWELS = new Set([..."AIUFXeEoO"]);

export const FEATURE_NAMES = Object.freeze([
  "kanthya", "talavya", "murdhanya", "dantya", "osthya",
  "svara", "sparsha", "antahstha", "ushman", "ayogavaha",
  "ghosha", "mahaprana", "anunasika", "visarga_sibilant",
  "hrasva", "dirgha", "guna", "vrddhi",
  "guru_syllable", "word_edge",
]);
export const FEATURE_DIM = FEATURE_NAMES.length;
const STATIC_DIM = FEATURE_DIM - 2;

const KANTHYA = new Set([..."aAkKgGNhHeEoO"]);
const TALAVYA = new Set([..."iIcCjJYySeE"]);
const MURDHANYA = new Set([..."fFwWqQRrzL"]);
const DANTYA = new Set([..."xXtTdDnlsv"]);
const OSTHYA = new Set([..."uUpPbBmoOv"]);

const SPARSHA = new Set([..."kKgGNcCjJYwWqQRtTdDnpPbBm"]);
const ANTAHSTHA = new Set([..."yrlvL"]);
const USHMAN = new Set([..."Szsh"]);
const GHOSHA = new Set([...VOWELS, ..."gGNjJYqQRdDnbBmyrlvhLM~"]);
const MAHAPRANA = new Set([..."KGCJWQTDPBh"]);
const ANUNASIKA = new Set([..."NYRnmM~"]);
const VISARGA_SIBILANT = new Set([..."SzsH"]);
const HRASVA = new Set([..."aiufx"]);
const GUNA = new Set([..."aeo"]);
const VRDDHI = new Set([..."AEO"]);

function staticFeatureVector(sym) {
  if (!PHONE_SET.has(sym)) return new Array(STATIC_DIM).fill(0);
  return [
    +KANTHYA.has(sym), +TALAVYA.has(sym), +MURDHANYA.has(sym), +DANTYA.has(sym), +OSTHYA.has(sym),
    +VOWEL_SET.has(sym), +SPARSHA.has(sym), +ANTAHSTHA.has(sym), +USHMAN.has(sym), +MARK_SET.has(sym),
    +GHOSHA.has(sym), +MAHAPRANA.has(sym), +ANUNASIKA.has(sym), +VISARGA_SIBILANT.has(sym),
    +HRASVA.has(sym), +LONG_VOWELS.has(sym), +GUNA.has(sym), +VRDDHI.has(sym),
  ];
}

export const STATIC_FEATURES = new Map(SYMBOLS.map((s) => [s, staticFeatureVector(s)]));
const ZERO_FEATURES = Object.freeze(new Array(FEATURE_DIM).fill(0));

const pairs = (ks, vs) => new Map([...ks].map((k, i) => [k, [...vs][i]]));
const INDEPENDENT = pairs("अआइईउऊऋॠऌॡएऐओऔ", "aAiIuUfFxXeEoO");
const SIGNS = pairs("ािीुूृॄॢॣेैोौ", "AiIuUfFxXeEoO");
const DEV_CONSONANTS = pairs("कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ", "kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzshL");
const VIRAMA = "्", NUKTA = "़", DEV_AVAGRAHA = "ऽ", OM = "ॐ";
const ANUSVARA = "ं", CANDRABINDU = "ँ";
const VISARGAS = new Set(["ः", "\u1CF5", "\u1CF6"]);
const UNSPOKEN = new Set(["\u0951", "\u0952", "\u200B", "\u200C", "\u200D"]);
const DEV_READABLE = new Set([
  ...INDEPENDENT.keys(), ...SIGNS.keys(), ...DEV_CONSONANTS.keys(),
  ...VISARGAS, VIRAMA, NUKTA, DEV_AVAGRAHA, OM, ANUSVARA, CANDRABINDU, " ",
]);
const VOWEL_FINAL = [...INDEPENDENT.keys(), ...SIGNS.keys(), ...DEV_CONSONANTS.keys()].join("");

const MARKS_TO_TOKEN = new Map([
  ["।", DANDA], ["|", DANDA], [".", DANDA], ["॥", DOUBLE_DANDA],
  [",", ","], [";", ","], ["…", ","], ["–", ","], ["—", ","],
  ["?", "?"], ["!", "!"],
]);
const DEV_QUOTES = new Set([..."'\"`´‘’‚‛“”„‟«»‹›"]);
const LATIN_QUOTES = new Set([..."\"`´“”„‟«»‹›"]);
const WS = "[\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
const DIGITS = "0-9०-९";
const COLON_FOR_VISARGA = new RegExp(`([${VOWEL_FINAL}]):-?`, "gu");
const VERSE_NUMBER = new RegExp(`([।॥|])${WS}*[${DIGITS}]+(?:${WS}*[/.\-]${WS}*[${DIGITS}]+)*${WS}*(?=[।॥|]|$)`, "gu");
const SPACED_HYPHEN = new RegExp(`${WS}-+${WS}`, "gu");
const WS_RUN = new RegExp(`${WS}+`, "gu");
const EDGE_WS = new RegExp(`^${WS}+|${WS}+$`, "gu");
const PIECE = new RegExp(`${WS}+|([${[...MARKS_TO_TOKEN.keys()].join("").replace(/[\\\]^-]/g, "\\$&")}])`, "u");

const IAST_DIGRAPHS = [
  ["ai", "E"], ["au", "O"], ["kh", "K"], ["gh", "G"], ["ch", "C"], ["jh", "J"],
  ["ṭh", "W"], ["ḍh", "Q"], ["th", "T"], ["dh", "D"], ["ph", "P"], ["bh", "B"],
  ["l̐", "~"], ["m̐", "~"],
];
const IAST_SINGLE = new Map([
  ["a", "a"], ["ā", "A"], ["i", "i"], ["ī", "I"], ["u", "u"], ["ū", "U"],
  ["ṛ", "f"], ["ṝ", "F"], ["ḷ", "x"], ["ḹ", "X"], ["e", "e"], ["o", "o"],
  ["k", "k"], ["g", "g"], ["ṅ", "N"], ["c", "c"], ["j", "j"], ["ñ", "Y"],
  ["ṭ", "w"], ["ḍ", "q"], ["ṇ", "R"], ["t", "t"], ["d", "d"], ["n", "n"],
  ["p", "p"], ["b", "b"], ["m", "m"], ["y", "y"], ["r", "r"], ["l", "l"], ["v", "v"],
  ["ś", "S"], ["ṣ", "z"], ["s", "s"], ["h", "h"], ["ḻ", "L"],
  ["ṃ", "M"], ["ṁ", "M"], ["ḥ", "H"], ["'", "'"],
]);
const IAST_DIACRITICS = new Set([..."āīūṛṝḷḹṅñṭḍṇśṣṃṁḥḻĀĪŪṚṜḶḸṄÑṬḌṆŚṢṂṀḤḺ"]);
const SLP1_EXCLUSIVE = new Set([..."fqwxz"]);
const SLP1_UPPER = new Set([..."AIUFXEOKGCJWQTDPBNYRSZMLH"]);
const IAST_DIGRAPH_RE = /(?:kh|gh|ch|jh|th|dh|ph|bh)/i;
const SLP1_ALLOWED = new Set([...PHONES, AVAGRAHA]);

export function detectScheme(text) {
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code >= 0x0900 && code <= 0x097F) return "devanagari";
  }
  for (const ch of text) if (IAST_DIACRITICS.has(ch)) return "iast";
  for (const ch of text) if (SLP1_EXCLUSIVE.has(ch)) return "slp1";
  if (IAST_DIGRAPH_RE.test(text)) return "iast";
  for (const word of text.trim().split(/\s+/)) {
    if (word.length >= 2 && [...word.slice(1)].some((c) => SLP1_UPPER.has(c))) return "slp1";
  }
  return "iast";
}

function normalizeSurface(text, scheme) {
  text = text.normalize("NFC");
  if (scheme === "devanagari") {
    text = text.replace(COLON_FOR_VISARGA, "$1ः");
  }
  text = text.replaceAll("।।", "॥").replaceAll("||", "॥");
  text = text.replace(/\([^)]*\)/gu, " ");
  text = text.replace(VERSE_NUMBER, "$1");
  text = text.replace(SPACED_HYPHEN, " , ").replaceAll("-", "");
  text = text.replace(/[:()]/gu, " , ");
  if (scheme === "devanagari") {
    text = [...text].filter((c) => !DEV_QUOTES.has(c)).join("");
  } else {
    text = text.replaceAll("’", "'").replaceAll("‘", "'");
    text = [...text].filter((c) => !LATIN_QUOTES.has(c)).join("");
  }
  return text.replace(WS_RUN, " ").replace(EDGE_WS, "");
}

function devWordPhones(word) {
  const phones = [], unknown = [];
  let openConsonant = false, stray = "";
  for (const ch of word + " ") {
    if (UNSPOKEN.has(ch)) continue;
    if (!DEV_READABLE.has(ch)) {
      if (openConsonant) { phones.push("a"); openConsonant = false; }
      if (!stray) phones.push(UNK);
      stray += ch;
      continue;
    }
    if (stray) { unknown.push(stray); stray = ""; }
    if (ch === VIRAMA) {
      openConsonant = false;
    } else if (ch === NUKTA) {
      unknown.push(ch);
    } else if (SIGNS.has(ch)) {
      phones.push(SIGNS.get(ch));
      openConsonant = false;
    } else {
      if (openConsonant) phones.push("a");
      openConsonant = DEV_CONSONANTS.has(ch);
      if (openConsonant) phones.push(DEV_CONSONANTS.get(ch));
      else if (INDEPENDENT.has(ch)) phones.push(INDEPENDENT.get(ch));
      else if (ch === ANUSVARA) phones.push("M");
      else if (ch === CANDRABINDU) phones.push("~");
      else if (VISARGAS.has(ch)) phones.push("H");
      else if (ch === DEV_AVAGRAHA) phones.push(AVAGRAHA);
      else if (ch === OM) phones.push("o", "M");
    }
  }
  return [phones, unknown];
}

function iastWordPhones(word) {
  const lowered = word.normalize("NFC").toLowerCase();
  const phones = [], unknown = [];
  let stray = "", i = 0;
  while (i < lowered.length) {
    if (UNSPOKEN.has(lowered[i])) { i++; continue; }
    let matched = null;
    if (i + 2 <= lowered.length) {
      const pair = lowered.slice(i, i + 2);
      for (const [src, dst] of IAST_DIGRAPHS) {
        if (pair === src) { matched = [dst, 2]; break; }
      }
    }
    if (!matched && IAST_SINGLE.has(lowered[i])) {
      matched = [IAST_SINGLE.get(lowered[i]), 1];
    }
    if (matched) {
      if (stray) { unknown.push(stray); stray = ""; }
      phones.push(matched[0]);
      i += matched[1];
    } else {
      if (!stray) phones.push(UNK);
      stray += lowered[i];
      i++;
    }
  }
  if (stray) unknown.push(stray);
  return [phones, unknown];
}

function slp1WordPhones(word) {
  const phones = [], unknown = [];
  let stray = "";
  for (const ch of word) {
    if (UNSPOKEN.has(ch)) continue;
    if (SLP1_ALLOWED.has(ch)) {
      if (stray) { unknown.push(stray); stray = ""; }
      phones.push(ch);
    } else {
      if (!stray) phones.push(UNK);
      stray += ch;
    }
  }
  if (stray) unknown.push(stray);
  return [phones, unknown];
}

function guruFlags(stretch) {
  const guru = new Array(stretch.length).fill(0);
  const vowels = [];
  for (let i = 0; i < stretch.length; i++) if (VOWEL_SET.has(stretch[i])) vowels.push(i);
  for (let idx = 0; idx < vowels.length; idx++) {
    const pos = vowels[idx];
    const end = idx + 1 < vowels.length ? vowels[idx + 1] : stretch.length;
    let consCount = 0, hasMark = false;
    for (let j = pos + 1; j < end; j++) {
      if (CONSONANT_SET.has(stretch[j])) consCount++;
      if (MARK_SET.has(stretch[j])) hasMark = true;
    }
    if (LONG_VOWELS.has(stretch[pos]) || consCount >= 2 || hasMark) guru[pos] = 1;
  }
  return guru;
}

export function encode(text, scheme = "auto") {
  if (typeof text !== "string" || !text.trim()) throw new Error("text must not be empty");
  const resolved = scheme === "auto" ? detectScheme(text) : scheme;
  const normalized = normalizeSurface(text, resolved);
  const reader = resolved === "devanagari" ? devWordPhones
    : resolved === "slp1" ? slp1WordPhones : iastWordPhones;

  const pieces = [], unknown = [];
  for (const piece of normalized.split(PIECE)) {
    if (!piece) continue;
    if (MARKS_TO_TOKEN.has(piece)) {
      pieces.push(MARKS_TO_TOKEN.get(piece));
      continue;
    }
    const [phones, odd] = reader(piece);
    unknown.push(...odd);
    if (phones.length) pieces.push(phones);
  }

  const symbols = [BOS];
  const features = [ZERO_FEATURES];
  const slpParts = [];
  let start = 0;
  while (start < pieces.length) {
    if (typeof pieces[start] === "string") {
      const mark = pieces[start];
      if (symbols[symbols.length - 1] !== mark) {
        symbols.push(mark);
        features.push(ZERO_FEATURES);
        slpParts.push(mark);
      }
      start++;
      continue;
    }
    let end = start;
    while (end < pieces.length && typeof pieces[end] !== "string") end++;
    const stretchWords = pieces.slice(start, end);
    const stretchFlat = stretchWords.flat();
    const gurus = guruFlags(stretchFlat);
    let gIdx = 0;
    for (const word of stretchWords) {
      const prev = symbols[symbols.length - 1];
      if (PHONE_SET.has(prev) || prev === UNK || prev === AVAGRAHA) {
        symbols.push(SP);
        features.push(ZERO_FEATURES);
      }
      let firstPos = -1, lastPos = -1;
      for (let j = 0; j < word.length; j++) {
        if (PHONE_SET.has(word[j])) {
          if (firstPos === -1) firstPos = j;
          lastPos = j;
        }
      }
      for (let j = 0; j < word.length; j++) {
        const sym = word[j];
        const isGuru = gurus[gIdx++];
        const isEdge = (j === firstPos || j === lastPos) ? 1 : 0;
        symbols.push(sym);
        if (PHONE_SET.has(sym)) {
          features.push([...STATIC_FEATURES.get(sym), isGuru, isEdge]);
        } else {
          features.push(ZERO_FEATURES);
        }
      }
      slpParts.push(word.join(""));
    }
    start = end;
  }
  symbols.push(EOS);
  features.push(ZERO_FEATURES);
  if (!symbols.some((s) => PHONE_SET.has(s) || s === UNK)) {
    throw new Error("the text has nothing to analyse");
  }
  const ids = symbols.map((s) => SYMBOL_TO_ID.get(s));
  return { symbols, ids, features, slp1: slpParts.join(" "), unknown };
}

// ---------- Lossless SLP1 -> Devanagari & IAST renderers ----------

const SLP1_TO_DEV_VOWEL_IND = pairs("aAiIuUfFxXeEoO", "अआइईउऊऋॠऌॡएऐओऔ");
const SLP1_TO_DEV_VOWEL_MATRA = pairs("AiIuUfFxXeEoO", "ािीुूृॄॢॣेैोौ");
const SLP1_TO_DEV_CONS = pairs("kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzshL", "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ");
const SLP1_TO_IAST = new Map([
  ["a", "a"], ["A", "ā"], ["i", "i"], ["I", "ī"], ["u", "u"], ["U", "ū"],
  ["f", "ṛ"], ["F", "ṝ"], ["x", "ḷ"], ["X", "ḹ"], ["e", "e"], ["E", "ai"], ["o", "o"], ["O", "au"],
  ["k", "k"], ["K", "kh"], ["g", "g"], ["G", "gh"], ["N", "ṅ"],
  ["c", "c"], ["C", "ch"], ["j", "j"], ["J", "jh"], ["Y", "ñ"],
  ["w", "ṭ"], ["W", "ṭh"], ["q", "ḍ"], ["Q", "ḍh"], ["R", "ṇ"],
  ["t", "t"], ["T", "th"], ["d", "d"], ["D", "dh"], ["n", "n"],
  ["p", "p"], ["P", "ph"], ["b", "b"], ["B", "bh"], ["m", "m"],
  ["y", "y"], ["r", "r"], ["l", "l"], ["v", "v"],
  ["S", "ś"], ["z", "ṣ"], ["s", "s"], ["h", "h"], ["L", "ḻ"],
  ["M", "ṃ"], ["H", "ḥ"], ["~", "m̐"], ["'", "'"], ["|", "|"], ["||", "||"],
]);

export function slp1ToDevanagari(slp1) {
  if (!slp1) return "";
  let out = "";
  let i = 0;
  while (i < slp1.length) {
    const ch = slp1[i];
    if (SLP1_TO_DEV_CONS.has(ch)) {
      out += SLP1_TO_DEV_CONS.get(ch);
      const next = slp1[i + 1];
      if (next === "a") {
        i += 2;
      } else if (next && SLP1_TO_DEV_VOWEL_MATRA.has(next)) {
        out += SLP1_TO_DEV_VOWEL_MATRA.get(next);
        i += 2;
      } else {
        out += VIRAMA;
        i += 1;
      }
    } else if (SLP1_TO_DEV_VOWEL_IND.has(ch)) {
      out += SLP1_TO_DEV_VOWEL_IND.get(ch);
      i += 1;
    } else if (ch === "M") {
      out += ANUSVARA; i += 1;
    } else if (ch === "H") {
      out += "ः"; i += 1;
    } else if (ch === "~") {
      out += CANDRABINDU; i += 1;
    } else if (ch === "'") {
      out += DEV_AVAGRAHA; i += 1;
    } else if (ch === "|" && slp1[i + 1] === "|") {
      out += "॥"; i += 2;
    } else if (ch === "|") {
      out += "।"; i += 1;
    } else {
      out += ch; i += 1;
    }
  }
  return out;
}

export function slp1ToIast(slp1) {
  if (!slp1) return "";
  let out = "";
  for (const ch of slp1) out += SLP1_TO_IAST.get(ch) ?? ch;
  return out;
}

// Human-readable Paninian Siksa profile for the deterministic Sound & Symbolic Lens.
export const STHANA_META = {
  kanthya:   { label: "Kaṇṭhya",   en: "throat / velar",   color: "#9e6b1e" },
  talavya:   { label: "Tālavya",   en: "palate / palatal", color: "#8c2d42" },
  murdhanya: { label: "Mūrdhanya", en: "roof / retroflex", color: "#a43018" },
  dantya:    { label: "Dantya",    en: "teeth / dental",   color: "#275a4b" },
  osthya:    { label: "Oṣṭhya",    en: "lips / labial",    color: "#2e4a73" },
};

export function phonemeProfile(sym) {
  const vec = STATIC_FEATURES.get(sym);
  if (!vec || !PHONE_SET.has(sym)) return null;
  const sthana = FEATURE_NAMES.slice(0, 5).filter((_, idx) => vec[idx]);
  const abhyantara = FEATURE_NAMES.slice(5, 10).filter((_, idx) => vec[5 + idx]);
  const bahya = FEATURE_NAMES.slice(10, 14).filter((_, idx) => vec[10 + idx]);
  const grade = FEATURE_NAMES.slice(14, 18).filter((_, idx) => vec[14 + idx]);
  return {
    symbol: sym,
    deva: slp1ToDevanagari(sym),
    iast: slp1ToIast(sym),
    sthana,
    abhyantara,
    bahya,
    grade,
  };
}
