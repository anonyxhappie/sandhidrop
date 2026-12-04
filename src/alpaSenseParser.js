// Incremental CoT parser, Sanskrit grammatical humanizer, and deterministic Sound & Symbolic Lens
// (Paninian Siksa + pinned public-domain Yaska Nirukta & Ekaksara Kosa references).

import { slp1ToDevanagari, slp1ToIast } from "./phonemes.js?v=ac8262ae";

const FIELD_TAGS = ["<type>", "<samasa>", "<morph>", "<literal>", "<sense>", "<alt>", "<low_conf>"];
const FIELD_RE = /<(type|samasa|morph|literal|sense|alt|low_conf)>/g;

export function parseCot(rawText) {
  const result = {
    raw: rawText || "",
    sandhiWords: [],
    words: [],
    phraseSense: "",
  };
  if (!rawText) return result;

  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("<sandhi>")) {
      const body = line.slice("<sandhi>".length).trim();
      result.sandhiWords = body
        .split("+")
        .map((w) => w.trim())
        .filter(Boolean);
    } else if (line.startsWith("<phrase_sense>")) {
      result.phraseSense = line.slice("<phrase_sense>".length).trim();
    } else if (line.startsWith("<word>")) {
      const rest = line.slice("<word>".length).trim();
      const firstTagIdx = rest.search(FIELD_RE);
      const surface = (firstTagIdx === -1 ? rest : rest.slice(0, firstTagIdx)).trim();
      const entry = { surface };
      if (firstTagIdx !== -1) {
        const tail = rest.slice(firstTagIdx);
        const matches = [...tail.matchAll(FIELD_RE)];
        for (let i = 0; i < matches.length; i++) {
          const key = matches[i][1];
          const valStart = matches[i].index + matches[i][0].length;
          const valEnd = i + 1 < matches.length ? matches[i + 1].index : tail.length;
          entry[key] = tail.slice(valStart, valEnd).trim();
        }
      }
      if (surface) result.words.push(entry);
    }
  }
  return result;
}

