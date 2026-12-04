import vocab from './sanskritVocab.js';

// Reverse-sandhi and compound candidate generator. Lexical candidates are
// dictionary-scored, not a substitute for full inflectional/syntactic parsing.
const VI={"अ":"a","आ":"ā","इ":"i","ई":"ī","उ":"u","ऊ":"ū","ऋ":"ṛ","ॠ":"ṝ","ऌ":"ḷ","ॡ":"ḹ","ए":"e","ऐ":"ai","ओ":"o","औ":"au"};
const VD={"ा":"ā","ि":"i","ी":"ī","ु":"u","ू":"ū","ृ":"ṛ","ॄ":"ṝ","ॢ":"ḷ","ॣ":"ḹ","े":"e","ै":"ai","ो":"o","ौ":"au"};
const C={"क":"k","ख":"kh","ग":"g","घ":"gh","ङ":"ṅ","च":"c","छ":"ch","ज":"j","झ":"jh","ञ":"ñ","ट":"ṭ","ठ":"ṭh","ड":"ḍ","ढ":"ḍh","ण":"ṇ","त":"t","थ":"th","द":"d","ध":"dh","न":"n","प":"p","फ":"ph","ब":"b","भ":"bh","म":"m","य":"y","र":"r","ल":"l","व":"v","श":"ś","ष":"ṣ","स":"s","ह":"h"};
const M={"ं":"ṃ","ः":"ḥ","ँ":"m̐"};
const VIRAMA="्";
const IC=Object.fromEntries(Object.entries(C).map(([d,i])=>[i,d]));
const IV=Object.fromEntries(Object.entries(VI).map(([d,i])=>[i,d]));
const IM=Object.fromEntries(Object.entries(M).map(([d,i])=>[i,d]));
const ID=Object.fromEntries(Object.entries(VD).map(([d,i])=>[i,d]));
ID.a="";
const TOKENS=[...Object.entries(IC).map(([i,d])=>[i,d,"c"]),...Object.entries(IV).map(([i,d])=>[i,d,"v"]),...Object.entries(IM).map(([i,d])=>[i,d,"m"]),...Object.entries(ID).map(([i,d])=>[i,d,"v"])].sort((a,b)=>b[0].length-a[0].length);
const CONS=new Set(["k","g","c","j","ṭ","ḍ","t","d","p","b","ṅ","ñ","ṇ","n","m","y","r","l","v","ś","ṣ","s","h"]);
const ASP=new Set(["k","g","c","j","ṭ","ḍ","t","d","p","b"]);

function devToIast(input){
  const t=input.normalize("NFC");let out="",pending=false;
  for(let i=0;i<t.length;i++){
    const ch=t[i];
    if(ch==="ॐ"){if(pending)out+="a";out+="oṃ";pending=false;continue;}
    if(ch===VIRAMA){pending=false;continue;}
    if(VD[ch]){out+=VD[ch];pending=false;continue;}
    if(C[ch]){if(pending)out+="a";out+=C[ch];pending=true;continue;}
    if(VI[ch]){if(pending)out+="a";out+=VI[ch];pending=false;continue;}
    if(M[ch]){if(pending)out+="a";out+=M[ch];pending=false;continue;}
    if(ch==="़")continue;
    if(pending)out+="a";pending=false;out+=ch;
  }
  if(pending)out+="a";
  return out.normalize("NFC");
}
function iastToDev(input){
  const t=input.normalize("NFC");let out="",after=false;
  for(let i=0;i<t.length;){
    const match=TOKENS.find(([tok])=>t.slice(i,i+tok.length).toLowerCase()===tok.toLowerCase());
    if(!match){after=false;out+=t[i++];continue;}
    const [tok,dev,kind]=match;
    if(kind==="c"){if(after)out+=VIRAMA;out+=dev;after=true;}
    else if(kind==="v"){out+=after?(ID[tok.toLowerCase()]??""):(IV[tok.toLowerCase()]??dev);after=false;}
    else {out+=dev;after=false;}
    i+=tok.length;
  }
  if(after)out+=VIRAMA;
  return out.normalize("NFC");
}

