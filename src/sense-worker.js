// Alpa-Sense v0.3 (41.5M Sense-First Alpa-Transfer: 3x4 Paninian Looped Encoder + Flan-T5-small Decoder) in a Web Worker.
// Downloads the pinned 40.22 MiB INT8 ONNX bundle from Hugging Face (or browser Cache Storage),
// verifies every file's SHA-256, runs lightweight Sandhi Beam-2 on the opening <sandhi> split,
// and streams Sense-First literary English followed by KV-cached Atomic Paninian derivations on 1-thread phone-ready WASM.
//
// Messages in:  {type: "load", localBase?}, {type: "analyze", id, ids, features, maxNewTokens?, sandhiBeam?}, {type: "cancel", id}
// Messages out: {type: "progress", loaded, total}, {type: "ready", threads, source, kept, ms, meta},
//               {type: "token", id, text, tokens, ms}, {type: "done", id, text, tokens, encMs, decMs},
//               {type: "error", stage, message, id?}

import * as ort from "onnxruntime-web/wasm";
ort.env.wasm.numThreads = 1;
const ortAssetBase = new URL(`${import.meta.env.BASE_URL}ort/`, self.location.href);
ort.env.wasm.wasmPaths = {
  mjs: new URL('ort-wasm-simd-threaded.mjs', ortAssetBase).href,
  wasm: new URL('ort-wasm-simd-threaded.wasm', ortAssetBase).href
};

const HF_COMMIT = "5939fefaf0bb4057acee9f0f3a86814d37c7ef5a";
const HF_REPO = `https://huggingface.co/77ethers/alpa-sense/resolve/${HF_COMMIT}/`;
const HF_BASE = HF_REPO + "onnx/v0.3/";
const FILES = {
  encoder:   { name: "encoder_int8.onnx",      bytes: 11541752, sha256: "1398e7bc30ab75c7d1b837e495307133fbc8b7b49eaf04f12fc0bcc204b9577d" },
  decoder:   { name: "decoder_step_int8.onnx", bytes: 30636272, sha256: "4b9ada25b2efbf68b8f80d5d7f4d2d710cb85de7165d9fc6425790b7c7fa2496" },
  meta:      { name: "config.json", localName: "meta.json", base: HF_REPO, bytes: 1913, sha256: "e289e65b3559edd3259277d22e2139556d70adc951e2ff6c9fbcc57c8f8ccb90" },
  tokenizer: { name: "tokenizer.json",         bytes: 144373,   sha256: "1129edfe7c21bded81477675209419d09d61cf6b664cccfe2b6338ff6d6d3b61" },
};
const TOTAL_BYTES = FILES.encoder.bytes + FILES.decoder.bytes + FILES.meta.bytes + FILES.tokenizer.bytes;
const CACHE_NAME = "alpa-sense-v0.3-" + FILES.decoder.sha256.slice(0, 12) + "-" + HF_COMMIT.slice(0, 8);

