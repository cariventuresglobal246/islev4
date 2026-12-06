import { SpeechRecognition as GuideRecognition, isMetaSite } from './speechRecognition';
import { useEffect, useRef, useState } from 'react';
import { Mic, Send, Volume2, VolumeX } from 'lucide-react';
import './sprigGuide.css';

const welcome = (plan) => plan
  ? `Hi, I'm Sprig! Let's work on ${plan.title}. Ask me to show a section, explain a step, or find your next mission.`
  : "Hi, I'm Sprig! Choose one of your saved guides below, or create your first one in Ideas.";

export default function SprigGuide({ plan, guides, loading, error, onSelectGuide, onAsk, onOpenGuide, onIdeas, renderSection, onToggleTask, onStartTimer }) {
  const [sectionIndex, setSectionIndex] = useState(0);
  const [view, setView] = useState('overview');
  const [bubble, setBubble] = useState(welcome(plan));
  const [draft, setDraft] = useState('');
  const [lastQuestion, setLastQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognition = useRef(null);
  const utterance = useRef(null);
  const requestId = useRef(0);
  const sections = plan?.guide?.sections || [];
  const section = sections[sectionIndex];

  const stopVoice = () => {
    recognition.current?.abort();
    if (utterance.current) window.speechSynthesis?.cancel();
    utterance.current = null;
  };
  useEffect(() => {
    requestId.current += 1;
    stopVoice();
    setBusy(false); setListening(false); setSpeaking(false);
    setSectionIndex(0); setView('overview'); setBubble(welcome(plan));
    setDraft(''); setLastQuestion(''); setVoiceError('');
    return () => { requestId.current += 1; stopVoice(); };
  }, [plan?.id]); // Keep the conversation when this guide's workspace is saved.

  const present = (index) => {
    stopVoice(); setSpeaking(false);
    if (!sections.length) { setBubble('This guide has no sections yet. Open Guide to review its launch tasks.'); return; }
    const next = Math.max(0, Math.min(index, sections.length - 1));
    setSectionIndex(next); setView('section');
    setBubble(`Let's look at ${sections[next].title.toLowerCase()}. ${sections[next].content || ''}`);
  };
  const showTasks = () => {
    setView('tasks');
    const next = (plan?.tasks || []).find((task) => !task.completed);
    setBubble(next ? `Your next mission is ${next.title}. ${next.description || ''}` : 'All your launch missions are complete. Review your guide and customer feedback to choose your next step.');
  };
  const submit = async (question) => {
    const text = String(question || '').trim();
    if (!text || busy || !plan) return;
    stopVoice(); setSpeaking(false); setDraft(''); setLastQuestion(text); setVoiceError('');
    const clean = text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const requestedSection = sections.findIndex((item) => clean.includes(item.title.toLowerCase()));
    if (/\b(show|present|open|read|go to|walk me through)\b/.test(clean) && requestedSection >= 0) return present(requestedSection);
    if (/^(next|next section|show next section|continue|previous|previous section|go back)[.! ]*$/.test(clean)) return present(view === 'section' ? sectionIndex + (/previous|back/.test(clean) ? -1 : 1) : 0);
    if (/\b(next mission|launch itinerary|show tasks|show missions|what should i do next)\b/.test(clean)) return showTasks();
    if (/^(overview|show overview|summary|show summary)$/.test(clean)) { setView('overview'); setBubble(plan.summary || welcome(plan)); return; }
    if (!section) { setBubble('Choose a guide with implementation sections so I can help with your question.'); return; }
    const id = ++requestId.current;
    setBusy(true);
    try {
      const result = await onAsk(section.title, text);
      if (requestId.current !== id) return;
      setBubble(result?.error || result?.answer || 'I could not get an answer. Please try again.');
    } catch {
      if (requestId.current === id) setBubble('I could not reach your guide assistant. Please try again.');
    } finally { if (requestId.current === id) setBusy(false); }
  };
  const readBubble = () => {
    if (speaking) { stopVoice(); setSpeaking(false); return; }
    const speech = new SpeechSynthesisUtterance(bubble);
    speech.lang = 'en-GB'; speech.rate = 0.95;
    speech.onend = speech.onerror = () => { utterance.current = null; setSpeaking(false); };
    utterance.current = speech; setSpeaking(true); window.speechSynthesis.speak(speech);
  };
  const listen = () => {
    if (listening) { recognition.current?.stop(); return; }
    const Recognition = isMetaSite() ? GuideRecognition : window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    stopVoice(); setSpeaking(false); setVoiceError('');
    const mic = new Recognition(); recognition.current = mic;
    mic.lang = 'en-GB'; mic.interimResults = false; mic.continuous = false;
    mic.onresult = (event) => { const text = event.results[0][0].transcript; setDraft(text); submit(text); };
    mic.onerror = (event) => { if (event.error !== 'aborted') setVoiceError('Microphone unavailable. You can type your question below.'); };
    mic.onend = () => setListening(false);
    try { mic.start(); setListening(true); } catch { setVoiceError('Could not start the microphone. Please type your question.'); }
  };

  return <section className="sprig-guide" aria-label="Sprig income guide">
    <header className="sprig-heading"><div><span>YOUR INCOME COMPANION</span><h3>Grow your next idea with Sprig</h3></div>{plan && <button type="button" onClick={onOpenGuide}>Open full Guide</button>}</header>
    {guides.length > 0 && <label className="sprig-guide-picker">Your guide<select value={plan?.id || ''} onChange={(event) => onSelectGuide(event.target.value)} disabled={loading || busy}><option value="" disabled>Choose a guide</option>{guides.map((guide) => <option key={guide.id} value={guide.id}>{guide.title}</option>)}</select></label>}
    <div className={`sprig-stage ${speaking ? 'is-speaking' : ''}`}>
      <div className="sprig-character"><img src="/characters/sprig-income-guide.png" alt="Sprig, a teal seed mascot with a golden sprout and an idea lightbulb" /><span>Sprig</span></div>
      <div className="sprig-bubble" role="status" aria-live="polite" aria-atomic="true"><span className="sprig-bubble-label">{busy ? 'Sprig is thinking…' : 'Sprig says'}</span><p>{busy ? 'Let me look at your guide and work through that with you…' : bubble}</p>{typeof window !== 'undefined' && 'speechSynthesis' in window && <button type="button" onClick={readBubble} disabled={busy} aria-label={speaking ? 'Stop reading' : 'Read reply aloud'}>{speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}{speaking ? 'Stop' : 'Read aloud'}</button>}</div>
    </div>
    {lastQuestion && <p className="sprig-user-bubble"><strong>You</strong> {lastQuestion}</p>}
    {loading ? <p role="status">Loading your guides…</p> : !plan ? <div className="sprig-empty"><p>{guides.length ? 'Choose a guide to start exploring with Sprig.' : 'Create an income idea first. Sprig will use your saved plan to guide you.'}</p><button type="button" onClick={onIdeas}>Explore ideas</button></div> : <>
      <div className="sprig-shortcuts" aria-label="Ask Sprig to present"><button type="button" disabled={busy} onClick={() => { setView('overview'); setBubble(plan.summary || welcome(plan)); }}>Overview</button><button type="button" disabled={busy} onClick={showTasks}>Next mission</button>{sections.map((item, index) => <button type="button" disabled={busy} key={item.title} aria-pressed={view === 'section' && index === sectionIndex} onClick={() => present(index)}>{item.title}</button>)}</div>
      <form className="sprig-composer" onSubmit={(event) => { event.preventDefault(); submit(draft); }}><label htmlFor="sprig-question">Talk to Sprig{section ? ` about ${section.title.toLowerCase()}` : ''}</label><div><input id="sprig-question" value={draft} maxLength={1000} disabled={busy} onChange={(event) => setDraft(event.target.value)} placeholder='Try “show startup costs” or ask a question' />{(isMetaSite() || window.SpeechRecognition || window.webkitSpeechRecognition) && <button type="button" disabled={busy} aria-label={listening ? 'Stop microphone' : 'Talk to Sprig'} aria-pressed={listening} onClick={listen}><Mic size={18} /></button>}<button type="submit" disabled={busy || !draft.trim()} aria-label="Send to Sprig"><Send size={18} /></button></div><small>{listening ? 'Listening…' : 'Type a question or request a guide section.'}</small></form>
      {view === 'overview' && <article className="sprig-presentation"><span>YOUR GUIDE</span><h3>{plan.title}</h3><p>{plan.summary}</p><button type="button" disabled={!sections.length || busy} onClick={() => present(0)}>Walk me through my guide</button></article>}
      {view === 'section' && section && <article className="sprig-presentation"><span>SECTION {sectionIndex + 1} OF {sections.length}</span><h3>{section.title}</h3><p>{section.content}</p>{section.advice && <><h4>Recommended next steps</h4><p>{section.advice}</p></>}{renderSection(section)}<nav aria-label="Sprig guide sections"><button type="button" disabled={busy || sectionIndex === 0} onClick={() => present(sectionIndex - 1)}>Previous</button><button type="button" disabled={busy || sectionIndex === sections.length - 1} onClick={() => present(sectionIndex + 1)}>Next section</button></nav></article>}
      {view === 'tasks' && <article className="sprig-presentation"><h3>Launch itinerary</h3>{(plan.tasks || []).map((task) => <div className="sprig-mission" key={task.id}><label><input type="checkbox" checked={Boolean(task.completed)} onChange={() => onToggleTask(task)} /><span><strong>{task.title}</strong><p>{task.description}</p></span></label><button type="button" onClick={() => onStartTimer(task)}>{task.timer_started_at ? 'Timer started' : 'Start timer'}</button></div>)}</article>}
    </>}
    {(error || voiceError) && <p role="alert" className="credit-inline-error">{error || voiceError}</p>}
  </section>;
}
