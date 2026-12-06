import { useState } from 'react';
import { getApprovalToken } from './lib/approvalAccess';
import PhotoCaptureScan from './PhotoCaptureScan';
import { Camera, CheckCircle2, Gift, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';

const CLAIM_TYPE_LABELS = {
  voucher: 'Voucher',
  promo: 'Promo claim',
  loyalty: 'Loyalty programme claim',
  prize: 'Competition prize',
};

export default function RewardClaimApprover({ compact = false, active = true }) {
  const [entryMode, setEntryMode] = useState('scan');
  const [identifier, setIdentifier] = useState('');
  const [verifiedIdentifier, setVerifiedIdentifier] = useState('');
  const [claims, setClaims] = useState(null);
  const [claimSearch, setClaimSearch] = useState('');
  const [claimSearchOpen, setClaimSearchOpen] = useState(false);
  const [selectedSearchClaimId, setSelectedSearchClaimId] = useState('');
  const [claimTypeFilter, setClaimTypeFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [scannedCard, setScannedCard] = useState('');
  const request = async (path, body) => {
    const token = await getApprovalToken();
    if (!token) throw new Error('Sign in to your approver or tourism operator account first.');
    const response = await fetch(`${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/tourist/wallet/approvals/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error || 'Approval failed.'), { code: result.code });
    return result;
  };
  const verify = async (value) => {
    setBusy(true); setError(''); setErrorCode(''); setMessage(''); setClaims(null); setVerifiedIdentifier(''); setSelectedSearchClaimId('');
    try {
      const result = await request('lookup', { identifier: value });
      setClaims(result.claims); setVerifiedIdentifier(value); setIdentifier(value);
      setMessage(compact ? (result.claims.length ? 'Verified. Choose a reward.' : 'No eligible rewards for your business.') : result.claims.length ? 'Verified. Select the reward being handed over.' : 'No eligible, unredeemed rewards for your business.');
    } catch (nextError) { setError(nextError.message); setErrorCode(nextError.code || (/No active approval session/.test(nextError.message) ? 'APPROVAL_SESSION_REQUIRED' : '')); throw nextError; }
    finally { setBusy(false); }
  };
  const redeem = async (claim) => {
    if (busy || !verifiedIdentifier) return;
    setBusy(true); setError('');
    try {
      await request('redeem', { identifier: verifiedIdentifier, claimId: claim.id, type: claim.type });
      setClaims(null); setVerifiedIdentifier(''); setIdentifier(''); setClaimSearch(''); setClaimTypeFilter('all'); setSelectedSearchClaimId(''); setClaimSearchOpen(false);
      setMessage(compact ? 'Redeemed. A new code is needed for another claim.' : 'Reward redeemed. Approval recorded. A new wallet code is required for another redemption.');
    } catch (nextError) { setError(nextError.message); setClaims(null); setVerifiedIdentifier(''); }
    finally { setBusy(false); }
  };
  const filteredClaims = (claims || []).filter((claim) => {
    const type = claim.claim_type || (claim.type === 'prize' ? 'prize' : 'voucher');
    const searchable = `${claim.title || ''} ${claim.kind || ''} ${CLAIM_TYPE_LABELS[type] || type}`.toLocaleLowerCase();
    return (claimTypeFilter === 'all' || type === claimTypeFilter) && searchable.includes(claimSearch.trim().toLocaleLowerCase());
  });
  return <section className="rewards-approval" aria-label="Reward claim approvals">
    {!compact && <>
    <h2>Reward & claim approvals</h2>
    <p>Loyalty rewards, promo codes, discounts and competition prizes.</p>
    <p>Ask the member to select “Enable card approval / generate backup code” in their wallet. Then scan their card or enter that code. Only rewards linked to your operator account can be redeemed.</p>
    <a href="/approver-login">Sign in as an approver</a>
    </>}
    <div className={compact ? 'approver-claim-filters' : 'reward-claim-filters'}>
      <div className="claim-search-box">
        <label htmlFor="reward-claim-search">Search claims
          <input id="reward-claim-search" type="search" value={claimSearch} disabled={claims === null} onFocus={() => setClaimSearchOpen(true)} onBlur={() => setClaimSearchOpen(false)} onChange={(event) => { setClaimSearch(event.target.value); setSelectedSearchClaimId(''); setClaimSearchOpen(true); }} placeholder={claims === null ? 'Verify a member to search eligible claims' : 'Search by reward name or type'} aria-autocomplete="list" aria-controls="reward-claim-search-results" aria-expanded={claims !== null && claimSearchOpen} />
        </label>
        {claims !== null && claimSearchOpen && <div id="reward-claim-search-results" className="claim-search-results" role="listbox" aria-label="Matching claims">
          {filteredClaims.length ? filteredClaims.map((claim) => {
            const type = claim.claim_type || (claim.type === 'prize' ? 'prize' : 'voucher');
            return <button key={claim.id} type="button" role="option" aria-selected={selectedSearchClaimId === claim.id} onMouseDown={(event) => event.preventDefault()} onClick={() => {
              setClaimSearch(claim.title || ''); setSelectedSearchClaimId(claim.id); setClaimSearchOpen(false);
              requestAnimationFrame(() => document.getElementById(`reward-claim-${claim.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
            }}><strong>{claim.title}</strong><span>{CLAIM_TYPE_LABELS[type] || type}</span></button>;
          }) : <p role="status">No eligible claims match this search and type.</p>}
        </div>}
      </div>
      <label htmlFor="reward-claim-type">Reward to approve
        <select id="reward-claim-type" value={claimTypeFilter} onChange={(event) => { setClaimTypeFilter(event.target.value); setSelectedSearchClaimId(''); }}>
          <option value="all">All reward types</option>
          <option value="voucher">Vouchers</option>
          <option value="promo">Promo claims</option>
          <option value="loyalty">Loyalty programme claims</option>
          <option value="prize">Competition prizes</option>
        </select>
      </label>
      <small>Choose the claim type before scanning or entering the member’s approval code. Search will narrow the matching claims after verification.</small>
    </div>
    {compact && <><div className="approver-entry-tabs" role="tablist" aria-label="Reward verification method">
      {[['scan', 'Scan card', Camera], ['code', 'Backup code', KeyRound]].map(([key, label, Icon]) => <button key={key} id={`reward-method-${key}`} type="button" role="tab" aria-selected={entryMode === key} aria-controls={`reward-entry-${key}`} tabIndex={entryMode === key ? 0 : -1} disabled={busy} onClick={() => setEntryMode(key)} onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault(); const next = event.key === 'Home' ? 'scan' : event.key === 'End' ? 'code' : entryMode === 'scan' ? 'code' : 'scan';
        setEntryMode(next); document.getElementById(`reward-method-${next}`)?.focus();
      }}><Icon size={17} aria-hidden="true" />{label}</button>)}
    </div><p className="approver-scan-hint">Member must enable card approval in their wallet.</p></>}
    <div id="reward-entry-scan" role={compact ? 'tabpanel' : undefined} aria-labelledby={compact ? 'reward-method-scan' : undefined} hidden={compact && entryMode !== 'scan'}>
      {active && (!compact || entryMode === 'scan') && <PhotoCaptureScan mode="card" onResult={(value) => { setScannedCard(value); return verify(value); }} disabled={busy} compact={compact} resultErrorsHandled />}
      {scannedCard && <p className="approver-scan-hint">Scanned card: <code>{scannedCard.replace(/(\d{4})(?=\d)/g, '$1 ')}</code></p>}
    </div>
    <div id="reward-entry-code" role={compact ? 'tabpanel' : undefined} aria-labelledby={compact ? 'reward-method-code' : undefined} hidden={compact && entryMode !== 'code'}>
    <form className={compact ? 'approver-backup-form' : undefined} onSubmit={(event) => { event.preventDefault(); verify(identifier).catch(() => {}); }}>
      <label htmlFor="reward-backup-code">{compact ? 'Approval code' : 'Backup generated code'}</label>
      <input id="reward-backup-code" value={identifier} onChange={(event) => { setIdentifier(event.target.value); setClaims(null); setVerifiedIdentifier(''); }} placeholder={compact ? 'Code from the member’s wallet' : 'Enter the code shown in the member’s wallet'} required autoComplete="off" />
      <button type="submit" className={compact ? 'approver-primary' : undefined} disabled={busy}>{compact && (busy ? <LoaderCircle size={17} className="approver-spin" aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />)}{busy ? 'Verifying…' : compact ? 'Verify code' : 'Verify backup code'}</button>
    </form></div>
    {error && <p className={compact ? 'approver-error' : undefined} role="alert">{error}</p>}{message && <p className={compact ? 'approver-feedback' : undefined} role="status">{compact && <CheckCircle2 size={18} aria-hidden="true" />}{message}</p>}
    {errorCode === 'APPROVAL_SESSION_REQUIRED' && <div className="approver-approval-recovery">
      <strong>Ask the member to enable approval</strong>
      <p>In their wallet, select “Explore your rewards” → “Enable card approval”, then retry here. Approval lasts 10 minutes and is used once.</p>
      <div>{scannedCard && <button type="button" className={compact ? 'approver-primary' : undefined} disabled={busy} onClick={() => verify(scannedCard).catch(() => {})}>Retry card verification</button>}
        {compact && <button type="button" disabled={busy} onClick={() => { setEntryMode('code'); setIdentifier(''); document.getElementById('reward-method-code')?.focus(); }}>Use backup code</button>}</div>
    </div>}
    {claims?.length > 0 && filteredClaims.length === 0 && <p role="status">No claims match your search and selected type.</p>}
    {filteredClaims.map((claim) => <article id={`reward-claim-${claim.id}`} className={`${compact ? 'approver-claim' : ''}${selectedSearchClaimId === claim.id ? ' is-search-selected' : ''}`} key={claim.id}>{compact && <Gift size={21} aria-hidden="true" />}<div><strong>{claim.title}</strong><span>{CLAIM_TYPE_LABELS[claim.claim_type] || String(claim.kind || claim.type || 'reward').replace(/_/g, ' ')}</span></div>
      <button type="button" className={compact ? 'approver-primary' : undefined} disabled={busy} onClick={() => redeem(claim)}>{compact ? <><CheckCircle2 size={17} aria-hidden="true" />Redeem</> : <>Approve & redeem {claim.type === 'prize' ? 'prize' : 'reward'}</>}</button></article>)}
    <small>{compact ? 'Local photo processing · Single-use codes expire in 10 minutes' : 'Approval codes expire after 10 minutes and are single-use. Card photos stay in this browser.'}</small>
  </section>;
}