// ---------- v0.2 SentencePiece + Lossless Atomic CoT Decoder (mirrors bpe.js & Python 1:1) ----------
const SPIECE_SPACE = "\u2581";
const BYTE_TOKEN_RE = /^<0x([0-9A-Fa-f]{2})>$/;
const ATOMIC_TO_MORPH = {
  "<g:1>": ["gana", "Bhvadi"], "<g:2>": ["gana", "Adadi"], "<g:3>": ["gana", "Juhotyadi"],
  "<g:4>": ["gana", "Divadi"], "<g:5>": ["gana", "Svadi"], "<g:6>": ["gana", "Tudadi"],
  "<g:7>": ["gana", "Rudhadi"], "<g:8>": ["gana", "Tanadi"], "<g:9>": ["gana", "Kryadi"],
  "<g:10>": ["gana", "Curadi"],
  "<lak:Lat>": ["lakara", "Lat"], "<lak:Lan>": ["lakara", "Lan"], "<lak:Lit>": ["lakara", "Lit"],
  "<lak:Lun>": ["lakara", "Lun"], "<lak:Lut>": ["lakara", "Lut"], "<lak:Lrt>": ["lakara", "Lrt"],
  "<lak:Lot>": ["lakara", "Lot"], "<lak:VidhiLin>": ["lakara", "VidhiLin"],
  "<lak:AshirLin>": ["lakara", "AshirLin"], "<lak:Lrn>": ["lakara", "Lrn"], "<lak:Let>": ["lakara", "Let"],
  "<vib:1>": ["vibhakti", "Prathama"], "<vib:2>": ["vibhakti", "Dvitiya"],
  "<vib:3>": ["vibhakti", "Trtiya"], "<vib:4>": ["vibhakti", "Caturthi"],
  "<vib:5>": ["vibhakti", "Panchami"], "<vib:6>": ["vibhakti", "Sasthi"],
  "<vib:7>": ["vibhakti", "Saptami"], "<vib:voc>": ["vibhakti", "Sambodhana"],
  "<gen:m>": ["linga", "Pum"], "<gen:f>": ["linga", "Stri"], "<gen:n>": ["linga", "Napumsaka"],
  "<num:1>": ["vacana", "Eka"], "<num:2>": ["vacana", "Dvi"], "<num:3>": ["vacana", "Bahu"],
  "<per:3>": ["purusha", "Prathama"], "<per:2>": ["purusha", "Madhyama"], "<per:1>": ["purusha", "Uttama"],
  "<voice:act>": ["prayoga", "Kartari"], "<voice:pass>": ["prayoga", "Karmani"], "<voice:imp>": ["prayoga", "Bhave"],
  "<san:Ric>": ["sanadi", "Ric"], "<san:san>": ["sanadi", "san"], "<san:yaN>": ["sanadi", "yaN"],
  "<pos:noun>": ["pos", "noun"], "<pos:verb>": ["pos", "verb"], "<pos:adj>": ["pos", "adj"],
  "<pos:adv>": ["pos", "adv"], "<pos:pron>": ["pos", "pron"], "<pos:part>": ["pos", "part"],
  "<pos:conj>": ["pos", "conj"], "<pos:sconj>": ["pos", "sconj"], "<pos:num>": ["pos", "num"],
  "<pos:adp>": ["pos", "adp"], "<pos:intj>": ["pos", "intj"],
  "<ten:pres>": ["tense", "pres"], "<ten:past>": ["tense", "past"],
  "<ten:impf>": ["tense", "impf"], "<ten:fut>": ["tense", "fut"],
  "<mood:ind>": ["mood", "ind"], "<mood:imp>": ["mood", "imp"], "<mood:opt>": ["mood", "opt"],
  "<mood:jus>": ["mood", "jus"], "<mood:sub>": ["mood", "sub"],
  "<mood:prec>": ["mood", "prec"], "<mood:cond>": ["mood", "cond"],
  "<vf:part>": ["vform", "part"], "<vf:conv>": ["vform", "conv"],
  "<vf:gdv>": ["vform", "gdv"], "<vf:inf>": ["vform", "inf"],
};
const ATOMIC_TO_SEMANTIC_TYPE = { "<t:y>": "yaugika", "<t:yr>": "yogarudha", "<t:r>": "rudha" };
const ATOMIC_TO_SAMASA_TYPE = {
  "<sam:gen>": "samasa", "<sam:tp>": "tatpurusha", "<sam:kd>": "karmadharaya",
  "<sam:bv>": "bahuvrihi", "<sam:dv>": "dvandva", "<sam:ab>": "avyayibhava",
  "<sam:up>": "upapada", "<sam:dg>": "dvigu", "<sam:nj>": "nanj",
};
const STRUCTURAL_ATOMIC = [
  "<sandhi>", "<word>", "<samasa>", "<lem>", "<st>", "<dh>", "<up>", "<pr>",
  "<kv>", "<literal>", "<sense>", "<phrase_sense>", "<alt>", "<low_conf>",
];
const ALL_ATOMIC_TOKENS = [
  ...STRUCTURAL_ATOMIC,
  ...Object.keys(ATOMIC_TO_SEMANTIC_TYPE),
  ...Object.keys(ATOMIC_TO_SAMASA_TYPE),
  ...Object.keys(ATOMIC_TO_MORPH),
];
const ATOMIC_TOKEN_SET = new Set(ALL_ATOMIC_TOKENS);
const ATOMIC_SPLIT_RE = new RegExp(
  "(" + ALL_ATOMIC_TOKENS.slice().sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")",
);

