// Local, conservative Sanskrit analysis. Only curated forms are presented as
// verified sandhi analyses; unknown input is never given a fabricated split.
const curated = [
  {
    match: "वक्रतुण्डमहाकायसूर्यकोटिसमप्रभनिर्विघ्नंकुरुमेदेवसर्वकार्येषुसर्वदा",
    parts: ["वक्रतुण्ड", "महाकाय", "सूर्यकोटि", "समप्रभ", "निर्विघ्नम्", "कुरु", "मे", "देव", "सर्वकार्येषु", "सर्वदा"],
    meaning: "O Lord with a curved trunk and a great body, radiant like millions of suns, please remove all obstacles from my undertakings, always.",
    rules: ["The supplied verse is segmented at lexical and compound boundaries. These boundaries are not all external sandhi operations.", "निर्विघ्नम् is analysed as निर् + विघ्नम् (prefix + noun)."]
  },
  {
    match: "सत्यमेवजयतेनानृतंसत्येनपन्थाविततodeवयानः".replace("o","ो"),
    parts: ["सत्यम्", "एव", "जयते", "न", "अनृतम्", "सत्येन", "पन्थाः", "विततः", "देवयानः"],
    meaning: "Truth alone triumphs, not falsehood. By truth the path to the divine is laid out.",
    rules: ["सत्यम् + एव → सत्यमेव: word-boundary resolution; the written anusvāra is retained in the joined form.", "न + अनृतम् → नानृतम्: savarṇadīrgha (अ + अ → आ), Pāṇini 6.1.101.", "विततः + देवयानः → विततो देवयानः: visarga sandhi before a voiced consonant."]
  },
  {
    match: "कर्मण्येवाधिकारस्तेमाफलेषुकदाचन",
    parts: ["कर्मणि", "एव", "अधिकारः", "ते", "मा", "फलेषु", "कदाचन"],
    meaning: "Your right is to action alone, never to its fruits. Do not make the fruits of action your motive.",
    rules: ["कर्मणि + एव → कर्मण्येव: yaṇādeśa (इ → य् before a following vowel), Pāṇini 6.1.77.", "अधिकारः + ते → अधिकारस्ते: visarga is realised as स् before त्."]
  }
];

const challenges = [
  { text: "नानृतम्", answer: "न + अनृतम्", rule: "Savarṇadīrgha: अ + अ → आ (Pāṇini 6.1.101)." },
  { text: "कर्मण्येव", answer: "कर्मणि + एव", rule: "Yaṇādeśa: इ → य् before a following vowel (Pāṇini 6.1.77)." },
  { text: "महोत्सवः", answer: "महा + उत्सवः", rule: "Guṇa sandhi: आ + उ → ओ." },
  { text: "रामोऽस्ति", answer: "रामः + अस्ति", rule: "Visarga sandhi: अः becomes ओ before a voiced vowel; avagraha marks the elided अ." },
  { text: "देवालयः", answer: "देव + आलयः", rule: "Savarṇadīrgha: अ + आ → आ (Pāṇini 6.1.101)." }
];

export function analyzeSanskrit(input) {
  const compact = input.normalize("NFC").replace(/[\s।॥|.,;!?]/gu, "");
  const hit = curated.find(item => item.match === compact);
  if (hit) return { supported: true, parts: hit.parts, meaning: hit.meaning, rules: hit.rules };
  const words = input.trim().split(/\s+/u).filter(Boolean);
  return {
    supported: false,
    parts: words,
    meaning: "A vetted English rendering is not available for this passage yet. The app will not invent a translation.",
    rules: ["This passage is outside the current local reference set. The display preserves the input's existing word boundaries; it does not claim to have resolved sandhi.", "The Alpa-Sense model reference in the original scaffold could not be verified as a publicly downloadable model artifact."]
  };
}

export function getDailyChallenge(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date - start) / 86400000);
  return challenges[day % challenges.length];
}
