import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import './BillsAgent.css';
import './BillsAgentTheme.css';
import './OrbBillsComponent.css';
import BillsDrillModal from './BillsDrillModal';
import BillsAgent from './BillsAgent';
import { getLiveAccessToken, refreshAccessToken } from './authToken';

const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'BBD' }).format(Number(value) || 0);

export default function OrbBillsComponent({ view = 'snapshot', accessToken, draft = {}, onDraftChange }) {
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summaryError, setSummaryError] = useState('');
  const [budget, setBudget] = useState('');
  const [goal, setGoal] = useState({ name: '', reason: '', targetAmount: '', targetDate: '' });
  const [saved, setSaved] = useState('');
  const [selectedBill, setSelectedBill] = useState(null);
  const [specialistOpen, setSpecialistOpen] = useState(true);

  const request = async (path, init = {}) => {
    let token = await getLiveAccessToken() || accessToken || null;
    const send = (activeToken) => fetch(path, {
      ...init,
      credentials: 'include',
      headers: { ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}), ...(init.headers || {}) },
    });
    let response = await send(token);
    if (response.status === 401 || response.status === 403) {
      token = await refreshAccessToken();
      if (token) response = await send(token);
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error || `Request failed (${response.status}).`);
    return payload;
  };
  const refresh = async () => {
    const [billResult, summaryResult] = await Promise.allSettled([request('/api/bills'), request('/api/bills/financial-summary')]);
    if (billResult.status === 'fulfilled') {
      setBills(Array.isArray(billResult.value?.data) ? billResult.value.data : []);
      setError('');
    } else {
      setError(billResult.reason?.message || 'Unable to load bills.');
    }
    if (summaryResult.status === 'fulfilled') {
      const nextSummary = summaryResult.value?.data || null;
      setSummary(nextSummary);
      setBudget(nextSummary?.budgetLimit ?? '');
      setSummaryError('');
    } else {
      setSummaryError(summaryResult.reason?.message || 'Financial summary is temporarily unavailable.');
    }
  };

  useEffect(() => {
    if (view === 'income') return undefined;
    let active = true;
    setLoading(true); setError('');
    refresh().catch((nextError) => { if (active) setError(nextError?.message || 'Unable to load bills.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, view]);

  const saveBudget = async (event) => {
    event.preventDefault();
    try { const payload = await request('/api/bills/budget', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spendingLimit: Number(budget) }) }); setSummary(payload?.data || summary); setSaved('Monthly spending budget saved.'); }
    catch (nextError) { setError(nextError?.message || 'Unable to save the budget.'); }
  };
  const saveGoal = async (event) => {
    event.preventDefault();
    try { const payload = await request('/api/bills/savings-goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...goal, targetAmount: Number(goal.targetAmount), targetDate: goal.targetDate || null }) }); setSummary(payload?.data || summary); setGoal({ name: '', reason: '', targetAmount: '', targetDate: '' }); setSaved('Savings goal created.'); }
    catch (nextError) { setError(nextError?.message || 'Unable to create the savings goal.'); }
  };
  const changeDraft = (field, value) => onDraftChange?.({ ...draft, [field]: value });
  const saveBill = async (event) => {
    event.preventDefault();
    try { await request('/api/bills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: draft.type || 'other', billName: draft.name, provider: draft.provider, amount: Number(draft.amount), dueDate: draft.due || null, reminderEnabled: true }) }); setSaved('Bill saved to your monthly plan.'); await refresh(); }
    catch (nextError) { setError(nextError?.message || 'Unable to save the bill.'); }
  };
  const saveDrillBill = async (bill) => {
    const payload = await request('/api/bills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: bill.icon || 'other', billName: bill.name, provider: bill.provider, amount: Number(bill.amount), dueDate: bill.due || null, reminderEnabled: bill.reminderEnabled !== false, usage: bill.usage, usageUnit: bill.usageUnit, previousAmount: bill.previousAmount, householdSize: bill.householdSize, source: bill.source, ocrToJson: bill.ocrToJson }) });
    await refresh();
    setSaved('Bill saved to your monthly plan.');
    return payload?.data || bill;
  };

  const savingsGoals = Array.isArray(summary?.goals) ? summary.goals : [];
  const total = summary?.monthlyBills ?? bills.reduce((sum, bill) => sum + Number(bill.amount || 0), 0);
  const largestBill = useMemo(() => bills.slice().sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0))[0], [bills]);
  const showList = view === 'all' || view === 'snapshot' || view === 'total';
  const specialist = {
    water: { title: 'Water Bill', eyebrow: 'WATER', subtitle: 'Bill intake, usage questions and saving advice', advice: 'Add your water bill details, then tell me about household size, routines, leaks, and high-use appliances so Isle can compare usage and suggest practical savings.' },
    electricity: { title: 'Electricity Bill', eyebrow: 'ELECTRICITY', subtitle: 'Bill comparison and household energy questions', advice: 'Add or review your electricity bill, then tell me about your household and appliances so Isle can compare periods and identify the biggest energy drivers.' },
    gas: { title: 'Gas Bill', eyebrow: 'GAS', subtitle: 'Usage review, comparison and efficiency advice', advice: 'Add your gas bill and describe cooking or appliance usage so Isle can compare periods and suggest safe efficiency improvements.' },
    grocery_bill: { title: 'Grocery Bill', eyebrow: 'GROCERY BILL', subtitle: 'Supermarket, restaurant and shop purchases', advice: 'Add a grocery or food purchase and Isle can organise the amount, category, merchant, and recurring spending pattern.' },
  }[view];
  useEffect(() => { setSpecialistOpen(Boolean(specialist)); }, [view]);
  if (view === 'income') return <BillsAgent incomeOnly />;
  if (loading && !specialist) return <section className="bills-page orb-bills-component"><div className="bills-shell orb-bills-shell"><div className="panel finance-loading">Loading your bills…</div></div></section>;
  if (error && !specialist) return <section className="bills-page orb-bills-component"><div className="bills-shell orb-bills-shell"><div className="panel"><div className="panel-heading"><div><h2>Unable to load bills</h2><p>{error}</p></div></div></div></div></section>;

  return <section className="bills-page orb-bills-component" aria-label="Bills component"><div className="bills-shell orb-bills-shell">
    {(view === 'snapshot' || view === 'total') && <div className="summary-grid orb-bills-summary"><article className="balance-card"><div className="summary-label"><span aria-hidden="true">▣</span> Total Monthly Bills</div><strong>{money(total)}</strong><span>{bills.length} bill{bills.length === 1 ? '' : 's'}</span><div className="progress-track"><i style={{ width: `${Math.min(100, total / 18)}%` }} /></div><small>Keep bills below your personal monthly target.</small><div className="internal-ai-advice"><span aria-hidden="true">✦</span><div><strong>Isle advice</strong><p>{largestBill ? `Start with ${largestBill.name || 'your largest payment'}, your largest tracked payment. Review its usage or plan before the next billing cycle.` : 'Add the recurring payments you cannot avoid first, then Isle can prioritise the best bill to reduce.'}</p></div></div></article></div>}
    {summaryError && !specialist && <p className="orb-bills-inline-warning" role="status">Financial summary is temporarily unavailable. Your bill cards are still available.</p>}

    {view === 'budget' && <div className="bill-modal orb-bills-form-card"><div className="modal-title"><div><p className="eyebrow">BUDGET</p><h2>Monthly spending budget</h2></div></div><form onSubmit={saveBudget}><label>Monthly limit<input type="number" min="0" step="0.01" value={budget} onChange={(event) => setBudget(event.target.value)} /></label><button className="primary-button wide" type="submit">Save budget</button></form></div>}
    {view === 'goal' && <div className="savings-pop-card orb-bills-form-card"><div className="modal-title"><div><p className="eyebrow">SAVINGS</p><h2>Your savings goals</h2></div></div><form className="goal-form" onSubmit={saveGoal}><strong>Create a savings target</strong><input placeholder="Goal name" value={goal.name} onChange={(event) => setGoal({ ...goal, name: event.target.value })} required /><textarea placeholder="Why are you saving for this?" value={goal.reason} onChange={(event) => setGoal({ ...goal, reason: event.target.value })} required /><div><input type="number" min="0.01" step="0.01" placeholder="Target amount" value={goal.targetAmount} onChange={(event) => setGoal({ ...goal, targetAmount: event.target.value })} required /><input aria-label="Savings goal target date" type="date" value={goal.targetDate} onChange={(event) => setGoal({ ...goal, targetDate: event.target.value })} /></div><button className="primary-button wide" type="submit">Create goal</button></form><section className="goal-list orb-savings-goal-list" aria-label="Your savings goals"><strong className="orb-savings-goal-list__heading">Your goals</strong>{savingsGoals.length ? savingsGoals.map((savingsGoal, index) => { const target = Number(savingsGoal?.targetAmount ?? savingsGoal?.target_amount) || 0; const savedAmount = Number(savingsGoal?.savedAmount ?? savingsGoal?.saved_amount) || 0; const progress = Math.max(0, Math.min(100, Number(savingsGoal?.progress) || (target ? (savedAmount / target) * 100 : 0))); return <article key={savingsGoal?.id || `${savingsGoal?.name || 'goal'}-${index}`}><div><strong>{savingsGoal?.name || 'Savings goal'}</strong><small>{savingsGoal?.reason || 'No reason added yet.'}</small></div><span>{money(savedAmount)} / {money(target)}</span><i><b style={{ width: `${progress}%` }} /></i></article>; }) : <p>No savings goals yet. Create your first target above.</p>}</section></div>}
    {view === 'add' && <div className="bill-modal orb-bills-form-card"><div className="modal-title"><div><p className="eyebrow">NEW PAYMENT</p><h2>Add a bill</h2></div></div><form onSubmit={saveBill}><label>Bill name<input placeholder="Bill name" value={draft.name || ''} onChange={(event) => changeDraft('name', event.target.value)} required /></label><label>Provider<input placeholder="Provider" value={draft.provider || ''} onChange={(event) => changeDraft('provider', event.target.value)} /></label><div className="form-row"><label>Amount<input placeholder="Amount" type="number" min="0" value={draft.amount || ''} onChange={(event) => changeDraft('amount', event.target.value)} required /></label><label>Due date<input aria-label="Bill due date" type="date" value={draft.due || ''} onChange={(event) => changeDraft('due', event.target.value)} /></label></div><button className="primary-button wide" type="submit">Save bill</button></form></div>}
    {view === 'grocery' && <div className="panel"><div className="panel-heading"><div><h2>Grocery Planner</h2><p>Plan meals and shop within a weekly budget.</p></div></div><div className="internal-ai-advice"><span aria-hidden="true">✦</span><div><strong>Isle advice</strong><p>Tell me your household size, weekly grocery limit, and the items you need. I’ll prepare the grocery plan for you.</p></div></div></div>}
    {specialist && specialistOpen && <BillsDrillModal drill={view === 'grocery_bill' ? 'grocery-bill' : view} bills={bills} onClose={() => setSpecialistOpen(false)} onSaveBill={saveDrillBill} onSaveAnalysis={async () => null} />}
    {view === 'contribution' && <div className="panel"><div className="panel-heading"><div><h2>Usage &amp; Item Contribution</h2><p>See what is driving each recurring payment.</p></div></div><div className="bill-list">{bills.slice(0, 4).map((bill, index) => <div className="bill-row" key={bill.id || `${bill.name}-${index}`}><span className="bill-icon blue">▣</span><div className="bill-name"><strong>{bill.name || bill.bill_name || 'Bill'}</strong><span>{bill.provider || 'Local provider'}</span></div><strong className="bill-amount">{money(bill.amount)}</strong></div>)}</div></div>}
    {showList && <section className="panel bills-list-panel orb-bills-list"><div className="panel-heading"><div><h2>Bills</h2><p>Your payments in BBD</p></div></div><div className="bill-list-scroll" role="region" aria-label="Scrollable bills" tabIndex={0}><div className="bill-list">{bills.length ? bills.map((bill, index) => <div className="bill-row" key={bill.id || `${bill.name}-${index}`}><span className={`bill-icon ${['blue', 'gold', 'violet', 'green'][index % 4]}`}>▣</span><div className="bill-name"><strong>{bill.name || bill.bill_name || 'Bill'}</strong><span>{bill.provider || 'Local provider'}</span><small className="bill-advice-inline">✦ Review before the next billing cycle.</small></div><div className="bill-due"><span>Due</span><strong>{bill.due || bill.due_date || '—'}</strong></div><strong className="bill-amount">{money(bill.amount)}</strong><button type="button" className="row-arrow" onClick={() => setSelectedBill(bill)} aria-label={`Open ${bill.name || 'bill'} details`}><ChevronRight size={18} /></button></div>) : <div className="finance-loading">No bills have been added yet.</div>}</div></div></section>}
    {selectedBill && <div className="modal-backdrop orb-bill-detail-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSelectedBill(null)}><section className="expense-pop-card orb-bill-detail" role="dialog" aria-modal="true" aria-label={`${selectedBill.name || 'Bill'} details`}><div className="expense-pop-header"><span className="bill-icon blue">▣</span><div><p className="eyebrow">BILL DETAILS</p><h2>{selectedBill.name || selectedBill.bill_name || 'Bill'}</h2><span>{selectedBill.provider || 'Local provider'}</span></div><button type="button" className="icon-button" onClick={() => setSelectedBill(null)} aria-label="Close bill details"><X /></button></div><div className="expense-pop-summary"><div><span>Current bill total</span><strong>{money(selectedBill.amount)}</strong></div><div><span>Due date</span><strong>{selectedBill.due || selectedBill.due_date || 'Not set'}</strong></div></div><div className="internal-ai-advice"><span aria-hidden="true">✦</span><div><strong>Isle advice</strong><p>Continue speaking to ask about usage, savings, comparisons, or this bill’s contribution.</p></div></div></section></div>}
    {saved && <div className="bills-toast" role="status">✓ {saved}</div>}
  </div></section>;
}