function expandAtomicCot(atomicText) {
  const text = (atomicText || "").trim();
  if (!text) return "";
  if (text.includes("<morph>") || text.includes("<type>")) return text;
  const chunks = text.split(ATOMIC_SPLIT_RE);
  let sandhiVal = "";
  const words = [];
  let cur = null;
  let phraseSense = "";

  for (let i = 1; i < chunks.length; i += 2) {
    const tok = chunks[i];
    const val = (chunks[i + 1] || "").trim();
    if (tok === "<sandhi>") sandhiVal = val;
    else if (tok === "<word>") {
      if (cur !== null) words.push(cur);
      cur = { surface: val, type: "", lowConf: false, samasaBody: "", samasaKind: "", morphItems: [], dhatuRoot: "", dhatuGana: "", sanadis: [], literal: "", sense: "", alt: "" };
    } else if (tok === "<phrase_sense>") phraseSense = val;
    else if (cur !== null) {
      if (ATOMIC_TO_SEMANTIC_TYPE[tok]) cur.type = ATOMIC_TO_SEMANTIC_TYPE[tok];
      else if (tok === "<low_conf>") cur.lowConf = true;
      else if (tok === "<samasa>") cur.samasaBody = val;
      else if (ATOMIC_TO_SAMASA_TYPE[tok]) cur.samasaKind = ATOMIC_TO_SAMASA_TYPE[tok];
      else if (tok === "<lem>") cur.morphItems.push(["lemma", val]);
      else if (tok === "<st>") cur.morphItems.push(["stem", val]);
      else if (tok === "<dh>") { cur.dhatuRoot = val; cur.morphItems.push(["__dhatu__", val]); }
      else if (tok === "<up>") cur.morphItems.push(["upasarga", val]);
      else if (tok === "<pr>") cur.morphItems.push(["pratyaya", val]);
      else if (tok === "<kv>") {
        const eq = val.indexOf("=");
        if (eq !== -1) {
          const k = val.slice(0, eq).trim(), v = val.slice(eq + 1).trim();
          if (k === "gana") cur.dhatuGana = v;
          else if (k === "sanadi") cur.sanadis.push(v);
          else cur.morphItems.push([k, v]);
        }
      } else if (ATOMIC_TO_MORPH[tok]) {
        const [k, v] = ATOMIC_TO_MORPH[tok];
        if (k === "gana") cur.dhatuGana = v;
        else if (k === "sanadi") cur.sanadis.push(v);
        else cur.morphItems.push([k, v]);
      } else if (tok === "<literal>") cur.literal = val;
      else if (tok === "<sense>") cur.sense = val;
      else if (tok === "<alt>") cur.alt = val;
    }
  }
  if (cur !== null) words.push(cur);

  const outLines = [];
  if (sandhiVal) outLines.push(`<sandhi> ${sandhiVal}`);
  for (const w of words) {
    const line = [`<word> ${w.surface}`];
    if (w.type) line.push(`<type> ${w.type}`);
    if (w.lowConf) line.push("<low_conf>");
    if (w.samasaBody) {
      let sam = w.samasaBody;
      if (w.samasaKind && !sam.endsWith("]")) sam = `${sam} [${w.samasaKind}]`;
      line.push(`<samasa> ${sam}`);
    }
    const morphParts = [];
    let sanadiEmitted = false;
    for (const [k, v] of w.morphItems) {
      if (k === "__dhatu__") {
        morphParts.push(`dhatu=${w.dhatuGana ? `${w.dhatuRoot}(${w.dhatuGana})` : w.dhatuRoot}`);
        if (w.sanadis.length && !sanadiEmitted) { morphParts.push(`sanadi=${w.sanadis.join("+")}`); sanadiEmitted = true; }
      } else morphParts.push(`${k}=${v}`);
    }
    if (w.sanadis.length && !sanadiEmitted) morphParts.push(`sanadi=${w.sanadis.join("+")}`);
    if (morphParts.length) line.push(`<morph> ${morphParts.join(" | ")}`);
    if (w.literal && w.literal !== w.sense) line.push(`<literal> ${w.literal}`);
    if (w.sense) line.push(`<sense> ${w.sense}`);
    if (w.alt) line.push(`<alt> ${w.alt}`);
    outLines.push(line.join(" "));
  }
  if (phraseSense) outLines.push(`<phrase_sense> ${phraseSense}`);
  return outLines.join("\n");
}

