import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Download, FileText, Headphones, Moon, Play, Radio, RotateCcw, Share2, Sparkles, Sun, Upload, Volume2, WandSparkles, Wifi, WifiOff } from 'lucide-react';
import { modelAssets, modelRuntime } from './modelRuntime';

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
  const [senseState, setSenseState] = useState('idle');
  const [ttsState, setTtsState] = useState('idle');
  const [progress, setProgress] = useState({ sense: null, tts: null });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState(false);
  const [guess, setGuess] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const fileRef = useRef(null);
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const chars = useMemo(() => text.trim().length, [text]);

  async function loadModel(kind) {
    setError('');
    const setState = kind === 'sense' ? setSenseState : setTtsState;
    setState('loading');
    try {
      const loader = kind === 'sense' ? modelRuntime.loadSense : modelRuntime.loadTts;
      await loader.call(modelRuntime, p => setProgress(v => ({ ...v, [kind]: p })));
      setState('ready');
    } catch (e) { setState('error'); setError(e.message); }
  }
  function decode() {
    if (!text.trim()) return;
    setError('');
    setResult({ original: text.trim(), split: splitPreview(text), meaning: null, details: null, mode: 'preview' });
    if (senseState !== 'ready') setError('This is a typographic preview only. Load Alpa-Sense to enable model decoding; model preprocessing is not yet connected.');
    else modelRuntime.decode(text.trim()).catch(e => setError(e.message));
  }
  async function chant() {
    setError('');
    if (ttsState !== 'ready') { await loadModel('tts'); return; }
    try { await modelRuntime.speak(text, voice); } catch (e) { setError(e.message); }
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
    ctx.fillStyle = '#e8b86b'; ctx.font = '600 26px sans-serif'; ctx.fillText('THE SOUND-BY-SOUND VIEW', 92, 860);
    ctx.fillStyle = '#fff8e9'; ctx.font = '500 46px serif'; wrap(ctx, result?.split || splitPreview(text), 92, 960, 890, 74);
    ctx.fillStyle = '#d6d2d1'; ctx.font = '32px sans-serif'; ctx.fillText('Meaning appears here after Alpa-Sense is connected.', 92, 1450);
    ctx.fillStyle = '#e8b86b'; ctx.font = '26px sans-serif'; ctx.fillText('Decoded with Sandhi Drop  •  Alpa-Sense', 92, 1790);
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
      <div className="section-heading"><div><span className="step-label">02 / THE REVEAL</span><h2>Listen to the sounds</h2></div><span className="preview-tag">PREVIEW</span></div>
      <article className="result-card">
        <div className="result-meta"><span>ORIGINAL VERSE</span><span className="result-spark"><Sparkles size={14}/></span></div>
        <p className="verse original">{result.original}</p>
        <div className="gold-rule"/>
        <div className="result-meta"><span>SOUND-BY-SOUND</span><span className="result-spark">✳</span></div>
        <p className="verse split">{result.split.split(' ').map((part,i)=><span key={i} style={{'--i':i}}>{part}{' '}</span>)}</p>
        <div className="meaning-panel"><span className="meaning-label"><BookOpen size={14}/> THE MEANING</span><p>Meaning will appear here when the Alpa-Sense inference adapter is connected.</p></div>
        <button className="details-toggle" onClick={() => setShowDetails(!showDetails)}>Pāṇinian breakdown <ChevronDown size={15}/></button>
        {showDetails && <p className="details-copy">The full grammatical analysis is intentionally withheld until Alpa-Sense tokenisation and structured output are integrated. This preview does not infer grammatical rules from punctuation.</p>}
      </article>
      <div className="action-row">
        <div className="voice-control"><Headphones size={16}/><select value={voice} onChange={e=>setVoice(e.target.value)}><option value="male">Male voice</option><option value="female">Female voice</option></select></div>
        <button className="secondary-btn" onClick={chant}><Volume2 size={16}/> {ttsState==='loading'?'Loading…':'Chant'}</button>
        <button className="secondary-btn share-btn" onClick={shareCard}><Share2 size={16}/> Share card</button>
      </div>
    </section>}
    <section className="models">
      <div className="section-heading"><div><span className="step-label">ON-DEVICE ENGINE</span><h2>Your Sanskrit stays yours.</h2></div><span className="offline-pill"><WifiOff size={13}/> OFFLINE AFTER DOWNLOAD</span></div>
      <p className="models-copy">Download each small model once. After it is cached, inference can run without a network connection.</p>
      <div className="model-list">
        <ModelRow title="Alpa-Sense" subtitle="Sandhi · meaning · morphology" state={senseState} progress={progress.sense} onLoad={()=>loadModel('sense')} />
        <ModelRow title="Alpa TTS" subtitle="Sanskrit voice · male / female" state={ttsState} progress={progress.tts} onLoad={()=>loadModel('tts')} />
      </div>
      <p className="model-foot">Model weights are fetched from Hugging Face and cached on this device. The model graph is not yet a complete inference pipeline: tokenizer, text reader and output mapping still need to be integrated. No text is sent to a server by this app.</p>
    </section>
    <section className="challenge">
      <div className="challenge-icon">✺</div><div className="challenge-content"><span className="step-label">A LITTLE DAILY PRACTICE</span><h2>Daily challenge</h2><p>Test your sandhi intuition with a verse from the epics.</p>
      <button className="challenge-toggle" onClick={()=>{setChallenge(!challenge);setRevealed(false);setGuess('');}}>{challenge?'Close challenge':'Try today’s challenge'} <ArrowUpRight size={14}/></button>
      {challenge && <div className="challenge-box"><span className="challenge-kicker">TODAY’S VERSE · BHAGAVAD GĪTĀ</span><p className="verse">कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।</p><textarea value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Write your proposed split…" /><button className="secondary-btn" onClick={()=>setRevealed(true)}>Reveal answer</button>{revealed&&<p className="challenge-answer">कर्मणि एव अधिकारः ते · मा फलेषु कदाचन</p>}</div>}
      </div>
    </section>
    <footer><span className="footer-brand">स sandhi drop</span><span>Made for the love of language.</span><a href="https://huggingface.co/77ethers/alpa-sense" target="_blank" rel="noreferrer">Model details ↗</a></footer>
    {error && <div className="toast" role="status"><CircleHelp size={16}/>{error}<button onClick={()=>setError('')}>×</button></div>}
  </main>;
}
function ModelRow({title,subtitle,state,progress,onLoad}) {
  return <div className="model-row"><div className="model-icon"><AudioLines size={18}/></div><div className="model-info"><strong>{title}</strong><span>{subtitle}</span>{state==='loading'&&<div className="progress"><i style={{width:progress==null?'35%':progress+'%'}}/></div>}</div><div className="model-status">{state==='ready'?<span className="ready"><Check size={13}/> Cached</span>:<button onClick={onLoad}>{state==='loading'?'Loading…':state==='error'?'Retry':'Load model'}</button>}</div></div>;
}
export default App;