const rules=[];
const add=(pattern,left,right,category)=>rules.push({pattern,left,right,category});
for(const [s,l] of [["a","ā"],["i","ī"],["u","ū"],["ṛ","ṝ"]]){
  add(l,s,l,"savarṇa-dīrgha");add(l,s,s,"savarṇa-dīrgha");add(l,l,s,"savarṇa-dīrgha");add(l,l,l,"savarṇa-dīrgha");
}
for(const x of ["i","ī"]){add("e","a",x,"guṇa");add("e","ā",x,"guṇa");}
for(const x of ["u","ū"]){add("o","a",x,"guṇa");add("o","ā",x,"guṇa");}
for(const x of ["ṛ","ṝ"]){add("ar","a",x,"guṇa");add("ar","ā",x,"guṇa");}
add("al","a","ḷ","guṇa");add("al","ā","ḷ","guṇa");
for(const x of ["i","ī"])add("ai","ā",x,"vṛddhi");
for(const x of ["u","ū"])add("au","ā",x,"vṛddhi");
for(const [semi,srcs] of [["y",["i","ī"]],["v",["u","ū"]],["r",["ṛ","ṝ"]],["l",["ḷ"]]])for(const x of srcs)add(semi,x,"","yaṇ");
for(const [surf,restore] of [["ay","e"],["āy","ai"],["av","o"],["āv","au"]])add(surf,restore,"","ayādi");
const voiced={k:"g",kh:"gh",c:"j",ch:"jh","ṭ":"ḍ","ṭh":"ḍh",t:"d",th:"dh",p:"b",ph:"bh"};
for(const [a,b] of Object.entries(voiced))add(b,a,"","voicing assimilation");
const nasal={k:"ṅ",kh:"ṅ",g:"ṅ",gh:"ṅ",c:"ñ",ch:"ñ",j:"ñ",jh:"ñ","ṭ":"ṇ","ṭh":"ṇ","ḍ":"ṇ","ḍh":"ṇ",t:"n",th:"n",d:"n",dh:"n",p:"m",ph:"m",b:"m",bh:"m"};
for(const [stop,n] of Object.entries(nasal))add(n+stop,"m",stop,"nasal assimilation");
add("cch","t","ś","consonant");add("ṭṣ","t","ṣ","consonant");add("ts","t","s","consonant");add("cc","t","c","consonant");add("jj","t","j","consonant");add("d","t","","voicing assimilation");
add("o","aḥ","","visarga");add("ā","āḥ","","visarga");add("o'","aḥ","a","visarga");add("śś","ḥ","ś","visarga");add("ṣṣ","ḥ","ṣ","visarga");add("ss","ḥ","s","visarga");add("ṣṭ","ḥ","ṭ","visarga");add("ṣṭh","ḥ","ṭh","visarga");add("sp","ḥ","p","visarga");add("sph","ḥ","ph","visarga");add("sk","ḥ","k","visarga");add("skh","ḥ","kh","visarga");
rules.sort((a,b)=>b.pattern.length-a.pattern.length);

function generate(word,depth=0){
  if(depth>=3)return [];
  const out=[];
  for(const rule of rules){
    const n=rule.pattern.length;
    for(let pos=1;pos<=word.length-n;pos++){
      if(word.slice(pos,pos+n)!==rule.pattern)continue;
      if(["savarṇa-dīrgha","guṇa","vṛddhi","yaṇ","ayādi"].includes(rule.category)){
        const before=word[pos-1];
        if(!CONS.has(before))continue;
        if(before==="h"&&pos>=2&&ASP.has(word[pos-2]))continue;
        if(!word.slice(pos+n))continue;
      }
      const left=word.slice(0,pos)+rule.left;
      const right=rule.right+word.slice(pos+n);
      if(!left||!right)continue;
      out.push({parts:[left,right],rules:[rule.category]});
      for(const nested of generate(right,depth+1))out.push({parts:[left,...nested.parts],rules:[rule.category,...nested.rules]});
    }
  }
  return out;
}
function score(parts){
  const min=Math.min(...parts.map(p=>p.length));
  const avg=parts.reduce((a,p)=>a+p.length,0)/parts.length;
  let value=min*10+avg*2-parts.length*15,hits=0;
  for(const part of parts){const freq=vocab[part.toLowerCase()]||0;if(freq){hits++;value+=20+Math.log(freq+1)*3;}else value-=10;}
  if(parts.length>=3&&hits<parts.length)value-=50;
  return value;
}
function splitSandhi(word){
  if(word.length<=5)return null;
  const viable=generate(word).filter(c=>c.parts.length===2&&c.parts.every(p=>p.length>=3&&vocab[p.toLowerCase()]));
  if(!viable.length)return null;
  viable.sort((a,b)=>score(b.parts)-score(a.parts));
  return score(viable[0].parts)>score([word])?viable[0]:null;
}
function splitCompound(word){
  if(word.length<7)return null;
  const memo=new Map();
  function walk(offset){
    if(offset===word.length)return {parts:[],score:0};
    if(memo.has(offset))return memo.get(offset);
    let best=null;
    for(let end=offset+3;end<=word.length;end++){
      const part=word.slice(offset,end),freq=vocab[part.toLowerCase()]||0;
      if(!freq)continue;
      const tail=walk(end);if(!tail)continue;
      const parts=[part,...tail.parts];if(parts.length>2)continue;
      const value=20+Math.log(freq+1)*3+tail.score-16;
      if(!best||value>best.score)best={parts,score:value};
    }
    memo.set(offset,best);return best;
  }
  const best=walk(0);
  return best&&best.parts.length===2&&best.parts.every(p=>p.length>=3)?{parts:best.parts,rules:["dictionary compound segmentation"]}:null;
}

