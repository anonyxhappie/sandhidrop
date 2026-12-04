import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Download, FileText, Headphones, Moon, Play, Radio, RotateCcw, Share2, Sparkles, Sun, Upload, Volume2, WandSparkles, Wifi, WifiOff } from 'lucide-react';
import { modelRuntime } from './modelRuntime';
import { analyzeSanskrit, getDailyChallenge } from './sanskritEngine';
import { phonemizeSanskrit } from './alpaText';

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

  function decode() {
    if (!text.trim()) return;
    setError('');
    const analysis = analyzeSanskrit(text.trim());
    let sounds = [];
    try {
      sounds = phonemizeSanskrit(text.trim()).symbols.filter(symbol => !['<bos>','<eos>','<sp>',',','?','!','|','||','<yati>'].includes(symbol));
    } catch {}
    setResult({
      original: text.trim(),
      split: analysis.parts.join(' · '),
      sounds,
      meaning: analysis.meaning,
      details: analysis.rules,
      mode: analysis.kind
    });
    setShowDetails(false);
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
      <button className="decode-btn" onClick={decode} disabled={!text.trim()}><WandSparkles size={17}/> Unfold this verse <ArrowDown size={16}/></button>
    </section>
    {result && <section className="results" aria-live="polite">
      <div className="section-heading"><div><span className="step-label">02 / THE REVEAL</span><h2>Listen to the sounds</h2></div><span className="preview-tag">{result.mode === 'curated' ? 'REFERENCE ANALYSIS' : result.mode === 'dictionary-candidate' ? 'DICTIONARY CANDIDATE' : 'LIMITED COVERAGE'}</span></div>
      <article className="result-card">
        <div className="meaning-panel"><span className="meaning-label"><BookOpen size={14}/> THE MEANING</span><p>{result.meaning}</p></div>
        <div className="result-meta"><span>ORIGINAL VERSE</span><span className="result-spark"><Sparkles size={14}/></span></div>
        <p className="verse original">{result.original}</p>
        <div className="gold-rule"/>
        <div className="result-meta"><span>SEGMENTATION</span><span className="result-spark">✳</span></div>
        <p className="verse split">{result.split.split(' · ').map((part,i)=><span key={i} style={{'--i':i}}>{i > 0 ? ' · ' : ''}{part}</span>)}</p>
        {result.sounds?.length > 0 && <div className="sound-breakdown"><span className="meaning-label">SOUND-BY-SOUND · ALPA PHONEME TOKENS</span><div className="sound-chips">{result.sounds.map((sound,i)=><span key={i} style={{'--i':i}}>{sound}</span>)}</div></div>}
        <button className="details-toggle" onClick={() => setShowDetails(!showDetails)}>Pāṇinian breakdown <ChevronDown size={15}/></button>
        {showDetails && <ul className="details-copy">{result.details.map((rule,i)=><li key={i}>{rule}</li>)}</ul>}
      </article>
      <div className="action-row">
        <div className="voice-control"><Headphones size={16}/><select value={voice} onChange={e=>setVoice(e.target.value)}><option value="male">Male voice</option><option value="female">Female voice</option></select></div>
        <button className="secondary-btn" onClick={chant}><Volume2 size={16}/> {ttsState==='loading'?'Preparing…':'Speak verse'}</button>
        <button className="secondary-btn share-btn" onClick={shareCard}><Share2 size={16}/> Share card</button>
      </div>
    </section>}
    <section className="models">
      <div className="section-heading"><div><span className="step-label">ON-DEVICE ENGINE</span><h2>Your Sanskrit stays yours.</h2></div><span className="offline-pill"><WifiOff size={13}/> OFFLINE AFTER DOWNLOAD</span></div>
      <p className="models-copy">Alpa v0.2 generates Sanskrit speech locally in your browser. Download the model once; its weights are stored on this device.</p>
      <div className="model-list">
         <ModelRow title="Alpa TTS v0.2" subtitle="On-device Sanskrit speech · male / female" state={ttsState} progress={progress.tts} onLoad={loadTts} />
      </div>
      <p className="model-foot">Speech uses the Alpa v0.2 ONNX graph and a browser-side port of its Sanskrit phonemizer. Sandhi suggestions use local reverse-sandhi rules and an attributed 8,749-entry frequency vocabulary. The Alpa-Sense model is not included: its original artifact reference could not be verified. Full morphology and general English translation remain incomplete. Verse text is processed in this browser; first-time model setup requires a network connection, and browser storage may be evicted.</p>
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
function ModelRow({title,subtitle,state,progress,onLoad}) {
  return <div className="model-row"><div className="model-icon"><AudioLines size={18}/></div><div className="model-info"><strong>{title}</strong><span>{subtitle}</span>{state==='loading'&&<div className="progress"><i style={{width:progress==null?'35%':progress+'%'}}/></div>}</div><div className="model-status">{state==='ready'?<span className="ready"><Check size={13}/> Cached</span>:<button onClick={onLoad}>{state==='loading'?'Loading…':state==='error'?'Retry':'Load model'}</button>}</div></div>;
}
export default App;