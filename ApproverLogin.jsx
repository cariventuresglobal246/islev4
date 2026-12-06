import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn } from 'lucide-react';
import { getApproverSupabase } from './lib/approverSupabaseClient';
import { operatorRequest } from './lib/approvalAccess';
import isleLogo from './brandAssets';
import './approvalPortal.css';

export default function ApproverLogin() {
  const navigate = useNavigate();
  const [identity, setIdentity] = useState(''), [password, setPassword] = useState('');
  const [replacement, setReplacement] = useState(''), [confirm, setConfirm] = useState('');
  const [actor, setActor] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    getApproverSupabase().auth.getSession().then(async ({ data }) => {
      if (!data?.session) return;
      try {
        const profile = await operatorRequest('/session', { token: data.session.access_token });
        if (!alive) return;
        if (profile.kind !== 'approver') return;
        if (profile.requires_password_change) setActor(profile); else navigate('/approval-portal', { replace: true });
      } catch { /* Display the login form for expired or inactive accounts. */ }
    });
    return () => { alive = false; };
  }, [navigate]);
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (actor) {
        if (replacement !== confirm) throw new Error('Passwords do not match.');
        await operatorRequest('/password', { method: 'POST', body: { password: replacement } });
        setReplacement(''); setConfirm(''); navigate('/approval-portal', { replace: true });
      } else {
        const response=await fetch(`${(import.meta.env.VITE_API_URL||'').replace(/\/+$/,'')}/api/operator/approver-login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identity,password}),cache:'no-store'});
        const result=await response.json().catch(()=>({}));
        if(!response.ok||!result.session)throw new Error(result.error||'Unable to sign in. Check your name or email and password.');
        const { data, error: signInError } = await getApproverSupabase().auth.setSession({access_token:result.session.access_token,refresh_token:result.session.refresh_token});
        setPassword('');
        if (signInError || !data?.session) throw new Error('Unable to sign in. Check your staff email and password.');
        try {
          const profile = await operatorRequest('/session', { token: data.session.access_token });
          if (profile.kind !== 'approver') throw new Error('Use the operator login for this account.');
          if (profile.requires_password_change) setActor(profile); else navigate('/approval-portal', { replace: true });
        } catch (profileError) { await getApproverSupabase().auth.signOut({ scope: 'local' }); throw profileError; }
      }
    } catch (nextError) { setError(nextError.message); } finally { setBusy(false); }
  };
  return <main className="approver-desk" data-brand-surface="approver-desk">
    <div className="approver-login-shell"><Link className="approver-brand" to="/chat"><span className="approver-brand-mark"><img src={isleLogo} alt="ISLE logo" /></span>ISLE <small>Partner workspace</small></Link>
      <section className="approver-workspace"><p className="approver-eyebrow">APPROVAL DESK</p><h1>{actor ? 'Make it yours' : 'Approver sign in'}</h1>
        <p>{actor ? 'Change your temporary password before approving rewards or challenges.' : 'Sign in with the name or email and long-term password provided by your tourism operator.'}</p>
        <form className="approver-challenge-form" onSubmit={submit}>
          {actor ? <><label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={replacement} onChange={(e) => setReplacement(e.target.value)} /></label><label>Confirm password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label><small>At least 12 characters, including a letter and number.</small></> : <><label>Approver name or email<input type="text" autoComplete="username" required maxLength={254} value={identity} onChange={(e) => setIdentity(e.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label></>}
          {error && <p className="approver-error" role="alert">{error}</p>}
          <button className="approver-primary" disabled={busy}>{actor ? <KeyRound size={18} /> : <LogIn size={18} />}{busy ? 'Please wait…' : actor ? 'Save password & continue' : 'Sign in'}</button>
        </form><p className="approver-login-footer">Operator? <Link to="/entities-login">Manage your team</Link></p>
        {actor && <button type="button" disabled={busy} onClick={async () => { await getApproverSupabase().auth.signOut({ scope:'local' }); setActor(null); }}>Use another account</button>}
      </section>
    </div>
  </main>;
}