const curated=[
 {match:"वक्रतुण्डमहाकायसूर्यकोटिसमप्रभनिर्विघ्नंकुरुमेदेवसर्वकार्येषुसर्वदा",parts:["वक्रतुण्ड","महाकाय","सूर्यकोटि","समप्रभ","निर्विघ्नम्","कुरु","मे","देव","सर्वकार्येषु","सर्वदा"],meaning:"O Lord with a curved trunk and a great body, radiant like millions of suns, please remove all obstacles from my undertakings, always.",rules:["The supplied verse is segmented at lexical and compound boundaries. These boundaries are not all external sandhi operations.","निर्विघ्नम् is analysed as निर् + विघ्नम् (prefix + noun)."]},
 {match:"सत्यमेवजयतेनानृतंसत्येनपन्थाविततोदेवयानः",parts:["सत्यम्","एव","जयते","न","अनृतम्","सत्येन","पन्था","विततः","देवयानः"],meaning:"Truth alone triumphs, not falsehood. By truth the path to the divine is laid out.",rules:["सत्यम् + एव → सत्यमेव: word-boundary resolution; the written anusvāra is retained in the joined form.","न + अनृतम् → नानृतम्: savarṇadīrgha (अ + अ → आ), Pāṇini 6.1.101.","विततः + देवयानः → विततो देवयानः: visarga sandhi before a voiced consonant."]},
 {match:"कर्मण्येवाधिकारस्तेमाफलेषुकदाचन",parts:["कर्मणि","एव","अधिकारः","ते","मा","फलेषु","कदाचन"],meaning:"Your right is to action alone, never to its fruits. Do not make the fruits of action your motive.",rules:["कर्मणि + एव → कर्मण्येव: yaṇādeśa (इ → य् before a following vowel), Pāṇini 6.1.77.","अधिकारः + ते → अधिकारस्ते: visarga is realised as स् before त्."]}
];
const challenges=[
 {text:"नानृतम्",answer:"न + अनृतम्",rule:"Savarṇadīrgha: अ + अ → आ (Pāṇini 6.1.101)."},
 {text:"कर्मण्येव",answer:"कर्मणि + एव",rule:"Yaṇādeśa: इ → य् before a following vowel (Pāṇini 6.1.77)."},
 {text:"महोत्सवः",answer:"महा + उत्सवः",rule:"Guṇa sandhi: आ + उ → ओ."},
 {text:"रामोऽस्ति",answer:"रामः + अस्ति",rule:"Visarga sandhi: अः becomes ओ before a voiced vowel; avagraha marks the elided अ."},
 {text:"देवालयः",answer:"देव + आलयः",rule:"Savarṇadīrgha: अ + आ → आ (Pāṇini 6.1.101)."}
];

export function analyzeSanskrit(input){
  const compact=input.normalize("NFC").replace(/[\s।॥|.,;!?]/gu,"");
  const exact=curated.find(item=>item.match===compact);
  if(exact)return {...exact,supported:true,kind:"curated"};
  const tokens=input.trim().split(/\s+/u).filter(Boolean);
  const output=[],details=[];let splitCount=0;
  for(const token of tokens){
    const match=token.match(/^([।॥|,;!?]*)(.*?)([।॥|,;!?]*)$/u);
    const prefix=match?.[1]||"", surface=match?.[2]||"", suffix=match?.[3]||"";
    if(prefix)output.push(prefix);
    if(!surface){if(suffix)output.push(suffix);continue;}
    const iast=devToIast(surface);
    const candidate=splitSandhi(iast)||splitCompound(iast);
    if(candidate){
      splitCount++;
      const segments=candidate.parts.map(iastToDev);
      if(suffix)segments[segments.length-1]+=suffix;
      output.push(...segments);
      details.push(iastToDev(surface)+" → "+candidate.parts.map(iastToDev).join(" + ")+" ("+[...new Set(candidate.rules)].join(", ")+")");
    }else output.push(surface+suffix);
  }
  if(splitCount)return {supported:true,kind:"dictionary-candidate",parts:output,meaning:"The local engine found dictionary-supported segmentation candidates. The offline frequency lexicon does not contain a complete inflectional grammar or English glosses, so this is a lexical candidate, not a validated sentence translation.",rules:[...new Set(details)].slice(0,8)};
  return {supported:false,kind:"limited",parts:input.trim().split(/\s+/u).filter(Boolean),meaning:"A vetted English rendering is not available for this passage yet. The app will not invent a translation.",rules:["No high-scoring split was found in the local reverse-sandhi rules and 8,749-entry frequency vocabulary.","The current engine is a lexical candidate generator, not a full inflectional or syntactic Pāṇinian analyser."]};
}
export function getDailyChallenge(date=new Date()){
  const start=new Date(date.getFullYear(),0,0);
  const day=Math.floor((date-start)/86400000);
  return challenges[day%challenges.length];
}