export function parseMorphFields(morphStr) {
  const out = {};
  if (!morphStr) return out;
  for (const part of morphStr.split("|")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

const LAKARA_NAMES = {
  Lat: "Laṭ · Present",
  Lan: "Laṅ · Imperfect Past",
  Lit: "Liṭ · Perfect Past",
  Lun: "Luṅ · Aorist Past",
  Lut: "Luṭ · Distant Future",
  Lrt: "Lṛṭ · Future",
  Lot: "Loṭ · Imperative",
  VidhiLin: "Vidhi-Liṅ · Optative",
  AshirLin: "Āśīr-Liṅ · Benedictive",
  Lrn: "Lṛṅ · Conditional",
  Let: "Leṭ · Subjunctive",
};

const VIBHAKTI_NAMES = {
  Prathama: "1st · Nominative",
  Dvitiya: "2nd · Accusative",
  Trtiya: "3rd · Instrumental",
  Caturthi: "4th · Dative",
  Panchami: "5th · Ablative",
  Sasthi: "6th · Genitive",
  Saptami: "7th · Locative",
  Sambodhana: "Vocative",
};

const VACANA_NAMES = { Eka: "Singular", Dvi: "Dual", Bahu: "Plural" };
const LINGA_NAMES = { Pum: "Masc.", Stri: "Fem.", Napumsaka: "Neut." };
const PURUSHA_NAMES = { Prathama: "3rd pers.", Madhyama: "2nd pers.", Uttama: "1st pers." };
const SANADI_NAMES = { Ric: "Ṇic · Causative", san: "San · Desiderative", yaN: "Yaṅ · Intensive" };
const PRAYOGA_NAMES = { Kartari: "Active", Karmani: "Passive", Bhave: "Impersonal" };
const GANA_NAMES = {
  Bhvadi: "Cl. 1 Bhvādi", Adadi: "Cl. 2 Adādi", Juhotyadi: "Cl. 3 Juhotyādi",
  Divadi: "Cl. 4 Divādi", Svadi: "Cl. 5 Svādi", Tudadi: "Cl. 6 Tudādi",
  Rudhadi: "Cl. 7 Rudhādi", Tanadi: "Cl. 8 Tanādi", Kryadi: "Cl. 9 Kryādi", Curadi: "Cl. 10 Curādi",
};

export const SEMANTIC_TYPE_INFO = {
  yaugika: {
    label: "Yaugika",
    deva: "यौगिक",
    hint: "Compositional — meaning follows directly from root and affixes",
  },
  yogarudha: {
    label: "Yogarūḍha",
    deva: "योगरूढ",
    hint: "Compositional frame narrowed by classical convention (e.g. mud-born → lotus)",
  },
  rudha: {
    label: "Rūḍha",
    deva: "रूढ",
    hint: "Conventional stem with regular grammatical inflection",
  },
};

export function formatMorphBadges(morphStr) {
  const m = parseMorphFields(morphStr);
  const badges = [];

  if (m.upasarga) {
    const ups = m.upasarga.split("+").filter(Boolean);
    badges.push({
      role: "upasarga",
      label: "Upasarga",
      value: ups.map((u) => `${slp1ToDevanagari(u)}- (${slp1ToIast(u)})`).join(" + "),
    });
  }
  if (m.dhatu) {
    const match = m.dhatu.match(/^([^\s(]+)(?:\(([^)]+)\))?$/);
    const root = match ? match[1] : m.dhatu;
    const gana = match && match[2] ? (GANA_NAMES[match[2]] || match[2]) : "";
    badges.push({
      role: "dhatu",
      label: "Dhātu",
      value: `√${slp1ToDevanagari(root)} (${slp1ToIast(root)})${gana ? " · " + gana : ""}`,
    });
  } else if (m.stem || m.lemma) {
    const st = m.stem || m.lemma;
    badges.push({
      role: "stem",
      label: m.stem ? "Stem" : "Lemma",
      value: `${slp1ToDevanagari(st)} (${slp1ToIast(st)})`,
    });
  }
  if (m.sanadi) {
    const sans = m.sanadi.split("+").map((s) => SANADI_NAMES[s] || s).join(" + ");
    badges.push({ role: "affix", label: "Sanādi", value: sans });
  }
  if (m.pratyaya) {
    badges.push({ role: "affix", label: "Pratyaya", value: `-${slp1ToDevanagari(m.pratyaya)} (${slp1ToIast(m.pratyaya)})` });
  }
  if (m.lakara) {
    badges.push({ role: "grammar", label: "Lakāra", value: LAKARA_NAMES[m.lakara] || m.lakara });
  }
  if (m.vibhakti) {
    const parts = [VIBHAKTI_NAMES[m.vibhakti] || m.vibhakti];
    if (m.linga) parts.push(LINGA_NAMES[m.linga] || m.linga);
    if (m.vacana) parts.push(VACANA_NAMES[m.vacana] || m.vacana);
    badges.push({ role: "grammar", label: "Case", value: parts.join(" · ") });
  } else if (m.purusha || m.vacana || m.prayoga) {
    const parts = [];
    if (m.prayoga) parts.push(PRAYOGA_NAMES[m.prayoga] || m.prayoga);
    if (m.purusha) parts.push(PURUSHA_NAMES[m.purusha] || m.purusha);
    if (m.vacana) parts.push(VACANA_NAMES[m.vacana] || m.vacana);
    if (parts.length) badges.push({ role: "grammar", label: "Person", value: parts.join(" · ") });
  } else if (m.pos && m.pos !== "noun" && m.pos !== "verb") {
    const posNames = { part: "Indeclinable particle", adv: "Adverb", pron: "Pronoun", adj: "Adjective", conj: "Conjunction", num: "Numeral" };
    badges.push({ role: "grammar", label: "Class", value: posNames[m.pos] || m.pos });
  }
  return badges;
}

const SAMASA_NAMES = {
  samasa: "Samāsa",
  tatpurusha: "Tatpuruṣa",
  karmadharaya: "Karmadhāraya",
  bahuvrihi: "Bahuvrīhi",
  dvandva: "Dvandva",
  avyayibhava: "Avyayībhāva",
  upapada: "Upapada",
  dvigu: "Dvigu",
  nanj: "Nañ-tatpuruṣa",
};

export function parseSamasa(samasaStr) {
  if (!samasaStr) return null;
  const m = samasaStr.match(/^(.*?)(?:\s*\[([^\]]+)\])?$/);
  const parts = (m ? m[1] : samasaStr).split("+").map((p) => p.trim()).filter(Boolean);
  const rawKind = m && m[2] ? m[2].trim() : "samasa";
  const kind = SAMASA_NAMES[rawKind.toLowerCase()] || rawKind;
  return { parts, kind };
}

// ---------- Deterministic Sound & Symbolic Lens (zero neural weights, source-cited) ----------
// Public-domain Yaska Nirukta (Lakshman Sarup 1920-27) & Purusottamadeva Ekaksara Kosa entries.

const NIRUKTA_TABLE = {
  Darma: {
    term: "धर्म (dharma)",
    cite: "Yāska, Nirukta & Mahābhārata tradition · √dhṛ (to uphold)",
    note: "From √धृ (dhṛ), 'that which holds together, sustains, and upholds' cosmic and moral order.",
  },
  karman: {
    term: "कर्मन् (karman)",
    cite: "Pāṇini / Nirukta · √kṛ (to act, make)",
    note: "From √कृ (kṛ) + -manin: action as the shaping force of existence.",
  },
  kf: {
    term: "√कृ (kṛ)",
    cite: "Dhātupāṭha 8.10 (Tanādi)",
    note: "Primary root of making, performing, and accomplishing (karoti, karma, adhikāra, saṃskāra).",
  },
  Atman: {
    term: "आत्मन् (ātman)",
    cite: "Yāska, Nirukta 3.15 (Sarup 1920)",
    note: "Derived by Yāska from √at ('to move continually'), √āp ('to pervade'), or as that in which things are grounded — the pervading self.",
  },
  satya: {
    term: "सत्य (satya)",
    cite: "Yāska, Nirukta 3.13 · Bṛhadāraṇyaka Up. 5.5.1",
    note: "Rooted in sat ('that which truly is', present participle of √as) — being aligned with reality itself.",
  },
  agni: {
    term: "अग्नि (agni)",
    cite: "Yāska, Nirukta 7.14 (Sarup 1920)",
    note: "Yāska notes agra-ṇī ('leader forward' at the front of the sacrifice) and aṅga-nī ('moving limbs of flame').",
  },
  deva: {
    term: "देव (deva)",
    cite: "Yāska, Nirukta 7.15 (Sarup 1920)",
    note: "From √dā ('to give'), √dīp ('to shine'), or √dyut ('to illuminate') — a luminous giver of light.",
  },
  paNkaja: {
    term: "पङ्कज (paṅkaja)",
    cite: "Classical Mīmāṃsā & Nyāya textbook exemplar of Yogarūḍha",
    note: "Literally paṅka (mud) + -ja (born from); though many things grow in mud, convention narrows it specifically to the lotus.",
  },
  gam: {
    term: "√गम् (gam)",
    cite: "Dhātupāṭha 1.1137 (Bhvādi)",
    note: "Primary root of motion and attainment — yielding gati (path/state), āgama (tradition), and causative gamayati ('leads/causes to go').",
  },
  kzetra: {
    term: "क्षेत्र (kṣetra)",
    cite: "Yāska, Nirukta 10.14 (Sarup 1920)",
    note: "From √kṣi ('to dwell, abide') or √kṣad ('to protect/share') — fertile ground, sacred field, and metaphorically the embodied field of awareness.",
  },
};

const EKAKSARA_TABLE = {
  a:  { deva: "अ", gloss: "Viṣṇu; negation / primal opening vowel (unobstructed throat sound)", cite: "Puruṣottamadeva, Ekākṣara Kośa" },
  A:  { deva: "आ", gloss: "Limit, toward, remembrance, compassion", cite: "Ekākṣara Kośa" },
  i:  { deva: "इ", gloss: "Kāma / energy of perception (palatal focus)", cite: "Ekākṣara Kośa" },
  u:  { deva: "उ", gloss: "Śiva; calling, compassion, assent", cite: "Ekākṣara Kośa" },
  ka: { deva: "क", gloss: "Prajāpati / Brahmā; head, water, light, bliss", cite: "Ekākṣara Kośa" },
  ga: { deva: "ग", gloss: "Gaṇeśa; song, goer (-ga in compounds)", cite: "Ekākṣara Kośa" },
  ja: { deva: "ज", gloss: "Born from (-ja in compounds like paṅkaja, dvija)", cite: "Ekākṣara Kośa" },
  da: { deva: "द", gloss: "Giver, donor (-da in jalada, varada)", cite: "Ekākṣara Kośa" },
  mA: { deva: "मा", gloss: "Lakṣmī, measure, mother; prohibitive particle 'do not'", cite: "Ekākṣara Kośa" },
  sa: { deva: "स", gloss: "Accompanied by, together with; Śiva / knowledge", cite: "Ekākṣara Kośa" },
  ha: { deva: "ह", gloss: "Sky, breath, Śiva (voiced aspirate exhalation)", cite: "Ekākṣara Kośa" },
};

export function lookupSymbolicReferences(parsed) {
  const nirukta = [];
  const seenN = new Set();
  const candidates = [];
  for (const w of parsed.words || []) {
    const m = parseMorphFields(w.morph || "");
    if (m.dhatu) candidates.push(m.dhatu.split("(")[0]);
    if (m.stem) candidates.push(m.stem);
    if (m.lemma) candidates.push(m.lemma);
    if (w.samasa) {
      for (const p of parseSamasa(w.samasa).parts) candidates.push(p);
    }
  }
  for (const cand of candidates) {
    if (NIRUKTA_TABLE[cand] && !seenN.has(cand)) {
      seenN.add(cand);
      nirukta.push(NIRUKTA_TABLE[cand]);
    }
  }
  const ekaksara = [];
  const seenE = new Set();
  for (const sw of parsed.sandhiWords || []) {
    if (EKAKSARA_TABLE[sw] && !seenE.has(sw)) {
      seenE.add(sw);
      ekaksara.push(EKAKSARA_TABLE[sw]);
    }
  }
  // Also include the opening vowel or key seed syllable if none matched directly.
  if (!ekaksara.length && parsed.sandhiWords?.length) {
    const first = parsed.sandhiWords[0];
    const lead = first.slice(0, 2);
    if (EKAKSARA_TABLE[lead]) ekaksara.push(EKAKSARA_TABLE[lead]);
    else if (EKAKSARA_TABLE[first[0]]) ekaksara.push(EKAKSARA_TABLE[first[0]]);
  }
  return { nirukta, ekaksara };
}