function makeTransferDecoder(tokJson) {
  const idToPiece = tokJson.id_to_piece || [];
  const atomicIds = new Set();
  for (let i = 0; i < idToPiece.length; i++) {
    if (ATOMIC_TOKEN_SET.has(idToPiece[i])) atomicIds.add(i);
  }
  const utf8 = new TextDecoder("utf-8", { fatal: false });
  return {
    decode(ids) {
      const outParts = [];
      const byteBuf = [];
      const flush = () => {
        if (!byteBuf.length) return;
        outParts.push(utf8.decode(new Uint8Array(byteBuf)));
        byteBuf.length = 0;
      };
      for (const id of ids) {
        if (id === 0 || id === 1 || id === 2 || id < 0 || id >= idToPiece.length) continue;
        const piece = idToPiece[id];
        if (atomicIds.has(id)) {
          flush();
          if (outParts.length) {
            const prev = outParts[outParts.length - 1];
            if (!prev.endsWith(" ") && !prev.endsWith("\n")) outParts.push(" ");
          }
          outParts.push(piece, " ");
          continue;
        }
        const bm = BYTE_TOKEN_RE.exec(piece);
        if (bm) { byteBuf.push(parseInt(bm[1], 16)); continue; }
        flush();
        outParts.push(piece.replaceAll(SPIECE_SPACE, " "));
      }
      flush();
      return expandAtomicCot(outParts.join("").replace(/[ \t]+/g, " ").trim());
    },
  };
}

// ---------- Fallback v0.1 ByteLevel BPE Decoder ----------
function makeBpeDecoder(tokJson) {
  const bs = [];
  for (let b = 33; b <= 126; b++) bs.push(b);
  for (let b = 161; b <= 172; b++) bs.push(b);
  for (let b = 174; b <= 255; b++) bs.push(b);
  const cs = bs.slice();
  let n = 0;
  for (let b = 0; b < 256; b++) {
    if (!bs.includes(b)) { bs.push(b); cs.push(256 + n); n++; }
  }
  const charToByte = new Map();
  for (let i = 0; i < bs.length; i++) charToByte.set(String.fromCodePoint(cs[i]), bs[i]);

  const idToToken = new Map();
  const specialIds = new Set();
  const baseSpecials = new Set(["<pad>", "<bos>", "<eos>", "<unk>"]);
  const baseSpecialIds = new Set();
  const vocab = tokJson.model && tokJson.model.vocab ? tokJson.model.vocab : {};
  for (const [tok, id] of Object.entries(vocab)) idToToken.set(id, tok);
  for (const added of tokJson.added_tokens || []) {
    idToToken.set(added.id, added.content);
    specialIds.add(added.id);
    if (baseSpecials.has(added.content)) baseSpecialIds.add(added.id);
  }
  const utf8 = new TextDecoder("utf-8", { fatal: false });
  return {
    decode(ids) {
      let out = "";
      const byteBuf = [];
      const flush = () => {
        if (!byteBuf.length) return;
        out += utf8.decode(new Uint8Array(byteBuf));
        byteBuf.length = 0;
      };
      for (const id of ids) {
        if (baseSpecialIds.has(id)) continue;
        const tok = idToToken.get(id);
        if (tok === undefined) continue;
        if (specialIds.has(id)) {
          flush();
          out += tok;
        } else {
          for (const ch of tok) {
            const b = charToByte.get(ch);
            if (b !== undefined) byteBuf.push(b);
            else { flush(); out += ch; }
          }
        }
      }
      flush();
      return out.trim();
    },
  };
}

function makeDecoder(tokJson) {
  return tokJson && tokJson.format === "alpa-transfer-tokenizer-v1"
    ? makeTransferDecoder(tokJson)
    : makeBpeDecoder(tokJson);
}

let encSession = null;
let decSession = null;
let meta = null;
let decoder = null;
let activeId = 0;

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const verified = async (bytes, expectedSha) => hex(await crypto.subtle.digest("SHA-256", bytes)) === expectedSha;

