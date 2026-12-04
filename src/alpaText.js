// Browser port of the Alpa Sanskrit front end (Apache-2.0).
// Source: https://huggingface.co/77ethers/alpa/blob/main/alpa/text.py
// Frontend v2; keep SYMBOLS order in sync with onnx/alpa-v0.2.json.

const SYMBOLS = [
  "<pad>", "<bos>", "<eos>", "<sp>", "<unk>", ",", "?", "!", "|", "||", "<yati>",
  "a", "A", "i", "I", "u", "U", "f", "e", "E", "o", "O",
  "k", "g", "N", "c", "j", "Y", "w", "q", "R", "t", "d", "n",
  "p", "b", "m", "y", "r", "l", "v", "S", "z", "s", "h", "M", "H"
];
const ID = new Map(SYMBOLS.map((symbol, index) => [symbol, index]));
const PHONE_SET = new Set(SYMBOLS.slice(11));
const INDEPENDENT = Object.fromEntries(Array.from("अआइईउऊऋॠऌॡएऐओऔ", (c, i) => [c, Array.from("aAiIuUfFxXeEoO")[i]]));
const SIGNS = Object.fromEntries(Array.from("ािीुूृॄॢॣेैोौ", (c, i) => [c, Array.from("AiIuUfFxXeEoO")[i]]));
const CONSONANTS = Object.fromEntries(Array.from("कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ", (c, i) => [c, Array.from("kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzshl")[i]]));
const NASALS = new Set(["ं", "ँ"]);
const VISARGAS = new Set(["ः", "ᳵ", "ᳶ"]);
const UNPRONOUNCED = new Set(["्", "़", "ऽ", "॑", "॒", "\u200b", "\u200c", "\u200d"]);
const LONG = new Set(["A", "I", "U", "F", "X", "e", "E", "o", "O"]);
const RAW_VOWELS = new Set(["a", "A", "i", "I", "u", "U", "f", "F", "x", "X", "e", "E", "o", "O"]);
const VOWELS = new Set(["a", "A", "i", "I", "u", "U", "f", "e", "E", "o", "O"]);
const CLASS_NASAL = new Map([
  ...Array.from("kKgGN", c => [c, "N"]),
  ...Array.from("cCjJY", c => [c, "Y"]),
  ...Array.from("wWqQR", c => [c, "R"]),
  ...Array.from("tTdDn", c => [c, "n"]),
  ...Array.from("pPbBm", c => [c, "m"])
]);
const PUNCT = new Map([["।","|"],["|","|"],[".","|"],["॥","||"],[",",","],[";",","],["…",","],["–",","],["—",","],["?", "?"],["!","!"]]);
const WRITTEN_AS = { F:["f"], x:["l","f"], X:["l","f"] };
for (const [aspirated, plain] of Array.from("KGCJWQTDPB", (c,i)=>[c,Array.from("kgcjwqtdpb")[i]])) WRITTEN_AS[aspirated] = [plain,"h"];

function wordPhones(word) {
  const phones = [];
  let open = false;
  for (const char of word) {
    if (UNPRONOUNCED.has(char)) {
      if (char === "्") open = false;
      continue;
    }
    if (SIGNS[char]) { phones.push(SIGNS[char]); open = false; continue; }
    if (open) phones.push("a");
    open = false;
    if (CONSONANTS[char]) { phones.push(CONSONANTS[char]); open = true; }
    else if (INDEPENDENT[char]) phones.push(INDEPENDENT[char]);
    else if (NASALS.has(char)) phones.push("M");
    else if (VISARGAS.has(char)) phones.push("H");
    else if (char === "ॐ") phones.push("o","m");
    else if (!/\s/u.test(char)) phones.push("<unk>");
  }
  if (open) phones.push("a");
  return phones;
}

function weigh(phones) {
  const weights = Array(phones.length).fill(0);
  const vowelIndexes = phones.map((p,i)=>RAW_VOWELS.has(p)?i:-1).filter(i=>i>=0);
  vowelIndexes.forEach((index,n)=>{
    const next = vowelIndexes[n+1] ?? phones.length;
    const between = phones.slice(index+1,next);
    const heavy = LONG.has(phones[index]) || between.length >= 2 || between.includes("M") || between.includes("H");
    weights[index] = heavy ? 2 : 1;
  });
  return weights;
}

export function phonemizeSanskrit(input) {
  if (typeof input !== "string" || !input.trim()) throw new Error("Enter Sanskrit text before generating speech.");
  let text = input.normalize("NFC");
  text = text.replace(/([अआइईउऊऋॠऌॡएऐओऔािीुूृॄॢॣेैोौकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ]):/gu, "$1ः");
  text = text.replace(/।।/g,"॥").replace(/\|\|/g,"॥");
  text = text.replace(/\([^)]*\)/g," ");
  text = text.replace(/([।॥])\s*[0-9०-९]+(?:\s*[/.\-]\s*[0-9०-९]+)*(?=[।॥]|$)/gu,"$1");
  text = text.replace(/\s-+\s/g," , ").replace(/-/g,"").replace(/[:()]/g," , ");
  text = text.replace(/[\u0027\u0022\u0060\u00b4\u2018-\u201f\u00ab\u00bb\u2039\u203a]/gu,"");
  text = text.replace(/\s+/g," ").trim();
  const pieces = [];
  for (const token of text.match(/\s+|[।॥|.,;…–—?!]|[^\s।॥|.,;…–—?!]+/gu) || []) {
    if (/^\s+$/u.test(token)) continue;
    if (PUNCT.has(token)) {
      const mark = PUNCT.get(token);
      if (pieces.at(-1) !== mark) pieces.push(mark);
    } else {
      const phones = wordPhones(token);
      if (phones.length) pieces.push(phones);
    }
  }
  // Alpa's anusvara place assimilation is applied within each written word.
  for (let i=0;i<pieces.length;i++) {
    const part=pieces[i];
    if (!Array.isArray(part)) continue;
    for (let j=0;j<part.length;j++) if (part[j]==="M") {
      if (j+1<part.length) part[j]=CLASS_NASAL.get(part[j+1]) || "M";
      else if (i+1===pieces.length || !Array.isArray(pieces[i+1])) part[j]="m";
    }
  }
  const symbols=["<bos>"], weights=[0];
  let cursor=0;
  while(cursor<pieces.length) {
    if (!Array.isArray(pieces[cursor])) {
      const mark=pieces[cursor++];
      if (symbols.at(-1)!==mark) { symbols.push(mark); weights.push(0); }
      continue;
    }
    let end=cursor;
    while(end<pieces.length && Array.isArray(pieces[end])) end++;
    const phrase=pieces.slice(cursor,end).flat();
    const phraseWeights=weigh(phrase);
    let wi=0;
    for (const word of pieces.slice(cursor,end)) {
      if (PHONE_SET.has(symbols.at(-1)) || symbols.at(-1) === "<unk>") {
        symbols.push("<sp>"); weights.push(0);
      }
      for (const phone of word) {
        const weight=phraseWeights[wi++];
        for (const out of (WRITTEN_AS[phone] || [phone])) {
          symbols.push(ID.has(out)?out:"<unk>");
          weights.push(VOWELS.has(out)?weight:0);
        }
      }
    }
    cursor=end;
  }
  symbols.push("<eos>"); weights.push(0);
  if (!symbols.some(s=>SYMBOLS.indexOf(s)>=11)) throw new Error("No pronounceable Sanskrit text was found.");
  return { tokens: symbols.map(s=>ID.get(s) ?? ID.get("<unk>")), weight: weights, symbols };
}
