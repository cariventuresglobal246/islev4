import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Award, ChevronRight, Crown, Gift, RefreshCw, RotateCw, ShieldCheck, Sparkles, TicketPercent, WalletCards, Send } from 'lucide-react';
import { getLiveAccessToken } from './authToken';
import { formatRewardsCardNumber, getMembershipLabel, getRewardProgress, getTierProgress, safeOperatorLogo } from './rewardsWalletModel';
import { formatCurrencyAmount, formatCurrencyUnit } from './loyaltyCurrency.js';
import isleLogo from './brandAssets';
import HorizontalProgressTracker from './HorizontalProgressTracker';
import './rewardsWallet.css';

const compactNumber = (value) => new Intl.NumberFormat().format(Number(value) || 0);
const readableDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function RewardsWallet() {
  const chipGradientId = useId();
  const [wallet, setWallet] = useState(null);
  const [activeTab, setActiveTab] = useState('offers');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [confirmOffer, setConfirmOffer] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [backView, setBackView] = useState('rewards');
  const [failedLogo, setFailedLogo] = useState('');
  const [canScrollMore, setCanScrollMore] = useState(false);
  const [approval, setApproval] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoCodeOffer, setPromoCodeOffer] = useState(null);
  const [programmeQuery, setProgrammeQuery] = useState('');
  const [programmeSearch, setProgrammeSearch] = useState('');
  const [transferVoucher,setTransferVoucher]=useState('');
  const [transferQuery,setTransferQuery]=useState('');
  const [transferUsers,setTransferUsers]=useState([]);
  const [transferRecipient,setTransferRecipient]=useState(null);
  const backContent = useRef(null);
  const backButton = useRef(null);
  const flipButton = useRef(null);
  const confirmDialog = useRef(null);
  const retryKeys = useRef(new Map());

  const showBack = (view) => {
    setBackView(view);
    setFlipped(true);
    window.setTimeout(() => backButton.current?.focus(), 0);
  };
  const showFront = () => {
    setFlipped(false);
    window.setTimeout(() => flipButton.current?.focus(), 0);
  };

  const request = useCallback(async (path = '', { method = 'GET', body } = {}) => {
    const token = await getLiveAccessToken();
    if (!token) throw new Error('Please sign in to see your rewards wallet.');
    const response = await fetch(`/api/tourist/wallet${path}`, {
      method,
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'The wallet is unavailable right now.');
    return payload;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setWallet(await request());
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const content = backContent.current;
    const measure = () => setCanScrollMore(Boolean(content && content.scrollHeight - content.scrollTop - content.clientHeight > 6));
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (content) observer?.observe(content);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [wallet, backView, activeTab, flipped, notice, error]);

  useEffect(() => {
    if (!confirmOffer) return undefined;
    const previousFocus = document.activeElement;
    const dialog = confirmDialog.current;
    dialog?.querySelector('button')?.focus();
    const handleKey = (event) => {
      if (event.key === 'Escape' && !busyId) { event.preventDefault(); setConfirmOffer(null); }
      if (event.key !== 'Tab') return;
      const buttons = [...(dialog?.querySelectorAll('button:not(:disabled)') || [])];
      if (!buttons.length) { event.preventDefault(); dialog?.focus(); return; }
      if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0]?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.removeEventListener('keydown', handleKey); if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [confirmOffer, busyId]);

  const redeem = async (offer) => {
    if (!offer || busyId) return;
    setBusyId(offer.id);
    setError('');
    setNotice('');
    const key = retryKeys.current.get(offer.id) || crypto.randomUUID();
    retryKeys.current.set(offer.id, key);
    try {
      const result = await request(`/offers/${encodeURIComponent(offer.id)}/redeem`, {
        method: 'POST',
        body: { idempotencyKey: key },
      });
      retryKeys.current.delete(offer.id);
      setNotice(`Redeemed ${offer.title}. Your voucher code is ${result.redemption?.code || 'in your wallet'}.`);
      if (promoCodeOffer?.id === offer.id) { setPromoCode(''); setPromoCodeOffer(null); }
      setConfirmOffer(null);
      setBackView('rewards');
      setActiveTab('vouchers');
      setWallet(await request());
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setBusyId('');
    }
  };

  const redeemTaskGoal = (programme, task, tier) => {
    const target = Number(tier?.points) || 0;
    const current = Number(task.available_points) || 0;
    if (!target || busyId) return;
    if (current < target) {
      setNotice(`${compactNumber(target - current)} more points are needed for ${tier.discount_percent}% off ${task.title}.`);
      return;
    }
    const matchingOffer = (wallet?.offers || []).find(offer =>
      offer.kind === 'loyalty'
      && offer.loyalty_programme_id === programme.id
      && offer.loyalty_task_id === task.id
      && Number(offer.points_cost) === target);
    if (!matchingOffer) {
      setBackView('rewards'); setActiveTab('offers');
      setNotice(`You reached this goal. The partner still needs to publish its matching task reward.`);
      return;
    }
    setError(''); setNotice(''); setBackView('rewards'); setConfirmOffer(matchingOffer);
  };

  const findPromoCode = async (event) => {
    event.preventDefault();
    if (busyId) return;
    setBusyId('promo-code-lookup'); setError(''); setNotice(''); setPromoCodeOffer(null);
    try {
      const result = await request('/promo-code/lookup', { method: 'POST', body: { code: promoCode } });
      const knownOffer = (wallet?.offers || []).find((offer) => offer.id === result.offer.id);
      setPromoCodeOffer({ ...result.offer, task_available_points: knownOffer?.task_available_points ?? null });
      setNotice(`Promo code found: ${result.offer.title}. Review the points and discount before claiming.`);
    } catch (nextError) { setError(nextError.message); }
    finally { setBusyId(''); }
  };

  const joinProgramme = async (programme) => {
    if (!programme || programme.joined || busyId) return;
    setBusyId(`join-${programme.id}`); setError(''); setNotice('');
    try {
      await request(`/programmes/${encodeURIComponent(programme.id)}/join`, { method: 'POST' });
      setWallet(current => current ? ({ ...current, loyaltyProgrammes: current.loyaltyProgrammes.map(item => item.id === programme.id ? { ...item, joined: true } : item) }) : current);
      setNotice(`You joined ${programme.name}. Eligible purchase points are added after operator verification.`);
    } catch (nextError) { setError(nextError.message); }
    finally { setBusyId(''); }
  };

  const claimPrize = async (prize) => {
    if (busyId) return;
    setBusyId(prize.challenge_id);
    setError('');
    setNotice('');
    try {
      await request(`/prizes/${encodeURIComponent(prize.challenge_id)}/claim`, { method: 'POST' });
      setNotice('Your prize claim has been recorded. Follow the collection instructions to arrange fulfillment.');
      setWallet(await request());
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setBusyId('');
    }
  };

  const searchTransferUsers=async()=>{
    setError('');setTransferUsers([]);setTransferRecipient(null);
    try{const result=await request(`/recipients?q=${encodeURIComponent(transferQuery)}`);setTransferUsers(result.users||[]);if(!result.users?.length)setNotice('No traveler accounts matched that search.');}
    catch(nextError){setError(nextError.message);}
  };

  const transferVoucherTo=async(item)=>{
    if(!transferRecipient||busyId)return;
    setBusyId(item.id);setError('');setNotice('');
    try{
      await request(`/vouchers/${encodeURIComponent(item.id)}/transfer`,{method:'POST',body:{recipient_user_id:transferRecipient.id}});
      setNotice(`${item.offer_title} transferred to ${transferRecipient.name}. Points remain charged to your account.`);
      setTransferVoucher('');setTransferQuery('');setTransferUsers([]);setTransferRecipient(null);setWallet(await request());
    }catch(nextError){setError(nextError.message);}
    finally{setBusyId('');}
  };

  const offers = wallet?.offers || [];
  const promoOffers=offers.filter(offer=>offer.kind==='promo_code');
  const loyaltyOffers=offers.filter(offer=>offer.kind!=='promo_code');
  const redemptions = wallet?.redemptions || [];
  const prizes = wallet?.prizes || [];
  const loyaltyProgrammes = wallet?.loyaltyProgrammes || [];
  const visibleProgrammes = loyaltyProgrammes.filter(programme => `${programme.name || ''} ${programme.description || ''} ${programme.earning_rules || ''} ${(programme.purchase_tasks || []).map(task => task.title).join(' ')}`.toLocaleLowerCase().includes(programmeSearch.toLocaleLowerCase()));
  const balance = Number(wallet?.balance || 0);
  const operator = wallet?.membership?.operator;
  const operatorName = operator?.name || 'ISLE';
  const operatorLogo = safeOperatorLogo(operator?.logo_url);
  const tier = getMembershipLabel(wallet?.membership?.tier);
  const rewardProgress = getRewardProgress(offers, balance);
  const tierProgress = getTierProgress(wallet?.membership, wallet?.earned);

  return (
    <section className="rewards-wallet" aria-label="ISLE rewards wallet" aria-busy={loading}>
      <div className="rewards-wallet__heading">
        <div>
          <span className="rewards-wallet__eyebrow"><Sparkles size={15} /> YOUR ISLE PERKS</span>
          <h2>Rewards wallet</h2>
          <p>Your points, perks and prizes. All on one card.</p>
        </div>
        <button className="rewards-wallet__refresh" type="button" onClick={refresh} disabled={loading || Boolean(confirmOffer)} aria-label="Refresh wallet">
          <RefreshCw size={18} /> Refresh
        </button>
      </div>

      <div className={`rewards-wallet__flip${flipped ? ' is-flipped' : ''}`} data-brand-surface="rewards-card" inert={confirmOffer ? true : undefined}>
        <div className="rewards-wallet__flip-inner">
        <div className="rewards-wallet__card rewards-wallet__front" aria-label="Rewards card front" aria-hidden={flipped} inert={flipped ? true : undefined}>
          <div className="rewards-wallet__card-top">
            <div className="rewards-wallet__operator">
              {operatorLogo && failedLogo !== operatorLogo
                ? <img src={operatorLogo} alt={`${operatorName} logo`} onError={() => setFailedLogo(operatorLogo)} />
                : !operator
                  ? <img src={isleLogo} alt="ISLE logo" />
                  : <span className="rewards-wallet__operator-fallback" aria-label={`${operatorName} logo placeholder`}>{operatorName.split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase()}</span>}
              <div><strong>{operatorName}</strong><span>LOYALTY & REWARDS</span></div>
            </div>
            <span className={`rewards-wallet__membership tier-${tier.toLowerCase()}`}><Crown size={14} /> {!wallet ? (loading ? 'Loading…' : 'Membership') : `${tier} member`}</span>
          </div>
          <div className="rewards-wallet__card-identity">
            <svg className="rewards-wallet__gold-chip" viewBox="0 0 72 52" aria-hidden="true" focusable="false">
              <defs><linearGradient id={chipGradientId} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0a4" /><stop offset=".45" stopColor="#e9cc45" /><stop offset="1" stopColor="#ffea79" /></linearGradient></defs>
              <rect x="1" y="1" width="70" height="50" rx="11" fill={`url(#${chipGradientId})`} stroke="#ae861f" strokeWidth="1.2" />
              <g fill="none" stroke="#9b771c" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
                <rect x="24" y="12" width="24" height="28" rx="5" />
                <path d="M1 17h23M1 26h23M1 35h23M48 17h23M48 26h23M48 35h23M20 1l10 11M52 1 42 12M20 51l10-11M52 51 42 40M36 1v11M36 40v11" />
              </g>
              <rect x="3" y="3" width="66" height="46" rx="9" fill="none" stroke="#fff5bc" strokeOpacity=".65" />
            </svg>
            <div className="rewards-wallet__member-number">
              <span>REWARDS MEMBER NUMBER</span>
              <code>{formatRewardsCardNumber(wallet?.cardNumber)}</code>
            </div>
          </div>
          <div className="rewards-wallet__card-foot">
            <div><span>CARDHOLDER</span><strong>{wallet?.cardholder || 'ISLE traveler'}</strong></div>
            <span><ShieldCheck size={16} /> DIGITAL MEMBERSHIP</span>
          </div>
          <button ref={flipButton} className="rewards-wallet__flip-button" type="button" onClick={() => showBack('rewards')} aria-label="Flip card to see rewards"><RotateCw size={17} /> Explore your rewards <ArrowRight size={18} /></button>
        </div>

        <div className="rewards-wallet__card rewards-wallet__back" aria-label="Rewards card back" aria-hidden={!flipped} inert={!flipped ? true : undefined}>
          <div className="rewards-wallet__back-heading">
            <button ref={backButton} className="rewards-wallet__back-button" type="button" onClick={showFront} aria-label="Return to card front"><ArrowLeft size={18} /></button>
            <div><span>{operatorName} · {tier} MEMBER</span><h3>{backView === 'progress' ? 'Loyalty point progress' : 'Your rewards'}</h3></div>
            <button className="rewards-wallet__view-button" type="button" onClick={() => setBackView(backView === 'progress' ? 'rewards' : 'progress')} aria-label={backView === 'progress' ? 'View rewards list' : 'View loyalty point progress'}>{backView === 'progress' ? <Gift size={19} /> : <ChevronRight size={22} />}</button>
          </div>
          <div ref={backContent} className="rewards-wallet__back-content" tabIndex={flipped ? 0 : -1} role="region" aria-label="Wallet details" onScroll={(event) => setCanScrollMore(event.currentTarget.scrollHeight - event.currentTarget.scrollTop - event.currentTarget.clientHeight > 6)}>

      {!wallet?.walletReady && wallet && (
        <p className="rewards-wallet__setup" role="status">Your points are visible. Voucher redemption is being set up; no points can be spent until it is ready.</p>
      )}
      {error && <p className="rewards-wallet__error" role="alert">{error}</p>}
      {notice && <p className="rewards-wallet__notice" role="status">{notice}</p>}

      {backView === 'progress' && <div className="rewards-wallet__progress-view">
        <div className="rewards-wallet__progress-balance"><span>Available points</span><strong>{compactNumber(balance)}</strong></div>
        {loyaltyProgrammes.length > 0 && <div className="rewards-wallet__earning-tasks">
          <h4>Earn with purchases</h4>
          <p>Eligible purchases verified by your operator add points to this card. Click a goal marker to redeem its published task reward when you have enough points.</p>
          {loyaltyProgrammes.map(programme => <section key={programme.id} aria-label={programme.name}>
            <strong>{programme.name}</strong><small>1 point = {formatCurrencyAmount(programme.point_value, programme.currency)}</small>
            {(programme.purchase_tasks?.length ? programme.purchase_tasks : [{ id: programme.id, title: 'Eligible purchases', details: programme.earning_rules, points_per_unit: programme.points_per_unit }]).map(task => {
              const tiers = (task.discount_tiers || []).filter(tier => Number(tier.points) > 0).slice().sort((a, b) => Number(a.points) - Number(b.points));
              const current = Number(task.available_points) || 0;
              return <div className="rewards-wallet__earning-task" key={task.id}>
                <span>{task.title}</span><b>{task.points_per_unit ?? programme.points_per_unit} pts / {formatCurrencyUnit(programme.currency)}</b>
                <div className="rewards-wallet__task-goal">
                  {tiers.length === 0 ? <HorizontalProgressTracker taskTitle={task.title} currentPoints={current} /> : tiers.map(tier => <HorizontalProgressTracker
                    key={tier.id || `${tier.points}-${tier.discount_percent}`}
                    taskTitle={task.title}
                    currentPoints={current}
                    targetPoints={tier.points}
                    discountPercent={tier.discount_percent}
                    disabled={!wallet?.walletReady || Boolean(busyId)}
                    onGoalClick={() => redeemTaskGoal(programme, task, tier)}
                  />)}
                </div>
                {task.details && <small>{task.details}</small>}
              </div>;
            })}
          </section>)}
        </div>}
        <div className="rewards-wallet__stats">
          <div><Award size={19} /><span>Lifetime earned</span><strong>{compactNumber(wallet?.earned)}</strong></div>
          <div><TicketPercent size={19} /><span>Redeemed</span><strong>{compactNumber(wallet?.spent)}</strong></div>
          <div><Gift size={19} /><span>Prizes</span><strong>{prizes.length}</strong></div>
        </div>
        {rewardProgress ? <div className="rewards-wallet__progress-block">
          <span>NEXT REWARD</span><h4>{rewardProgress.offer.title}</h4>
          <progress aria-label="Points toward next reward" value={Math.min(balance, rewardProgress.target)} max={rewardProgress.target} />
          <div><span>{compactNumber(balance)} / {compactNumber(rewardProgress.target)} pts</span><strong>{rewardProgress.remaining ? `${compactNumber(rewardProgress.remaining)} to go` : 'Ready to redeem'}</strong></div>
          <button type="button" onClick={() => { setBackView('rewards'); setActiveTab('offers'); }}>Browse rewards <ChevronRight size={16} /></button>
        </div> : <p className="rewards-wallet__progress-note">Your progress toward a reward will appear when a partner publishes an offer.</p>}
        {tierProgress ? <div className="rewards-wallet__progress-block">
          <span>MEMBERSHIP PROGRESS</span><h4>{tierProgress.label} membership</h4>
          <progress aria-label="Points toward next membership tier" value={Math.min(tierProgress.current, tierProgress.target)} max={tierProgress.target} />
          <div><span>{compactNumber(tierProgress.current)} / {compactNumber(tierProgress.target)} lifetime pts</span><strong>{tierProgress.remaining ? `${compactNumber(tierProgress.remaining)} to go` : 'Target reached'}</strong></div>
          <small>Status changes are confirmed by your loyalty operator.</small>
        </div> : <p className="rewards-wallet__progress-note"><Crown size={16} /> {tier} membership · {tier === 'Exclusive' ? 'Your current membership status.' : 'Upgrade criteria are set by your loyalty operator.'}</p>}
      </div>}

      {backView === 'rewards' && <>
      <div className="rewards-wallet__approval">
        <div className="rewards-wallet__approval-intro"><ShieldCheck size={19}/><div><strong>Use your rewards in person</strong><span>Generate a secure one-time code for the partner to approve your eligible claim.</span></div></div>
        <button className="rewards-wallet__approval-button" type="button" disabled={!wallet?.walletReady || Boolean(busyId)} onClick={async () => {
          setBusyId('approval-code'); setError(''); setApproval(null);
          try { setApproval(await request('/approval-code', { method: 'POST' })); }
          catch (nextError) { setError(nextError.message); }
          finally { setBusyId(''); }
        }}>{busyId === 'approval-code' ? 'Preparing secure code…' : 'Enable card approval'}</button>
        {approval && <div role="status"><p>Show your card or give this single-use code to the operator:</p>
          <code style={{ overflowWrap: 'anywhere' }}>{approval.code}</code>
          <p>Code expires at {new Date(approval.expiresAt).toLocaleTimeString()} (10 minutes). It can approve only an eligible claim on this wallet.</p></div>}
      </div>
      <div className="rewards-wallet__tabs" role="tablist" aria-label="Wallet sections">
        {[
          ['offers', 'Loyalty Rewards', loyaltyOffers.length + loyaltyProgrammes.length],
          ['promos', 'Promo Claims', promoOffers.length],
          ['vouchers', 'My vouchers', redemptions.length],
          ['prizes', 'Competition prizes', prizes.length],
        ].map(([key, label, count]) => (
          <button key={key} id={`wallet-tab-${key}`} type="button" role="tab" tabIndex={activeTab === key ? 0 : -1} aria-selected={activeTab === key} aria-controls={`wallet-panel-${key}`} onClick={() => setActiveTab(key)} onKeyDown={(event) => {
            const keys = ['offers', 'promos', 'vouchers', 'prizes'];
            let index = keys.indexOf(key);
            if (event.key === 'ArrowRight') index = (index + 1) % keys.length;
            else if (event.key === 'ArrowLeft') index = (index + keys.length - 1) % keys.length;
            else if (event.key === 'Home') index = 0;
            else if (event.key === 'End') index = keys.length - 1;
            else return;
            event.preventDefault(); setActiveTab(keys[index]); document.getElementById(`wallet-tab-${keys[index]}`)?.focus();
          }}>
            {label} <span>{count}</span>
          </button>
        ))}
      </div>

      {loading && !wallet ? <div className="rewards-wallet__empty">Loading your rewards…</div> : null}

      {wallet && (
        <div className="rewards-wallet__list" hidden={activeTab !== 'offers'} role="tabpanel" id="wallet-panel-offers" aria-labelledby="wallet-tab-offers">
          <section className="rewards-wallet__programmes" aria-labelledby="wallet-programmes-heading">
            <div className="rewards-wallet__programme-heading"><div><h3 id="wallet-programmes-heading">Loyalty programmes</h3><p>Join a programme to keep it on your rewards card.</p></div></div>
            <form className="rewards-wallet__programme-search" onSubmit={event => { event.preventDefault(); setProgrammeSearch(programmeQuery.trim()); }}>
              <label htmlFor="wallet-programme-search">Search programmes
                <input id="wallet-programme-search" type="search" value={programmeQuery} onChange={event => setProgrammeQuery(event.target.value)} placeholder="Search by programme or activity" />
              </label>
              <button type="submit">Search</button>
            </form>
            {!loyaltyProgrammes.length && <div className="rewards-wallet__empty"><strong>No loyalty programmes available</strong><span>Active partner programmes will appear here.</span></div>}
            {loyaltyProgrammes.length > 0 && !visibleProgrammes.length && <p className="rewards-wallet__programme-empty" role="status">No programmes match “{programmeSearch}”.</p>}
            {visibleProgrammes.map(programme => <article className="rewards-wallet__programme" key={programme.id}>
              <div className="rewards-wallet__programme-copy"><span className="rewards-wallet__tag">{programme.joined ? 'MEMBER' : 'OPEN TO JOIN'}</span><h4>{programme.name}</h4>{programme.description && <p>{programme.description}</p>}<small>{programme.points_per_unit} points per {formatCurrencyUnit(programme.currency)} · 1 point = {formatCurrencyAmount(programme.point_value, programme.currency)}</small>{programme.earning_rules && <small>{programme.earning_rules}</small>}
                {programme.purchase_tasks?.length > 0 && <div className="rewards-wallet__programme-tasks" aria-label={`${programme.name} purchase earning tasks`}>
                  {programme.purchase_tasks.map(task => {
                    const tiers = (task.discount_tiers || []).filter(tier => Number(tier.points) > 0).slice().sort((a, b) => Number(a.points) - Number(b.points));
                    const current = Number(task.available_points) || 0;
                    return <div className="rewards-wallet__programme-task" key={task.id}>
                      <div className="rewards-wallet__programme-task-heading"><strong>{task.title}</strong><small>{task.points_per_unit ?? programme.points_per_unit} pts / {formatCurrencyUnit(programme.currency)}</small></div>
                      {tiers.length > 0 ? tiers.map(tier => <HorizontalProgressTracker
                        key={tier.id || `${tier.points}-${tier.discount_percent}`}
                        taskTitle={task.title}
                        currentPoints={current}
                        targetPoints={tier.points}
                        discountPercent={tier.discount_percent}
                        disabled={!wallet?.walletReady || Boolean(busyId)}
                        onGoalClick={() => redeemTaskGoal(programme, task, tier)}
                      />) : <HorizontalProgressTracker taskTitle={task.title} currentPoints={current} />}
                    </div>;
                  })}
                </div>}
              </div>
              <button type="button" className={programme.joined ? 'is-joined' : ''} disabled={programme.joined || Boolean(busyId)} onClick={() => joinProgramme(programme)}>{busyId === `join-${programme.id}` ? 'Joining…' : programme.joined ? 'Joined' : 'Join programme'}</button>
            </article>)}
          </section>
          {!loyaltyOffers.length && !loyaltyProgrammes.length && <div className="rewards-wallet__empty"><TicketPercent size={26} /><strong>No published rewards yet</strong><span>Partner loyalty and discount offers will appear here when available.</span></div>}
          {loyaltyOffers.map((offer) => (
            <article className="rewards-wallet__item" key={offer.id}>
              <div className="rewards-wallet__item-icon"><TicketPercent size={22} /></div>
              <div className="rewards-wallet__item-copy">
                <span className="rewards-wallet__tag">{offer.kind === 'promo_code' ? 'PROMO CODE' : offer.kind === 'discount' ? 'DISCOUNT' : 'LOYALTY REWARD'}{offer.country ? ` · ${offer.country}` : ''}</span>
                <h3>{offer.title}</h3>
                <p>{offer.description}</p>
                <small>By {offer.partner_name} · {offer.benefit_label}{offer.ends_at ? ` · Ends ${readableDate(offer.ends_at)}` : ''}</small>
                {offer.loyalty_programme_id&&<small>Programme: {loyaltyProgrammes.find(programme=>programme.id===offer.loyalty_programme_id)?.name||'Partner loyalty programme'}</small>}
                {offer.loyalty_task_id&&<small>Qualifying task: {loyaltyProgrammes.flatMap(programme=>programme.purchase_tasks||[]).find(task=>task.id===offer.loyalty_task_id)?.title||'Task reward'}</small>}
                {offer.promo_code&&<code className="rewards-wallet__code">Creator code: {offer.promo_code}</code>}
              </div>
              <div className="rewards-wallet__item-action">
                <strong>{compactNumber(offer.points_cost)} pts</strong>
                {offer.loyalty_task_id&&<small>{compactNumber(offer.task_available_points)} task points available</small>}
                <button type="button" disabled={!wallet.walletReady || (offer.loyalty_task_id?offer.task_available_points:balance) < offer.points_cost || Boolean(busyId)} onClick={() => setConfirmOffer(offer)}>
                  {(offer.loyalty_task_id?offer.task_available_points:balance) < offer.points_cost ? 'More points needed' : 'Redeem'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {wallet && (
        <div className="rewards-wallet__list" hidden={activeTab !== 'promos'} role="tabpanel" id="wallet-panel-promos" aria-labelledby="wallet-tab-promos">
          <form className="rewards-wallet__promo-lookup" onSubmit={findPromoCode}>
            <label htmlFor="wallet-promo-code">Have a promo code?
              <input id="wallet-promo-code" value={promoCode} onChange={(event) => { setPromoCode(event.target.value.toUpperCase()); setPromoCodeOffer(null); }} placeholder="Enter partner promo code" autoComplete="off" autoCapitalize="characters" maxLength={30} required />
            </label>
            <button type="submit" disabled={!wallet.walletReady || Boolean(busyId)}>{busyId === 'promo-code-lookup' ? 'Checking code…' : 'Find promo'}</button>
          </form>
          {promoCodeOffer && <article className="rewards-wallet__item rewards-wallet__promo-match">
            <div className="rewards-wallet__item-icon"><TicketPercent size={22}/></div>
            <div className="rewards-wallet__item-copy"><span className="rewards-wallet__tag">PROMO CODE MATCH</span><h3>{promoCodeOffer.title}</h3><p>{promoCodeOffer.description}</p><small>By {promoCodeOffer.partner_name} · {promoCodeOffer.benefit_label}{promoCodeOffer.ends_at?` · Ends ${readableDate(promoCodeOffer.ends_at)}`:''}</small><small>After claiming, show the voucher in My vouchers to the partner for one-time approval.</small></div>
            <div className="rewards-wallet__item-action"><strong>{compactNumber(promoCodeOffer.points_cost)} pts</strong>{promoCodeOffer.loyalty_task_id&&<small>{promoCodeOffer.task_available_points===null?'Task points unavailable':`${compactNumber(promoCodeOffer.task_available_points)} task points available`}</small>}<button type="button" disabled={!wallet.walletReady||Boolean(busyId)||(promoCodeOffer.loyalty_task_id?Number(promoCodeOffer.task_available_points)||0:balance)<promoCodeOffer.points_cost} onClick={()=>setConfirmOffer(promoCodeOffer)}>{(promoCodeOffer.loyalty_task_id?Number(promoCodeOffer.task_available_points)||0:balance)<promoCodeOffer.points_cost?'More points needed':'Claim promo'}</button></div>
          </article>}
          {!promoOffers.length && !promoCodeOffer && <div className="rewards-wallet__empty"><TicketPercent size={26}/><strong>No promo claims available</strong><span>Enter a partner promo code above, or published creator and partner offers will appear here.</span></div>}
          {promoOffers.filter(offer=>offer.id!==promoCodeOffer?.id).map(offer=>{const available=offer.loyalty_task_id?Number(offer.task_available_points)||0:balance;return <article className="rewards-wallet__item" key={offer.id}>
            <div className="rewards-wallet__item-icon"><TicketPercent size={22}/></div>
            <div className="rewards-wallet__item-copy"><span className="rewards-wallet__tag">PROMO CLAIM{offer.country?` · ${offer.country}`:''}</span><h3>{offer.title}</h3><p>{offer.description}</p><small>By {offer.partner_name} · {offer.benefit_label}{offer.ends_at?` · Ends ${readableDate(offer.ends_at)}`:''}</small>{offer.promo_code&&<code className="rewards-wallet__code">Creator code: {offer.promo_code}</code>}</div>
            <div className="rewards-wallet__item-action"><strong>{compactNumber(offer.points_cost)} pts</strong>{offer.loyalty_task_id&&<small>{compactNumber(available)} task points available</small>}<button type="button" disabled={!wallet.walletReady||available<offer.points_cost||Boolean(busyId)} onClick={()=>setConfirmOffer(offer)}>{available<offer.points_cost?'More points needed':'Claim promo'}</button></div>
          </article>;})}
        </div>
      )}

      {wallet && (
        <div className="rewards-wallet__list" hidden={activeTab !== 'vouchers'} role="tabpanel" id="wallet-panel-vouchers" aria-labelledby="wallet-tab-vouchers">
          {!redemptions.length && <div className="rewards-wallet__empty"><WalletCards size={26} /><strong>No vouchers yet</strong><span>Redeem a published reward or receive a one-time voucher from an operator.</span></div>}
          {redemptions.map((item) => (
            <article className="rewards-wallet__item" key={item.id}>
              <div className="rewards-wallet__item-icon"><WalletCards size={22} /></div>
              <div className="rewards-wallet__item-copy">
                <span className="rewards-wallet__tag">{item.status?.toUpperCase()} · {readableDate(item.created_at)}</span>
                <h3>{item.offer_title}</h3>
                <p>{item.offer?.benefit_label ? `${item.offer.benefit_label}. ` : ''}{item.offer?.redemption_instructions || 'Show this code to the participating partner according to the offer terms.'}</p>
                <code className="rewards-wallet__code">{item.voucher_code}</code>
                {item.offer?.promo_code&&<small>Creator code: {item.offer.promo_code}</small>}
              </div>
              <div className="rewards-wallet__item-action"><strong>{item.issued_source==='company'?'Company gift':`−${compactNumber(item.points_cost)} pts`}</strong>{item.received_from_another_member&&<small>Transferred to you</small>}{item.status==='issued'&&<button type="button" disabled={Boolean(busyId)} onClick={()=>{setTransferVoucher(transferVoucher===item.id?'':item.id);setTransferQuery('');setTransferUsers([]);setTransferRecipient(null);setError('');}}><Send size={13}/>{transferVoucher===item.id?'Close':'Transfer'}</button>}</div>
              {transferVoucher===item.id&&<div className="rewards-wallet__transfer"><label>Find a traveler by name or username<input type="search" minLength={3} maxLength={60} value={transferQuery} onChange={event=>{setTransferQuery(event.target.value);setTransferUsers([]);setTransferRecipient(null);}} placeholder="Type at least 3 characters"/></label><button type="button" disabled={transferQuery.trim().length<3||Boolean(busyId)} onClick={searchTransferUsers}>Search travelers</button>{transferUsers.map(person=><button className="rewards-wallet__transfer-person" key={person.id} type="button" aria-pressed={transferRecipient?.id===person.id} onClick={()=>setTransferRecipient(person)}>{person.name}{person.username?` · @${person.username}`:''}</button>)}{transferRecipient&&<><p>Send this single-use voucher to <strong>{transferRecipient.name}</strong>? Points stay spent on your account.</p><button type="button" disabled={Boolean(busyId)} onClick={()=>transferVoucherTo(item)}>{busyId===item.id?'Transferring…':'Confirm transfer'}</button></>}</div>}
            </article>
          ))}
        </div>
      )}

      {wallet && (
        <div className="rewards-wallet__list" hidden={activeTab !== 'prizes'} role="tabpanel" id="wallet-panel-prizes" aria-labelledby="wallet-tab-prizes">
          {!prizes.length && <div className="rewards-wallet__empty"><Gift size={26} /><strong>No verified prizes yet</strong><span>When you finish first in a prize competition, it will appear here after leaderboard verification.</span></div>}
          {prizes.map((prize) => (
            <article className="rewards-wallet__item" key={prize.challenge_id}>
              <div className="rewards-wallet__item-icon"><Gift size={22} /></div>
              <div className="rewards-wallet__item-copy">
                <span className="rewards-wallet__tag">{prize.claim?.status ? prize.claim.status.toUpperCase() : prize.eligible ? 'READY TO CLAIM' : 'AWAITING CHALLENGE CLOSE'}</span>
                <h3>{prize.prize}</h3>
                <p>Winner of {prize.challenge_title}</p>
                {prize.collection_instructions && <small>{prize.collection_instructions}</small>}
              </div>
              <div className="rewards-wallet__item-action">
                {prize.eligible && !prize.claim && <button type="button" disabled={!wallet.walletReady || Boolean(busyId)} onClick={() => claimPrize(prize)}>{busyId === prize.challenge_id ? 'Requesting…' : 'Claim prize'}</button>}
                {prize.claim && <span className="rewards-wallet__claim-status">{prize.claim.status === 'fulfilled' ? 'Fulfilled' : 'Claim requested'}</span>}
              </div>
            </article>
          ))}
        </div>
      )}

      </>}
          </div>
          {canScrollMore && <button className="rewards-wallet__more" type="button" onClick={() => backContent.current?.scrollBy({ top: 180, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>More below <ChevronRight size={13} /></button>}
        </div>
        </div>
      </div>
      {error && !flipped && <p className="rewards-wallet__error" role="alert">{error}</p>}
      {confirmOffer && <div ref={confirmDialog} className="rewards-wallet__confirm" tabIndex={-1} role="dialog" aria-modal="true" aria-label="Confirm reward redemption">
        <div>
          <span className="rewards-wallet__eyebrow">REDEEM REWARD</span>
          <h3>{confirmOffer.title}</h3>
          <p>Spend {compactNumber(confirmOffer.points_cost)} points for {confirmOffer.benefit_label} from {confirmOffer.partner_name}?</p>
          <small>{confirmOffer.redemption_instructions}</small>
          <div className="rewards-wallet__confirm-actions">
            <button type="button" onClick={() => setConfirmOffer(null)} disabled={Boolean(busyId)}>Cancel</button>
            <button type="button" onClick={() => redeem(confirmOffer)} disabled={Boolean(busyId)}>{busyId ? 'Redeeming…' : 'Confirm redemption'}</button>
          </div>
        </div>
      </div>}
    </section>
  );
}