async function openCache() {
  try {
    const names = await caches.keys();
    await Promise.all(names.filter((nm) => nm.startsWith("alpa-sense-") && nm !== CACHE_NAME).map((nm) => caches.delete(nm)));
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function fetchAsset(baseUrl, spec, cache, loadedBefore, useVerify) {
  const url = useVerify
    ? (spec.base || baseUrl) + spec.name
    : baseUrl + (spec.localName || spec.name);
  if (cache && useVerify) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const bytes = new Uint8Array(await hit.arrayBuffer());
        if (await verified(bytes, spec.sha256)) {
          postMessage({ type: "progress", loaded: loadedBefore + spec.bytes, total: TOTAL_BYTES });
          return { bytes, fromCache: true, kept: true };
        }
        await cache.delete(url);
      }
    } catch { /* fall through */ }
  }
  const resp = await fetch(url, { mode: "cors", credentials: "omit" });
  if (!resp.ok) throw new Error(`${spec.name} answered ${resp.status}`);
  const reader = resp.body.getReader();
  let bytes = new Uint8Array(spec.bytes), loaded = 0, told = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > bytes.length) {
      const next = new Uint8Array(Math.max(bytes.length * 2, loaded + value.length));
      next.set(bytes.subarray(0, loaded));
      bytes = next;
    }
    bytes.set(value, loaded);
    loaded += value.length;
    const now = performance.now();
    if (now - told > 90) {
      told = now;
      postMessage({ type: "progress", loaded: loadedBefore + loaded, total: TOTAL_BYTES });
    }
  }
  bytes = bytes.subarray(0, loaded);
  postMessage({ type: "progress", loaded: loadedBefore + loaded, total: TOTAL_BYTES });
  if (useVerify && !(await verified(bytes, spec.sha256))) {
    throw new Error(`${spec.name} checksum mismatch`);
  }
  let kept = false;
  if (cache && useVerify) {
    kept = await cache.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } }))
      .then(() => true, () => false);
  }
  return { bytes, fromCache: false, kept };
}

async function createSession(bytes, threads) {
  ort.env.wasm.numThreads = threads;
  return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
}

async function load(localBase) {
  const started = performance.now();
  let stage = "download";
  try {
    const baseUrl = localBase || HF_BASE;
    const useVerify = !localBase;
    const cache = useVerify ? await openCache() : null;

    let offset = 0;
    const mRes = await fetchAsset(baseUrl, FILES.meta, cache, offset, useVerify); offset += FILES.meta.bytes;
    const tRes = await fetchAsset(baseUrl, FILES.tokenizer, cache, offset, useVerify); offset += FILES.tokenizer.bytes;
    const eRes = await fetchAsset(baseUrl, FILES.encoder, cache, offset, useVerify); offset += FILES.encoder.bytes;
    const dRes = await fetchAsset(baseUrl, FILES.decoder, cache, offset, useVerify);

    const utf8 = new TextDecoder("utf-8");
    meta = JSON.parse(utf8.decode(mRes.bytes));
    decoder = makeDecoder(JSON.parse(utf8.decode(tRes.bytes)));

    stage = "start";
    // On Alpa-Transfer v0.2 (384-dim Flan-T5 attention), 1-thread WASM SIMD beats multi-thread
    // (66.7 tok/s vs 55.0 tok/s) by avoiding pthread sync barriers and also runs identically on mobile Safari.
    const isV2 = meta.format === "alpa-transfer-onnx-v2";
    let threads = isV2 ? 1 : (self.crossOriginIsolated ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 1)) : 1);
    try {
      encSession = await createSession(eRes.bytes, threads);
      decSession = await createSession(dRes.bytes, threads);
    } catch (err) {
      if (threads === 1) throw err;
      threads = 1;
      encSession = await createSession(eRes.bytes, threads);
      decSession = await createSession(dRes.bytes, threads);
    }
    const source = (eRes.fromCache && dRes.fromCache) ? "cache" : "network";
    const kept = Boolean(eRes.kept && dRes.kept);
    postMessage({ type: "ready", threads, source, kept, ms: performance.now() - started, meta });
  } catch (err) {
    postMessage({ type: "error", stage, message: String(err && err.message || err) });
  }
}

