import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Clipboard, Clock3, Gift, HelpCircle, KeyRound, LoaderCircle, LogIn, MapPin, QrCode, RefreshCw, ShieldCheck, Trophy, X } from 'lucide-react';
import QRCode from 'react-qr-code';
import RewardClaimApprover from './RewardClaimApprover';
import { operatorRequest } from './lib/approvalAccess';
import { getApproverSupabase } from './lib/approverSupabaseClient';
import { entitySupabase } from './lib/entitySupabaseClient';
import './approvalPortal.css';

export default function ApprovalPortal() {
  const [actor, setActor] = useState(null);
  const [sessionError, setSessionError] = useState('');
  const [activeTab, setActiveTab] = useState('rewards');
  const [showHelp, setShowHelp] = useState(false);
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [selectedChallengeId, setSelectedChallengeId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [timeLeft, setTimeLeft] = useState(0);
  const [generatedCode, setGeneratedCode] = useState('');
  const [generatedFor, setGeneratedFor] = useState('');
  const [error, setError] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const activeChallenge = useMemo(() => challenges.find((challenge) => challenge.id === selectedChallengeId), [challenges, selectedChallengeId]);
  const tasks = useMemo(() => Array.isArray(activeChallenge?.tasks) ? activeChallenge.tasks : [], [activeChallenge]);
  const activeTask = tasks.find((task) => String(task.id || task.title) === selectedTaskId);
  const singlePass = activeTask?.completion_mode === 'single_qr' || activeTask?.requires_second_pass === false;
  const taskQr = activeTask?.qr_payload || activeTask?.qrPayload || activeChallenge?.qr_payload;

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError('');
    const load = async () => {
      try {
        const profile = await operatorRequest('/session');
        if (!active) return;
        setActor(profile); setSessionError('');
        if (!profile.requires_password_change && profile.can_challenges) {
          try { const data = await operatorRequest('/challenges'); if (active) setChallenges(data.data || []); }
          catch (nextError) { if (active) setLoadError(nextError.message); }
        } else setChallenges([]);
      } catch (nextError) { if (active) { setActor(null); setChallenges([]); setSessionError(nextError.message); } }
      finally { if (active) setLoading(false); }
    };
    load();
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = window.setInterval(() => setTimeLeft((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [timeLeft]);

  const handleGenerate = async (event) => {
    event.preventDefault();
    if (generating || timeLeft > 0 || singlePass) return;
    if (!selectedChallengeId || !selectedTaskId || !actor?.can_challenges || actor.requires_password_change) {
      setError('Complete the required fields.'); return;
    }
    setGenerating(true); setError(''); setDebugInfo(null); setGeneratedCode(''); setCopied(false);
    try {
      const data = await operatorRequest('/challenge-code', { method: 'POST', body: {
        challenge_id: selectedChallengeId, task_id: selectedTaskId,
      } });
      if (!data.code) throw new Error('No verification code returned. Try again.');
      setGeneratedCode(data.code); setGeneratedFor(activeTask?.title || 'Selected task'); setTimeLeft(600);
    } catch (nextError) {
      setError(nextError.response?.data?.error || nextError.message || 'Unable to generate a code.');
      setDebugInfo({ status: nextError.response?.status, data: nextError.response?.data });
    } finally { setGenerating(false); }
  };
  const tabKey = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'rewards' : event.key === 'End' ? 'challenges' : activeTab === 'rewards' ? 'challenges' : 'rewards';
    setActiveTab(next); document.getElementById(`approval-tab-${next}`)?.focus();
  };
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(String(generatedCode)); setCopied(true); }
    catch { setError('Copy unavailable. Select the code to copy it.'); }
  };
  const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const useOperatorSession = async () => {
    await getApproverSupabase().auth.signOut({ scope:'local' });
    setActor(null);setChallenges([]);setGeneratedCode('');setTimeLeft(0);setReload(value=>value+1);
  };

  return <div className="approver-desk" data-brand-surface="approver-desk">
    <header className="approver-nav">
      <a className="approver-brand" href="/chat" aria-label="ISLE home"><span className="approver-brand-mark"><img src="/isle-ai-logo.png" alt="ISLE logo" /></span><span>ISLE <small>Approval desk</small></span></a>
      <nav className="approver-tabs" role="tablist" aria-label="Approval workflows">
        {[['rewards', 'Rewards', Gift], ['challenges', 'Challenges', Trophy]].map(([id, label, Icon]) => <button key={id} type="button" id={`approval-tab-${id}`} role="tab" aria-selected={activeTab === id} aria-controls={`approval-panel-${id}`} tabIndex={activeTab === id ? 0 : -1} onKeyDown={tabKey} onClick={() => setActiveTab(id)}><Icon size={18} aria-hidden="true" /><span>{label}</span></button>)}
      </nav>
      <div className="approver-nav-actions">
        <button className="approver-icon-button" type="button" aria-label={showHelp ? 'Hide approval help' : 'Show approval help'} title="Help" aria-expanded={showHelp} aria-controls="approval-help" onClick={() => setShowHelp(!showHelp)}>{showHelp ? <X size={19} aria-hidden="true" /> : <HelpCircle size={19} aria-hidden="true" />}</button>
        <a className="approver-operator-link" href="/approver-login" aria-label="Approver sign in"><LogIn size={18} aria-hidden="true" /><span>Staff login</span></a>
      </div>
    </header>

    <main className="approver-main">
      <div className="approver-page-heading"><div><p className="approver-eyebrow">PARTNER WORKSPACE</p><h1>Approvals</h1></div><a className="approver-back" href="/chat"><ArrowLeft size={16} aria-hidden="true" /> Back to ISLE</a></div>
      <div className="approver-session-bar" role="status">{loading ? 'Checking sign-in…' : !actor ? <><span>{sessionError || 'Sign in to start approving.'}</span><a href="/approver-login">Sign in</a><a href="/entities-login">Operator login</a></> : <><ShieldCheck size={18}/><span>{actor.display_name} · {actor.kind === 'owner' ? 'Operator' : 'Approver'}</span>{actor.requires_password_change && <a href="/approver-login">Change temporary password</a>}<button type="button" onClick={async () => { if (actor.kind === 'owner') await entitySupabase.auth.signOut({ scope:'local' }); else await getApproverSupabase().auth.signOut({ scope:'local' }); setActor(null);setChallenges([]);setGeneratedCode('');setTimeLeft(0); }}>Sign out</button></>}</div>
      {!loading && actor?.kind !== 'owner' && <button type="button" className="approver-back" onClick={useOperatorSession}>Use operator session</button>}
      {showHelp && <aside className="approver-help" id="approval-help"><ShieldCheck size={20} aria-hidden="true" /><div><strong>Before you approve</strong><p>Rewards: use your assigned staff login or operator account. The member enables card approval in their wallet; scan their card or enter the 10-minute backup code.</p><p>Challenges: select a task belonging to your operator. Approvals use your verified account, not a typed name. QR-only tasks do not need a second-pass code.</p><small>Photos stay in this browser. Only eligible rewards for your business can be redeemed.</small></div></aside>}

      {actor && !actor.requires_password_change && <>

      <section className="approver-workspace" id="approval-panel-rewards" role="tabpanel" aria-labelledby="approval-tab-rewards" hidden={activeTab !== 'rewards'}>
        <div className="approver-section-heading"><span className="approver-section-icon"><Gift size={24} aria-hidden="true" /></span><div><h2>Reward approvals</h2><p>Scan a card or use a backup code.</p></div><span className="approver-secure-badge"><ShieldCheck size={14} aria-hidden="true" /> Secure</span></div>
        {actor.can_rewards ? <RewardClaimApprover compact active={activeTab === 'rewards'} /> : <p>Reward approvals are not assigned to your account.</p>}
      </section>

      <section className="approver-workspace" id="approval-panel-challenges" role="tabpanel" aria-labelledby="approval-tab-challenges" hidden={activeTab !== 'challenges'}>
        <div className="approver-section-heading"><span className="approver-section-icon"><Trophy size={24} aria-hidden="true" /></span><div><h2>Challenge verification</h2><p>Select a challenge and task.</p></div><button type="button" className="approver-icon-button" aria-label="Refresh challenges" title="Refresh challenges" disabled={loading} onClick={() => setReload((value) => value + 1)}><RefreshCw size={18} className={loading ? 'approver-spin' : ''} aria-hidden="true" /></button></div>
        {loadError && <p className="approver-error" role="alert">{loadError}</p>}
        {!actor.can_challenges && <p>Challenge verification is not assigned to your account.</p>}
        <form className="approver-challenge-form" onSubmit={handleGenerate}>
          <div className="approver-field"><label htmlFor="approval-challenge">Challenge</label><select id="approval-challenge" value={selectedChallengeId} required disabled={loading || generating} onChange={(event) => { setSelectedChallengeId(event.target.value); setSelectedTaskId(''); setShowQr(false); setError(''); }}><option value="">{loading ? 'Loading…' : 'Select challenge'}</option>{challenges.map((challenge) => <option key={challenge.id} value={challenge.id}>{challenge.title}</option>)}</select></div>
          <div className="approver-field"><label htmlFor="approval-task">Task</label><select id="approval-task" value={selectedTaskId} required disabled={!selectedChallengeId || generating} onChange={(event) => { setSelectedTaskId(event.target.value); setShowQr(false); setError(''); }}><option value="">Select task</option>{tasks.map((task, index) => <option key={task.id || index} value={task.id || task.title}>{task.title}</option>)}</select></div>
          {activeTask && <div className="approver-task-summary"><MapPin size={17} aria-hidden="true" /><span>{singlePass ? 'GPS + QR verification' : 'Second-pass verification'}</span>{taskQr && <button type="button" onClick={() => setShowQr(!showQr)} aria-expanded={showQr} aria-controls="approval-task-qr"><QrCode size={17} aria-hidden="true" /> {showQr ? 'Hide QR' : 'Show QR'}</button>}</div>}
          {showQr && taskQr && <div className="approver-task-qr" id="approval-task-qr"><div><QRCode value={taskQr} size={200} /></div><strong>{activeTask?.title}</strong></div>}
          {singlePass ? <p className="approver-note"><CheckCircle2 size={18} aria-hidden="true" /> QR-only task. No second pass needed.</p> : <>
            {selectedTaskId && <p className="approver-note"><ShieldCheck size={18}/>Verified approver: {actor.display_name}</p>}
            <button className="approver-primary" type="submit" disabled={generating || timeLeft > 0 || !selectedTaskId}><KeyRound size={18} aria-hidden="true" />{generating ? <><LoaderCircle size={18} className="approver-spin" aria-hidden="true" /> Generating…</> : timeLeft > 0 ? 'Code active' : 'Generate code'}</button>
          </>}
        </form>
        {error && <p className="approver-error" role="alert">{error}</p>}
        {generatedCode && <div className={`approver-code-result ${timeLeft <= 0 ? 'is-expired' : ''}`} role="status"><div><CheckCircle2 size={18} aria-hidden="true" /><strong>{timeLeft > 0 ? 'Ready to share' : 'Code expired'}</strong><span><Clock3 size={15} aria-hidden="true" /> {formatTime(timeLeft)}</span></div><small>{generatedFor}</small><code>{generatedCode}</code><button type="button" disabled={timeLeft <= 0} onClick={copyCode}>{copied ? <Check size={17} aria-hidden="true" /> : <Clipboard size={17} aria-hidden="true" />}{copied ? 'Copied' : 'Copy code'}</button></div>}
        {debugInfo?.data && <details className="approver-error-details"><summary>Error details{debugInfo.status ? ` · ${debugInfo.status}` : ''}</summary><pre>{JSON.stringify(debugInfo.data, null, 2)}</pre></details>}
      </section>
      </>}
      <footer className="approver-footer"><ShieldCheck size={15} aria-hidden="true" /><span>Private scans. Verified claims.</span></footer>
    </main>
  </div>;
}
