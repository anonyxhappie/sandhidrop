import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Download, FileText, Headphones, Moon, Play, Radio, RotateCcw, Share2, Sparkles, Sun, Upload, Volume2, WandSparkles, Wifi, WifiOff } from 'lucide-react';
import { modelRuntime } from './modelRuntime';
import { analyzeSanskrit, getDailyChallenge } from './sanskritEngine';
import { SenseEngine } from './alpaSenseRuntime';
import { encode as encodeSense, phonemeProfile, slp1ToDevanagari } from './alpaSenseFrontend';
import { parseCot, formatMorphBadges, parseSamasa, lookupSymbolicReferences, SEMANTIC_TYPE_INFO } from './alpaSenseParser';

const samples = [
  { label: 'A familiar invocation', text: 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ। निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥' },
  { label: 'A timeless truth', text: 'सत्यमेव जयते नानृतं सत्येन पन्था विततो देवयानः।' },
  { label: 'A Gita verse', text: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।' }
];
const hasDevanagari = s => /[\u0900-\u097F]/.test(s);
function splitPreview(text) {
  return text.trim().replace(/([ःंँ])/g, '$1 ').replace(/([।॥])/g, ' $1').replace(/\s+/g, ' ').trim();
}
function App() {
  const [text, setText] = useState(samples[0].text);
  const [dark, setDark] = useState(true);
  const [voice, setVoice] = useState('male');
   const [ttsState, setTtsState] = useState('idle');
  const [progress, setProgress] = useState({ tts: null });
  const [senseState, setSenseState] = useState('idle');
  const [senseProgress, setSenseProgress] = useState({ loaded: 0, total: 0 });
  const [senseCacheKept, setSenseCacheKept] = useState(null);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const senseRef = useRef(null);
  const senseLoadRef = useRef(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState(false);
  const [guess, setGuess] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const fileRef = useRef(null);
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const chars = useMemo(() => text.trim().length, [text]);
  const dailyChallenge = useMemo(() => getDailyChallenge(), []);

  function getSenseEngine() {
    if (!senseRef.current) senseRef.current = new SenseEngine();
    return senseRef.current;
  }
  async function loadSense() {
    const engine = getSenseEngine();
    if (engine.state === 'ready') { setSenseState('ready'); return; }
    if (senseLoadRef.current) return senseLoadRef.current;
    setSenseState('loading');
    const promise = new Promise((resolve, reject) => {
      const onProgress = event => setSenseProgress({ loaded: event.detail.loaded, total: event.detail.total });
      const cleanup = () => {
        engine.removeEventListener('progress', onProgress);
        engine.removeEventListener('ready', onReady);
        engine.removeEventListener('error', onError);
      };
      const onReady = event => { cleanup(); setSenseState('ready'); setSenseCacheKept(Boolean(event.detail.kept)); resolve(event.detail); };
      const onError = event => { cleanup(); setSenseState('error'); reject(new Error(event.detail.message || 'Alpa-Sense failed to load')); };
      engine.addEventListener('progress', onProgress);
      engine.addEventListener('ready', onReady, { once: true });
      engine.addEventListener('error', onError, { once: true });
      engine.load();
    });
    senseLoadRef.current = promise;
    try { return await promise; }
    finally { senseLoadRef.current = null; }
  }
  function presentWord(word) {
    return {
      ...word,
      surfaceDev: slp1ToDevanagari(word.surface || ''),
      semanticInfo: SEMANTIC_TYPE_INFO[word.type] || null,
      morphBadges: formatMorphBadges(word.morph || ''),
      samasaInfo: parseSamasa(word.samasa || ''),
      isLowConfidence: word.low_conf === '1' || word.low_conf === 'true'
    };
  }
  async function decode() {
    if (!text.trim() || analysisBusy) return;
    const input = text.trim();
    setError('');
    setAnalysisBusy(true);
    setShowDetails(false);
    const local = analyzeSanskrit(input);
    let encoded;
    try { encoded = encodeSense(input); }
    catch (e) { setError(e.message); setAnalysisBusy(false); return; }
    const sounds = encoded.symbols.map((symbol, index) => {
      const profile = phonemeProfile(symbol);
      return profile ? { ...profile, guru: Boolean(encoded.features[index]?.[18]), wordEdge: Boolean(encoded.features[index]?.[19]) } : null;
    }).filter(Boolean);
    const seenSounds = new Set();
    const soundProfiles = sounds.filter(sound => {
      if (seenSounds.has(sound.symbol)) return false;
      seenSounds.add(sound.symbol);
      return true;
    });
    setResult({
      original: input,
      split: local.parts.join(' · '),
      sounds,
      soundProfiles,
      meaning: 'Loading Alpa-Sense v0.3…',
      details: [],
      words: [],
      references: null,
      mode: 'loading',
      streaming: true
    });
    try {
      await loadSense();
      const engine = getSenseEngine();
      const { promise } = engine.analyze(encoded.ids, encoded.features, {
        maxNewTokens: 512,
        onToken: data => {
          const parsed = parseCot(data.text);
          setResult(previous => previous ? ({
            ...previous,
            meaning: parsed.phraseSense || previous.meaning,
            split: parsed.sandhiWords.length ? parsed.sandhiWords.map(slp1ToDevanagari).join(' · ') : previous.split,
            words: parsed.words.length ? parsed.words.map(presentWord) : previous.words,
            raw: data.text,
            mode: 'alpa-sense-v0.3',
            streaming: true
          }) : previous);
        }
      });
      const done = await promise;
      const parsed = parseCot(done.text);
      const words = parsed.words.map(presentWord);
      const references = lookupSymbolicReferences(parsed);
      const details = [
        'Alpa-Sense v0.3 · ' + done.tokens + ' generated tokens · ' + Math.round(done.decMs) + ' ms decoder time.'
      ];
      if (encoded.unknown.length) details.push('Unrecognized input symbols: ' + encoded.unknown.join(', '));
      if (words.some(word => word.isLowConfidence)) details.push('One or more word analyses are marked low-confidence; review those entries.');
      setResult({
        original: input,
        split: parsed.sandhiWords.length ? parsed.sandhiWords.map(slp1ToDevanagari).join(' · ') : local.parts.join(' · '),
        sounds,
        soundProfiles,
        meaning: parsed.phraseSense || local.meaning,
        details,
        words,
        references,
        mode: 'alpa-sense-v0.3',
        streaming: false,
        raw: done.text
      });
      setSenseState('ready');
    } catch (e) {
      setResult({
        original: input,
        split: local.parts.join(' · '),
        sounds,
        soundProfiles,
        meaning: local.meaning,
        details: [...local.rules, 'Alpa-Sense fallback: ' + e.message],
        words: [],
        references: null,
        mode: 'local-fallback',
        streaming: false
      });
      setSenseState('error');
      setError('Alpa-Sense could not run. Showing local dictionary candidates instead. ' + e.message);
    } finally {
      setAnalysisBusy(false);
    }
  }
  async function loadTts() {
    setError('');
    setTtsState('loading');
    try {
      await modelRuntime.loadTts(p => setProgress(v => ({ ...v, tts: p })));
      setTtsState('ready');
    } catch (e) {
      setTtsState('error');
      setError(e.message);
    }
  }
  async function chant() {
    if (!text.trim()) { await loadTts(); return; }
    setError('');
    setTtsState('loading');
    try {
      await modelRuntime.speak(text.trim(), voice, p => setProgress(v => ({ ...v, tts: p })));
      setTtsState('ready');
    } catch (e) {
      setTtsState('error');
      setError(e.message);
    }
  }
  function onDrop(e) {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) { const reader = new FileReader(); reader.onload = () => setText(String(reader.result || '')); reader.readAsText(f); }
    else if (e.dataTransfer.getData('text')) setText(e.dataTransfer.getData('text'));
  }
  async function shareCard() {
    const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 1080, 1920); g.addColorStop(0, '#171b39'); g.addColorStop(1, '#432c36');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = '#e8b86b'; ctx.font = '600 28px sans-serif'; ctx.fillText('S A N D H I   D R O P', 92, 150);
    ctx.fillStyle = '#fff8e9'; ctx.font = '500 64px serif'; wrap(ctx, result?.original || text, 92, 330, 890, 92);
    ctx.strokeStyle = '#d9a85d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(92, 780); ctx.lineTo(988, 780); ctx.stroke();
    ctx.fillStyle = '#e8b86b'; ctx.font = '600 26px sans-serif'; ctx.fillText('THE SEGMENTED READING', 92, 860);
    ctx.fillStyle = '#fff8e9'; ctx.font = '500 46px serif'; wrap(ctx, result?.split || splitPreview(text), 92, 960, 890, 74);
    ctx.fillStyle = '#d6d2d1'; ctx.font = '32px sans-serif'; wrap(ctx, result?.meaning || 'Explore Sanskrit with Sandhi Drop', 92, 1450, 890, 48);
    ctx.fillStyle = '#e8b86b'; ctx.font = '26px sans-serif'; ctx.fillText('Explored with Sandhi Drop', 92, 1790);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], 'sandhi-drop-card.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Sandhi Drop' });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); URL.revokeObjectURL(a.href); }
  }
  function wrap(ctx, value, x, y, maxWidth, lineHeight) {
    const words = String(value).split(/\s+/); let line = '';
    for (const word of words) { const test = line ? line + ' ' + word : word; if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, x, y); line = word; y += lineHeight; } else line = test; }
    ctx.fillText(line, x, y);
  }

  return <main className={dark ? 'app dark' : 'app light'}>
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">स</span><span>sandhi<span className="brand-light">drop</span></span></a>
      <div className="top-actions"><span className="privacy"><span className="live-dot" /> PRIVATE BY DESIGN</span><button className="icon-btn" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button></div>
    </header>
    <section className="hero">
      <div className="eyebrow"><Sparkles size={14}/> THE ART OF UNFOLDING SANSKRIT</div>
      <h1>Every sound has<br/><em>a story.</em></h1>
      <p className="hero-copy">Drop a verse. Discover the meaning hidden between its sounds.</p>
      <div className="trust-row"><span><Wifi size={14}/> Runs on your device</span><span className="dot-sep">·</span><span><BookOpen size={14}/> Rooted in Sanskrit</span></div>
    </section>
    <section className="workspace">
      <div className="section-heading"><div><span className="step-label">01 / YOUR VERSE</span><h2>Begin with a verse</h2></div><button className="text-btn" onClick={() => setText('')}>Clear <RotateCcw size={13}/></button></div>
      <div className="input-card" onDragOver={e => e.preventDefault()} onDrop={onDrop}>
        <div className="input-top"><span className="script-pill">{hasDevanagari(text) ? 'देवनागरी DETECTED' : 'PASTE SANSKRIT HERE'}</span><span className="char-count">{chars} characters</span></div>
        <textarea value={text} onChange={e => setText(e.target.value)} placeholder="अत्र श्लोकं लिखतु अथवा पातयतु…" spellCheck="false" />
        <div className="input-bottom"><span><Upload size={14}/> Paste or drop a text file</span><button onClick={() => fileRef.current?.click()}>Browse file <ArrowUpRight size={14}/></button><input ref={fileRef} type="file" accept=".txt,.md,text/plain" hidden onChange={e => { const f=e.target.files?.[0]; if(f){const r=new FileReader();r.onload=()=>setText(String(r.result||''));r.readAsText(f);}}}/></div>
      </div>
      <div className="samples"><span>TRY A VERSE</span>{samples.map(s => <button key={s.label} onClick={() => setText(s.text)}>{s.label}</button>)}</div>
      <button className="decode-btn" onClick={decode} disabled={!text.trim() || analysisBusy}><WandSparkles size={17}/> {analysisBusy ? 'Analysing with Alpa-Sense…' : 'Unfold this verse'} <ArrowDown size={16}/></button>
    </section>
    {result && <section className="results" aria-live="polite">
      <div className="section-heading"><div><span className="step-label">02 / THE REVEAL</span><h2>Listen to the sounds</h2></div><span className="preview-tag">{result.mode === 'alpa-sense-v0.3' ? 'ALPA-SENSE v0.3' : result.mode === 'loading' ? 'RUNNING ALPA-SENSE' : result.mode === 'local-fallback' ? 'LOCAL FALLBACK' : 'LIMITED COVERAGE'}</span></div>
      <article className="result-card">
        <div className="meaning-panel"><span className="meaning-label"><BookOpen size={14}/> THE MEANING</span><p>{result.meaning}</p></div>
        <div className="result-meta"><span>ORIGINAL VERSE</span><span className="result-spark"><Sparkles size={14}/></span></div>
        <p className="verse original">{result.original}</p>
        <div className="gold-rule"/>
        <div className="result-meta"><span>SEGMENTATION</span><span className="result-spark">✳</span></div>
        <p className="verse split">{result.split.split(' · ').map((part,i)=><span key={i} style={{'--i':i}}>{i > 0 ? ' · ' : ''}{part}</span>)}</p>
        {result.sounds?.length > 0 && <div className="sound-breakdown"><span className="meaning-label">SOUND-BY-SOUND · ALPA PHONEME TOKENS</span><div className="sound-chips">{result.sounds.map((sound,i)=><span key={i} style={{'--i':i}}><b>{sound.deva}</b><small>{sound.iast}{sound.guru ? ' · guru' : ''}</small></span>)}</div></div>}
        {result.words?.length > 0 && <div className="word-breakdown"><span className="meaning-label">WORD-BY-WORD · MORPHOLOGY & SENSE</span>{result.words.map((word,i)=><div className="word-analysis-card" key={i}><div className="word-analysis-heading"><strong>{word.surfaceDev}</strong>{word.semanticInfo && <span>{word.semanticInfo.deva} · {word.semanticInfo.label}</span>}{word.isLowConfidence && <em>Review</em>}</div>{word.sense && <p>{word.sense}</p>}{word.literal && <small className="word-literal">Literal: {word.literal}</small>}{word.alt && <small className="word-alt">Alternative: {word.alt}</small>}{word.samasaInfo && <p className="word-meta">Samāsa · {word.samasaInfo.parts.map(slp1ToDevanagari).join(' + ')} · {word.samasaInfo.kind}</p>}{word.morphBadges?.length > 0 && <div className="morph-badges">{word.morphBadges.map((b,j)=><span key={j}>{b.label}: {b.value}</span>)}</div>}</div>)}</div>}
        <button className="details-toggle" onClick={() => setShowDetails(!showDetails)}>Pāṇinian sound features & references <ChevronDown size={15}/></button>
        {showDetails && <div className="analysis-details">
          {result.soundProfiles?.length > 0 && <div className="sound-profile-list"><span className="meaning-label">ARTICULATORY FEATURES</span>{result.soundProfiles.map((p,i)=><div className="sound-profile" key={i}><strong>{p.deva}</strong><small>{p.iast}</small>{p.sthana.length > 0 && <span>Sthāna · {p.sthana.join(', ')}</span>}{p.abhyantara.length > 0 && <span>Abhyantara · {p.abhyantara.join(', ')}</span>}{p.bahya.length > 0 && <span>Bāhya · {p.bahya.join(', ')}</span>}{p.grade.length > 0 && <span>Vowel grade · {p.grade.join(', ')}</span>}</div>)}</div>}
          {result.references?.nirukta?.length > 0 && <div className="reference-block"><strong>Nirukta references</strong>{result.references.nirukta.map((ref,i)=><div key={i}><b>{ref.term}</b><p>{ref.note}</p><small>{ref.cite}</small></div>)}</div>}
          {result.references?.ekaksara?.length > 0 && <div className="reference-block"><strong>Ekākṣara references</strong>{result.references.ekaksara.map((ref,i)=><div key={i}><b>{ref.term}</b><p>{ref.note}</p><small>{ref.cite}</small></div>)}</div>}
          <ul className="details-copy">{result.details.map((rule,i)=><li key={i}>{rule}</li>)}</ul>
        </div>}
      </article>
      <div className="action-row">
        <div className="voice-control"><Headphones size={16}/><select value={voice} onChange={e=>setVoice(e.target.value)}><option value="male">Male voice</option><option value="female">Female voice</option></select></div>
        <button className="secondary-btn" onClick={chant}><Volume2 size={16}/> {ttsState==='loading'?'Preparing…':'Speak verse'}</button>
        <button className="secondary-btn share-btn" onClick={shareCard}><Share2 size={16}/> Share card</button>
      </div>
    </section>}
    <section className="models">
      <div className="section-heading"><div><span className="step-label">ON-DEVICE ENGINE</span><h2>Your Sanskrit stays yours.</h2></div><span className="offline-pill"><WifiOff size={13}/> OFFLINE AFTER DOWNLOAD</span></div>
      <p className="models-copy">Alpa-Sense performs sense-first Sanskrit analysis locally. Alpa TTS generates Sanskrit speech. Each model is downloaded once and cached on this device.</p>
      <div className="model-list">
         <ModelRow title="Alpa-Sense v0.3" subtitle="Pāṇinian sandhi · word morphology · English sense" state={senseState} progress={senseProgress.total ? Math.round(100 * senseProgress.loaded / senseProgress.total) : null} cached={senseCacheKept} onLoad={() => loadSense().catch(e => setError(e.message))} />
         <ModelRow title="Alpa TTS v0.2" subtitle="On-device Sanskrit speech · male / female" state={ttsState} progress={progress.tts} onLoad={loadTts} />
      </div>
      <p className="model-foot">Alpa-Sense v0.3 runs its 40.22 MiB INT8 encoder/decoder in a local Web Worker, verifies model-file SHA-256 hashes, and caches the weights in browser storage. Its 62-symbol Sanskrit frontend encodes 20 phonetic and prosodic features per token. Alpa TTS v0.2 uses a separate 24 kHz ONNX speech model. Verse text stays in this browser; first-time downloads require a network connection, and browser storage may be evicted.</p>
      {senseState === 'ready' && senseCacheKept === false && <p className="storage-warning">Alpa-Sense loaded for this session, but browser storage could not retain both model graphs. Keep a network connection for the next load.</p>}
    </section>
    <section className="challenge">
      <div className="challenge-icon">✺</div><div className="challenge-content"><span className="step-label">A LITTLE DAILY PRACTICE</span><h2>Daily challenge</h2><p>One focused sandhi exercise, rotating by calendar day.</p>
      <button className="challenge-toggle" onClick={()=>{setChallenge(!challenge);setRevealed(false);setGuess('');}}>{challenge?'Close challenge':'Try today’s challenge'} <ArrowUpRight size={14}/></button>
      {challenge && <div className="challenge-box"><span className="challenge-kicker">TODAY’S SANDHI · DAILY PRACTICE</span><p className="verse">{dailyChallenge.text}</p><textarea value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Write your proposed split…" /><button className="secondary-btn" onClick={()=>setRevealed(true)}>Reveal answer</button>{revealed&&<div className="challenge-answer"><p>{dailyChallenge.answer}</p><small>{dailyChallenge.rule}</small></div>}</div>}
      </div>
    </section>
    <footer><span className="footer-brand">स sandhi drop</span><span>Made for the love of language.</span><a href="https://huggingface.co/77ethers/alpa" target="_blank" rel="noreferrer">Alpa model details ↗</a></footer>
    {error && <div className="toast" role="status"><CircleHelp size={16}/>{error}<button onClick={()=>setError('')}>×</button></div>}
  </main>;
}
function ModelRow({title,subtitle,state,progress,cached,onLoad}) {
  return <div className="model-row"><div className="model-icon"><AudioLines size={18}/></div><div className="model-info"><strong>{title}</strong><span>{subtitle}</span>{state==='loading'&&<div className="progress"><i style={{width:progress==null?'35%':progress+'%'}}/></div>}</div><div className="model-status">{state==='ready'?<span className="ready"><Check size={13}/> {cached===false?'Session only':cached===true?'Cached':'Loaded'}</span>:<button onClick={onLoad}>{state==='loading'?'Loading…':state==='error'?'Retry':'Load model'}</button>}</div></div>;
}
export default App;