function topKLogProbs(logits, k) {
  let maxVal = -1e30;
  for (let i = 0; i < logits.length; i++) if (logits[i] > maxVal) maxVal = logits[i];
  let sumExp = 0;
  for (let i = 0; i < logits.length; i++) sumExp += Math.exp(logits[i] - maxVal);
  const logZ = maxVal + Math.log(sumExp);
  const top = [];
  for (let i = 0; i < logits.length; i++) {
    const v = logits[i];
    if (top.length < k || v > top[top.length - 1].v) {
      top.push({ id: i, v, lp: v - logZ });
      top.sort((a, b) => b.v - a.v);
      if (top.length > k) top.pop();
    }
  }
  return top;
}

function nextPastFromRes(res, nSlots) {
  const next = {};
  for (let i = 0; i < nSlots; i++) {
    next["past_self_k_" + i] = res["present_self_k_" + i];
    next["past_self_v_" + i] = res["present_self_v_" + i];
  }
  return next;
}

async function analyze({ id, ids, features, maxNewTokens = 512, sandhiBeam = 2, stopAtWord = false }) {
  activeId = id;
  try {
    const c = meta.config;
    const S = Math.min(ids.length, c.max_src_len);
    const flatFeats = new Float32Array(S * c.feature_dim);
    for (let i = 0; i < S; i++) {
      const row = features[i];
      for (let f = 0; f < c.feature_dim; f++) flatFeats[i * c.feature_dim + f] = row[f];
    }

    const t0 = performance.now();
    const encOut = await encSession.run({
      src_ids: new ort.Tensor("int64", BigInt64Array.from(ids.slice(0, S), BigInt), [1, S]),
      src_features: new ort.Tensor("float32", flatFeats, [1, S, c.feature_dim]),
    });
    const encMs = performance.now() - t0;
    if (activeId !== id) return;

    const nDec = meta.n_dec_layers;
    const nSlots = meta.n_self_kv_slots;
    const nHeads = meta.dec_n_heads || c.dec_n_heads || c.n_heads;
    const headDim = meta.dec_head_dim || c.dec_d_kv || Math.floor(c.d_model / nHeads);
    const usesPos = meta.uses_pos_input !== false;

    const feedBase = { src_valid: encOut.src_valid };
    for (let i = 0; i < nDec; i++) {
      feedBase["cross_k_" + i] = encOut["cross_k_" + i];
      feedBase["cross_v_" + i] = encOut["cross_v_" + i];
    }
    const makeEmptyPast = () => {
      const p = {};
      for (let i = 0; i < nSlots; i++) {
        p["past_self_k_" + i] = new ort.Tensor("float32", new Float32Array(0), [1, nHeads, 0, headDim]);
        p["past_self_v_" + i] = new ort.Tensor("float32", new Float32Array(0), [1, nHeads, 0, headDim]);
      }
      return p;
    };

    const runStep = async (tokBig, pos, past) => {
      const feed = Object.assign({
        token_id: new ort.Tensor("int64", BigInt64Array.from([tokBig]), [1, 1]),
      }, feedBase, past);
      if (usesPos) feed.pos = new ort.Tensor("int64", BigInt64Array.from([BigInt(pos)]), [1]);
      return decSession.run(feed);
    };

    const t1 = performance.now();
    let outIds = [];
    let past = makeEmptyPast();
    let tok = BigInt(meta.bos_id);
    let posStart = 0;
    let finished = false;
    let lastEmit = 0;

    // Lightweight Sandhi Beam-2 on the opening <sandhi> line before fast greedy streaming.
    // Stops as soon as EITHER <word> or <phrase_sense> arrives (supporting both v0.2 and Sense-First v0.3).
    const wordTagId = meta.word_tag_id;
    const phraseSenseId = meta.phrase_sense_id;
    if (sandhiBeam > 1 && (typeof wordTagId === "number" || typeof phraseSenseId === "number")) {
      let beams = [{ seq: [], score: 0, past, tok, done: false }];
      const beamCap = Math.min(56, maxNewTokens);
      for (let step = 0; step < beamCap; step++) {
        if (activeId !== id) return;
        let allDone = true;
        const nextBeams = [];
        for (const b of beams) {
          if (b.done) { nextBeams.push(b); continue; }
          allDone = false;
          const res = await runStep(b.tok, step, b.past);
          const nextPast = nextPastFromRes(res, nSlots);
          const top = topKLogProbs(res.logits.data, sandhiBeam);
          for (const cand of top) {
            const isStop = cand.id === meta.eos_id || cand.id === meta.pad_id;
            const hitEnd = (typeof wordTagId === "number" && cand.id === wordTagId)
              || (typeof phraseSenseId === "number" && cand.id === phraseSenseId);
            const nextSeq = isStop ? b.seq : b.seq.concat(cand.id);
            nextBeams.push({
              seq: nextSeq,
              score: b.score + cand.lp,
              past: nextPast,
              tok: BigInt(cand.id),
              done: isStop || hitEnd,
              stopped: isStop,
            });
          }
        }
        nextBeams.sort((a, b) => (b.score / Math.max(1, b.seq.length)) - (a.score / Math.max(1, a.seq.length)));
        beams = nextBeams.slice(0, sandhiBeam);
        if (allDone || beams.every((b) => b.done)) break;
      }
      const win = beams[0];
      outIds = win.seq.slice();
      past = win.past;
      tok = win.tok;
      posStart = outIds.length;
      finished = Boolean(win.stopped);
      if (outIds.length) {
        lastEmit = outIds.length;
        postMessage({ type: "token", id, text: decoder.decode(outIds), tokens: outIds.length, ms: performance.now() - t1 });
      }
    }

    // Fast greedy KV-cached streaming for the remaining Pāṇinian anatomy & English phrase sense.
    // Strictly inside <phrase_sense>, guard against exact 3-token repeats (e.g. epithet stutter on long stotras).
    let inPhraseSense = typeof phraseSenseId === "number" && outIds.length > 0 && outIds[outIds.length - 1] === phraseSenseId;
    const canStopAtWord = Boolean(stopAtWord && meta.sense_first && typeof wordTagId === "number");
    const psToks = [];
    for (let pos = posStart; !finished && pos < maxNewTokens; pos++) {
      if (activeId !== id) return;
      const res = await runStep(tok, pos, past);
      const logits = res.logits.data;
      let banned = null;
      if (inPhraseSense && psToks.length >= 2) {
        const a = psToks[psToks.length - 2], b = psToks[psToks.length - 1];
        for (let k = 0; k + 2 < psToks.length; k++) {
          if (psToks[k] === a && psToks[k + 1] === b) {
            if (!banned) banned = new Set();
            banned.add(psToks[k + 2]);
          }
        }
      }
      let best = 0, bestVal = -1e30;
      for (let j = 0; j < logits.length; j++) {
        if (banned && j > 16 && banned.has(j)) continue;
        if (logits[j] > bestVal) { bestVal = logits[j]; best = j; }
      }
      if (best === meta.eos_id || best === meta.pad_id) break;
      if (canStopAtWord && best === wordTagId && inPhraseSense && psToks.length > 0) break;
      outIds.push(best);
      if (best === phraseSenseId) { inPhraseSense = true; psToks.length = 0; }
      else if (best === wordTagId) { inPhraseSense = false; }
      else if (inPhraseSense) { psToks.push(best); }
      tok = BigInt(best);
      past = nextPastFromRes(res, nSlots);

      // Emit immediately on structural tags or every 3 tokens for silky live streaming.
      const now = performance.now();
      if ((best >= 3 && best <= 16) || outIds.length - lastEmit >= 3 || now - t1 < 350) {
        lastEmit = outIds.length;
        postMessage({ type: "token", id, text: decoder.decode(outIds), tokens: outIds.length, ms: now - t1 });
      }
    }

    if (activeId !== id) return;
    const decMs = performance.now() - t1;
    postMessage({ type: "done", id, text: decoder.decode(outIds), tokens: outIds.length, encMs, decMs });
  } catch (err) {
    postMessage({ type: "error", stage: "analyze", id, message: String(err && err.message || err) });
  }
}

self.onmessage = ({ data }) => {
  if (data.type === "load") load(data.localBase || null);
  else if (data.type === "analyze") analyze(data);
  else if (data.type === "cancel" && activeId === data.id) activeId = 0;
};
