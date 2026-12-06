import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  Home, BadgeDollarSign, Bell, ChevronRight, Droplets, Lightbulb,
  Flame, Gauge, Plus, ReceiptText, ShieldCheck, ShoppingBasket, Sparkles, TrendingUp,
  PiggyBank, WalletCards, X,
} from 'lucide-react';
import './BillsAgent.css';
import './BillsAgentTheme.css';
import ChatBarBills from './ChatBarBills';
import BillsDrillModal from './BillsDrillModal';
import BillsQuickChat from './BillsQuickChat';
import SprigGuide from './SprigGuide';
import { getLiveAccessToken, refreshAccessToken } from './authToken';
import { inferBillType } from './billsCalculations';

const LEGACY_STORAGE_KEY = 'isle_bills_agent_v1';
const LEGACY_DB_MIGRATED_KEY = 'isle_bills_db_migrated_v1';
const PREVIOUS_STORAGE_KEY = 'isle_bills_agent_v2';
const PREVIOUS_DB_MIGRATED_KEY = 'isle_bills_db_migrated_v2';
const STORAGE_KEY = 'isle_bills_agent_v3';
const API_BASE = (import.meta.env.VITE_API_URL || '').trim();

const billsApiRequest = async ({ method = 'get', path, data }) => {
  const send = (token) => axios({
    method,
    url: `${API_BASE}${path}`,
    data,
    headers: { Authorization: `Bearer ${token}` },
  });
  const token = await getLiveAccessToken();
  if (!token) throw new Error('Please sign in again to load your bills.');
  try {
    return await send(token);
  } catch (error) {
    if (![401, 403].includes(error?.response?.status)) throw error;
    const refreshedToken = await refreshAccessToken();
    if (!refreshedToken) throw new Error('Your session expired. Please sign in again.');
    return send(refreshedToken);
  }
};

const readData = () => {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    localStorage.removeItem(LEGACY_DB_MIGRATED_KEY);
    localStorage.removeItem(PREVIOUS_STORAGE_KEY);
    localStorage.removeItem(PREVIOUS_DB_MIGRATED_KEY);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) return { reminders: true, analyses: [], ...saved, bills: [] };
  } catch {
    return { bills: [], reminders: true, analyses: [] };
  }
  return { bills: [], reminders: true, analyses: [] };
};

const money = (value) => new Intl.NumberFormat('en-BB', {
  style: 'currency', currency: 'BBD', minimumFractionDigits: 2,
}).format(Number(value) || 0);

const SIDE_HUSTLE_QUESTIONS = [
  { field: 'skills', question: 'What skills do people already ask you for help with?', placeholder: 'e.g. cooking, repairs, design, bookkeeping' },
  { field: 'interests', question: 'What subjects or activities do you genuinely enjoy?', placeholder: 'e.g. fitness, food, tourism, technology' },
  { field: 'hours', question: 'How much time can you consistently give each week?', options: ['2–4 hours', '5–8 hours', '9–15 hours', '16+ hours'] },
  { field: 'budget', question: 'What is the most you can safely invest to test an idea?', options: ['BBD $0–$50', 'BBD $51–$200', 'BBD $201–$500', 'BBD $500+'] },
  { field: 'workStyle', question: 'Which working style feels most natural?', options: ['Online and independent', 'Working with people', 'Hands-on and practical', 'A flexible mix'] },
];

const LegacyHustleGuideView = ({ plan, loading, error, onToggleTask, onStartTimer }) => {
  const [sectionPage, setSectionPage] = useState(0);
  useEffect(() => setSectionPage(0), [plan?.id]);
  if (loading) return <div className="hustle-loading"><Sparkles size={22} /><strong>Preparing your Guide…</strong></div>;
  if (!plan) return <div className="savings-empty"><span><TrendingUp size={25} /></span><strong>No Guide selected yet</strong><p>Choose an idea first and Isle will build the full business plan and launch itinerary here.</p></div>;
  const completed = plan.tasks.filter((task) => task.completed).length;
  const points = plan.tasks.filter((task) => task.completed).reduce((sum, task) => sum + Number(task.points), 0);
  const sections = plan.guide?.sections || [];
  const pageSize = 4;
  const pageCount = Math.max(1, Math.ceil(sections.length / pageSize));
  const visibleSections = sections.slice(sectionPage * pageSize, sectionPage * pageSize + pageSize);
  return <div className="hustle-guide-view">
    <div className="hustle-plan-hero"><span><TrendingUp size={20} /></span><div><small>YOUR GUIDE</small><h3>{plan.title}</h3><p>{plan.summary}</p></div></div>
    <div className={`hustle-viability ${plan.viabilityBand || 'uncertain'}`}><div><span>Viability signal</span><strong>{plan.viabilityScore ?? plan.guide?.viability?.score ?? '—'}/100 · {plan.viabilityBand || plan.guide?.viability?.band || 'uncertain'}</strong></div><p>{plan.guide?.viability?.verdict}</p><small>Not a profit guarantee. Validate demand, price and actual costs.</small></div>
    <div className="hustle-level"><strong>{points} XP</strong><span>{completed}/{plan.tasks.length} missions · target launch {plan.targetLaunchDate ? new Date(plan.targetLaunchDate).toLocaleDateString('en-BB') : 'to be set'}</span><i><b style={{ width: `${plan.tasks.length ? completed / plan.tasks.length * 100 : 0}%` }} /></i></div>
    <h3 className="guide-heading">Launch itinerary</h3>
    <div className="guide-itinerary">{plan.tasks.map((task) => <article key={task.id} className={task.completed ? 'completed' : ''}><button type="button" onClick={() => onToggleTask(task)} aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`}>{task.completed ? '✓' : '○'}</button><div><strong>{task.title}</strong><p>{task.description}</p><small>Due {task.due_at ? new Date(task.due_at).toLocaleString('en-BB', { dateStyle: 'medium', timeStyle: 'short' }) : 'soon'} · {task.timer_minutes || 30} min focus · +{task.points} XP</small></div><button type="button" className="focus-button" onClick={() => onStartTimer(task)}>{task.timer_started_at ? 'Timer started' : 'Start timer'}</button></article>)}</div>
    <h3 className="guide-heading">Implementation</h3>
    <div className="guide-sections">{visibleSections.map((section, index) => <details key={`${section.title}-${sectionPage}-${index}`} open={index === 0}><summary><span>{sectionPage * pageSize + index + 1}</span><strong>{section.title}</strong></summary><div className="guide-section-body"><h5>Completed for your business</h5><p>{section.content}</p><h5>Recommended implementation</h5><p>{section.advice}</p><h5>Things to achieve</h5><ul>{(section.achievements || []).map((achievement, achievementIndex) => <li key={`${achievement}-${achievementIndex}`}>{achievement}</li>)}</ul></div></details>)}</div>
    <nav className="guide-pagination" aria-label="Business plan sections"><button type="button" disabled={sectionPage === 0} onClick={() => setSectionPage((page) => Math.max(0, page - 1))}>Previous</button><span>Page {sectionPage + 1} of {pageCount} · Sections {sections.length ? sectionPage * pageSize + 1 : 0}–{Math.min(sections.length, (sectionPage + 1) * pageSize)} of {sections.length}</span><button type="button" disabled={sectionPage >= pageCount - 1} onClick={() => setSectionPage((page) => Math.min(pageCount - 1, page + 1))}>Next</button></nav>
    {error && <p className="credit-inline-error">{error}</p>}
  </div>;
};

const MARKET_CATEGORIES = ['Ages 16-25', 'Ages 26-40', 'Ages 41-60', 'Small Businesses', 'Families', 'Tourists', 'Professionals'];

const SectionWorkspace = ({ plan, section, value, onSave, onAssist, onUploadDocument, hideAssistant = false }) => {
  const [draft, setDraft] = useState(value || {});
  const [question, setQuestion] = useState('');
  const [working, setWorking] = useState(false);
  useEffect(() => setDraft(value || {}), [plan.id, section.title, value]);
  const change = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const items = Array.isArray(draft.items) ? draft.items : [];
  const addItem = (shape) => change({ items: [...items, shape] });
  const updateItem = (index, patch) => change({ items: items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) });
  const financial = { price: 0, variableCost: 0, fixedCosts: 0, monthlySales: 0, ...(draft.financial || {}) };
  const contribution = Math.max(0, Number(financial.price) - Number(financial.variableCost));
  const breakEven = contribution > 0 ? Math.ceil(Number(financial.fixedCosts) / contribution) : 0;
  const revenue = Number(financial.price) * Number(financial.monthlySales);
  const profit = revenue - Number(financial.variableCost) * Number(financial.monthlySales) - Number(financial.fixedCosts);
  const ask = async () => { if (!question.trim()) return; setWorking(true); await onAssist(section.title, question); setQuestion(''); setWorking(false); };
  let widget = null;
  if (section.title === 'Problem or customer need') widget = <div className="implementation-widget"><strong>Was I right?</strong><div className="choice-row"><button type="button" className={draft.validated === true ? 'selected' : ''} onClick={() => change({ validated: true })}>Yes</button><button type="button" className={draft.validated === false ? 'selected' : ''} onClick={() => change({ validated: false })}>No</button></div><label>Any other problems or customer needs recognised?<textarea value={draft.otherNeeds || ''} onChange={(event) => change({ otherNeeds: event.target.value })} /></label></div>;
  if (section.title === 'Product or service') widget = <div className="implementation-widget"><strong>Products and services</strong>{items.map((item, index) => <div className="editable-row" key={index}><input value={item.name || ''} placeholder="Product or service" onChange={(event) => updateItem(index, { name: event.target.value })} /><textarea value={item.description || ''} placeholder="Customer outcome" onChange={(event) => updateItem(index, { description: event.target.value })} /></div>)}<button type="button" onClick={() => addItem({ name: '', description: '' })}>+ Add product or service</button></div>;
  if (section.title === 'Target market') widget = <div className="implementation-widget"><strong>Adjust target range</strong><div className="range-grid"><label>Minimum age<input type="range" min="13" max="80" value={draft.minAge || 16} onChange={(event) => change({ minAge: Number(event.target.value) })} /><b>{draft.minAge || 16}</b></label><label>Maximum age<input type="range" min="13" max="80" value={draft.maxAge || 65} onChange={(event) => change({ maxAge: Number(event.target.value) })} /><b>{draft.maxAge || 65}</b></label></div><div className="market-chips">{MARKET_CATEGORIES.map((category) => <button type="button" key={category} className={(draft.categories || []).includes(category) ? 'selected' : ''} onClick={() => change({ categories: (draft.categories || []).includes(category) ? (draft.categories || []).filter((item) => item !== category) : [...(draft.categories || []), category] })}>{category}</button>)}</div><input value={draft.otherCategory || ''} placeholder="Other target category" onChange={(event) => change({ otherCategory: event.target.value })} /></div>;
  if (section.title === 'Revenue streams') widget = <div className="implementation-widget"><strong>Pricing and revenue streams</strong>{items.map((item, index) => <div className="editable-row price-row" key={index}><input value={item.name || ''} placeholder="Product/service" onChange={(event) => updateItem(index, { name: event.target.value })} /><input type="number" min="0" value={item.price || ''} placeholder="BBD price" onChange={(event) => updateItem(index, { price: Number(event.target.value) })} /></div>)}<button type="button" onClick={() => addItem({ name: '', price: '' })}>+ Add priced offer</button></div>;
  if (section.title === 'Startup costs') widget = <div className="implementation-widget"><strong>Editable startup-cost estimate</strong>{items.map((item, index) => <div className="editable-row price-row" key={index}><input value={item.name || ''} placeholder="Cost item" onChange={(event) => updateItem(index, { name: event.target.value })} /><input type="number" min="0" value={item.amount || ''} placeholder="BBD" onChange={(event) => updateItem(index, { amount: Number(event.target.value) })} /></div>)}<button type="button" onClick={() => addItem({ name: '', amount: '' })}>+ Add cost</button><b>Total: {money(items.reduce((sum, item) => sum + Number(item.amount || 0), 0))}</b></div>;
  if (['Financial plan', 'Break-even analysis', 'Funding requirements'].includes(section.title)) widget = <div className="implementation-widget finance-calculator"><strong>Business financial calculator</strong><div className="finance-inputs">{[['price', 'Average selling price'], ['variableCost', 'Variable cost per sale'], ['fixedCosts', 'Monthly fixed costs'], ['monthlySales', 'Expected monthly sales']].map(([field, label]) => <label key={field}>{label}<input type="number" min="0" value={financial[field]} onChange={(event) => change({ financial: { ...financial, [field]: Number(event.target.value) } })} /></label>)}</div><div className="formula-results"><span>Revenue <b>{money(revenue)}</b></span><span>Contribution/sale <b>{money(contribution)}</b></span><span>Break-even <b>{breakEven} sales</b></span><span>Estimated profit <b>{money(profit)}</b></span></div><small>Break-even units = fixed costs / (selling price - variable cost). Profit = revenue - variable costs - fixed costs.</small></div>;
  if (['Operations plan', 'Implementation roadmap'].includes(section.title)) widget = <div className="section-roadmap">{(section.achievements || []).map((task, index) => <div key={index}><span>{index + 1}</span><p>{task}</p><input type="date" value={(draft.roadmapDeadlines || [])[index] || ''} onChange={(event) => { const deadlines = [...(draft.roadmapDeadlines || [])]; deadlines[index] = event.target.value; change({ roadmapDeadlines: deadlines }); }} /></div>)}</div>;
  if (section.title === 'Supporting documents') widget = <div className="implementation-widget"><strong>Business documents</strong><input type="file" accept="image/*,.pdf,.docx,.txt,.csv" onChange={(event) => event.target.files?.[0] && onUploadDocument(event.target.files[0])} />{(plan.documents || []).map((document) => <article key={document.id}><b>{document.file_name}</b><p>{document.ai_summary}</p></article>)}</div>;
  return <>{widget}<div className="task-panel"><h5>Task</h5>{(section.achievements || []).map((task, index) => <label key={index}><input type="checkbox" checked={(draft.completedTasks || []).includes(index)} onChange={() => change({ completedTasks: (draft.completedTasks || []).includes(index) ? (draft.completedTasks || []).filter((item) => item !== index) : [...(draft.completedTasks || []), index] })} /><span>{task}</span></label>)}</div><button type="button" className="save-section-button" onClick={() => onSave(section.title, draft)}>Save section changes</button>{!hideAssistant && <div className="section-assistant"><strong><Sparkles size={15} /> Ask Isle about this section</strong>{(value?.assistantLog || []).slice(-2).map((entry, index) => <div key={index}><small>You: {entry.question}</small><p>{entry.answer}</p></div>)}<div><input value={question} placeholder="Ask a question or request advice" onChange={(event) => setQuestion(event.target.value)} /><button type="button" disabled={working || !question.trim()} onClick={ask}>{working ? 'Thinking...' : 'Ask'}</button></div></div>}</>;
};

const HustleGuideView = ({ plan, loading, error, onToggleTask, onStartTimer, onTaskDeadline, onSaveSection, onAssist, onUploadDocument }) => {
  const [sectionPage, setSectionPage] = useState(0);
  useEffect(() => setSectionPage(0), [plan?.id]);
  if (loading) return <div className="hustle-loading"><Sparkles size={22} /><strong>Preparing your Guide...</strong></div>;
  if (!plan) return null;
  const completed = plan.tasks.filter((task) => task.completed).length;
  const points = plan.tasks.filter((task) => task.completed).reduce((sum, task) => sum + Number(task.points), 0);
  const sections = plan.guide?.sections || [];
  const pageSize = 4;
  const pageCount = Math.max(1, Math.ceil(sections.length / pageSize));
  const visibleSections = sections.slice(sectionPage * pageSize, sectionPage * pageSize + pageSize);
  const revenueItems = plan.sectionState?.['Revenue streams']?.items || [];
  const startupTotal = (plan.sectionState?.['Startup costs']?.items || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const monthlyTarget = revenueItems.reduce((sum, item) => sum + Number(item.price || 0), 0) * 4;
  return <div className="hustle-guide-view">
    <div className="hustle-plan-hero"><span><TrendingUp size={20} /></span><div><small>YOUR GUIDE</small><h3>{plan.title}</h3><p>{plan.summary}</p></div></div>
    <div className="earning-cards"><article><small>STARTER SALE</small><strong>{money(revenueItems[0]?.price || 0)}</strong><span>Editable in Revenue streams</span></article><article><small>MONTHLY TARGET</small><strong>{money(monthlyTarget)}</strong><span>Four sales per priced offer</span></article><article><small>STARTUP ESTIMATE</small><strong>{money(startupTotal)}</strong><span>Editable in Startup costs</span></article></div>
    <div className={`hustle-viability ${plan.viabilityBand || 'uncertain'}`}><div><span>Viability signal</span><strong>{plan.viabilityScore ?? plan.guide?.viability?.score ?? '-'}/100 - {plan.viabilityBand || plan.guide?.viability?.band || 'uncertain'}</strong></div><p>{plan.guide?.viability?.verdict}</p><small>Not a profit guarantee. Validate demand, price and actual costs.</small></div>
    <div className="hustle-level"><strong>{points} XP</strong><span>{completed}/{plan.tasks.length} missions</span><i><b style={{ width: `${plan.tasks.length ? completed / plan.tasks.length * 100 : 0}%` }} /></i></div>
    <h3 className="guide-heading">Launch itinerary</h3>
    <div className="guide-itinerary">{plan.tasks.map((task) => <article key={task.id} className={task.completed ? 'completed' : ''}><button type="button" onClick={() => onToggleTask(task)} aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`}>{task.completed ? '✓' : '○'}</button><div><strong>{task.title}</strong><p>{task.description}</p><small>{task.timer_minutes || 30} min focus - +{task.points} XP</small><label className="deadline-field">Deadline<input type="datetime-local" value={task.due_at ? new Date(task.due_at).toISOString().slice(0, 16) : ''} onChange={(event) => onTaskDeadline(task, event.target.value)} /></label></div><button type="button" className="focus-button" onClick={() => onStartTimer(task)}>{task.timer_started_at ? 'Timer started' : 'Start timer'}</button></article>)}</div>
    <h3 className="guide-heading">Implementation</h3>
    <div className="guide-sections">{visibleSections.map((section, index) => <details key={`${section.title}-${sectionPage}-${index}`} open={index === 0}><summary><span>{sectionPage * pageSize + index + 1}</span><strong>{section.title}</strong></summary><div className="guide-section-body"><h5>Completed for your business</h5><p>{section.content}</p><h5>Recommended implementation</h5><p>{section.advice}</p><SectionWorkspace plan={plan} section={section} value={plan.sectionState?.[section.title]} onSave={onSaveSection} onAssist={onAssist} onUploadDocument={onUploadDocument} /></div></details>)}</div>
    <nav className="guide-pagination"><button type="button" disabled={sectionPage === 0} onClick={() => setSectionPage((page) => Math.max(0, page - 1))}>Previous</button><span>Page {sectionPage + 1} of {pageCount} - Sections {sections.length ? sectionPage * pageSize + 1 : 0}-{Math.min(sections.length, (sectionPage + 1) * pageSize)} of {sections.length}</span><button type="button" disabled={sectionPage >= pageCount - 1} onClick={() => setSectionPage((page) => Math.min(pageCount - 1, page + 1))}>Next</button></nav>
    {error && <p className="credit-inline-error">{error}</p>}
  </div>;
};

const InternalAdvice = ({ children }) => <div className="internal-ai-advice"><Sparkles size={13} /><div><strong>Isle advice</strong><p>{children}</p></div></div>;

const BillsAgent = ({ incomeOnly = false } = {}) => {
  const navigate = useNavigate();
  const [data, setData] = useState(readData);
  const [billPage, setBillPage] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState('');
  const [showTools, setShowTools] = useState(false);
  const [showMiniChat, setShowMiniChat] = useState(false);
  const [activeDrill, setActiveDrill] = useState(null);
  const [showBillDrillPicker, setShowBillDrillPicker] = useState(false);
  const [linkedBill, setLinkedBill] = useState(null);
  const [selectedExpenseBill, setSelectedExpenseBill] = useState(null);
  const [expensePage, setExpensePage] = useState(0);
  const [showSavings, setShowSavings] = useState(false);
  const [savingsTab, setSavingsTab] = useState('saved');
  const [financialSummary, setFinancialSummary] = useState(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState('');
  const [incomeForm, setIncomeForm] = useState({ name: '', monthlyAmount: '' });
  const [budgetInput, setBudgetInput] = useState('');
  const [goalForm, setGoalForm] = useState({ name: '', reason: '', targetAmount: '', targetDate: '' });
  const [hustleStep, setHustleStep] = useState(0);
  const [hustleAnswers, setHustleAnswers] = useState({});
  const [hustleDraft, setHustleDraft] = useState('');
  const [hustleIdeas, setHustleIdeas] = useState([]);
  const [hustleSessionId, setHustleSessionId] = useState(null);
  const [hustlePlan, setHustlePlan] = useState(null);
  const [hustleGuides, setHustleGuides] = useState([]);
  const [hustleStarted, setHustleStarted] = useState(false);
  const [hustleLoading, setHustleLoading] = useState(false);
  const [hustleError, setHustleError] = useState('');
  const [showIncome, setShowIncome] = useState(incomeOnly);
  const [showCreditMonitor, setShowCreditMonitor] = useState(false);
  const [creditHealth, setCreditHealth] = useState(null);
  const [creditHealthLoading, setCreditHealthLoading] = useState(false);
  const [creditHealthError, setCreditHealthError] = useState('');
  const [creditAnswers, setCreditAnswers] = useState({});
  const [incomeTab, setIncomeTab] = useState('active');
  const [verifyingTaxIds, setVerifyingTaxIds] = useState([]);
  const [form, setForm] = useState({ name: '', provider: '', amount: '', due: '' });

  const total = useMemo(() => data.bills.reduce((sum, bill) => sum + Number(bill.amount || 0), 0), [data.bills]);
  const billsPerPage = 4;
  const billPageCount = Math.max(1, Math.ceil(data.bills.length / billsPerPage));
  const visibleBills = data.bills.slice(billPage * billsPerPage, billPage * billsPerPage + billsPerPage);
  useEffect(() => setBillPage((page) => Math.min(page, billPageCount - 1)), [billPageCount]);
  const averageBill = data.bills.length ? total / data.bills.length : 0;
  const syncedBills = Number(financialSummary?.monthlyBills ?? total);
  const syncedIncome = Number(financialSummary?.monthlyIncome || 0);
  const syncedOtherExpenses = Number(financialSummary?.additionalExpensesTotal || 0);
  const syncedSavings = Number(financialSummary?.calculatedSavings ?? (syncedIncome - syncedBills - syncedOtherExpenses));
  const incomeSourceCount = financialSummary?.incomeSources?.length || 0;
  const goalCount = financialSummary?.goals?.length || 0;
  const largestBill = data.bills.reduce((largest, bill) => Number(bill.amount || 0) > Number(largest?.amount || 0) ? bill : largest, null);
  const billIncomeRatio = syncedIncome > 0 ? syncedBills / syncedIncome : null;
  const suggestedTransfer = Math.max(0, Math.min(syncedSavings, syncedIncome * .1));
  const primaryGoal = financialSummary?.goals?.[0];
  const billAdvice = (bill) => {
    if (bill.sourceType === 'leisure_accommodation') return `This accommodation estimate uses the provider's nightly rate multiplied by the number of days in your trip. Confirm the dates before committing to the stay.`;
    if (bill.sourceType === 'leisure_activity') return `Keep this activity only if it fits the trip budget after accommodation and essential spending; verify whether the provider price is per person.`;
    const type = inferBillType(bill);
    const share = total > 0 ? Number(bill.amount || 0) / total * 100 : 0;
    if (type === 'grocery') return `This grocery bill is ${share.toFixed(0)}% of monthly bills. Use Grocery Planner to set a weekly limit and turn receipt items into a realistic shopping plan.`;
    if (type === 'water') return `Compare usage with the previous bill and check high-flow fixtures. This payment is ${share.toFixed(0)}% of tracked monthly bills.`;
    if (type === 'electricity') return `Review the highest-use appliances first and compare kWh, not only price. This bill contributes ${share.toFixed(0)}% of the monthly total.`;
    if (type === 'gas') return `Track fuel usage per appliance and refill period. This bill contributes ${share.toFixed(0)}% of the monthly total.`;
    return `${money(bill.amount)} is ${share.toFixed(0)}% of tracked monthly bills. Check the due date, recurring price and whether a lower plan is available.`;
  };
  const selectedExpenseItems = useMemo(
    () => selectedExpenseBill
      ? (data.analyses || []).filter((item) => ['appliance', 'grocery_item'].includes(item?.type) && item?.billId === selectedExpenseBill.id)
      : [],
    [data.analyses, selectedExpenseBill]
  );
  const expensesPerPage = 4;
  const expensePageCount = Math.max(1, Math.ceil(selectedExpenseItems.length / expensesPerPage));
  const visibleExpenseItems = selectedExpenseItems.slice(expensePage * expensesPerPage, expensePage * expensesPerPage + expensesPerPage);
  useEffect(() => setExpensePage(0), [selectedExpenseBill?.id]);
  useEffect(() => setExpensePage((page) => Math.min(page, expensePageCount - 1)), [expensePageCount]);

  const save = (nextOrUpdater) => {
    setData((current) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(current) : nextOrUpdater;
      const { bills: _databaseBills, ...browserPreferences } = next;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(browserPreferences));
      return next;
    });
  };

  const decorateDbBill = (bill) => {
    const type = inferBillType(bill);
    const leisureAccommodation = bill.sourceType === 'leisure_accommodation';
    const leisureActivity = bill.sourceType === 'leisure_activity';
    return {
      ...bill,
      type,
      icon: leisureAccommodation ? 'accommodation' : leisureActivity ? 'activity' : type === 'water' ? 'water' : type === 'electricity' ? 'energy' : type === 'gas' ? 'gas' : type === 'grocery' ? 'grocery' : 'mobile',
      color: leisureAccommodation ? 'blue' : leisureActivity ? 'green' : type === 'water' ? 'blue' : type === 'electricity' ? 'gold' : type === 'gas' ? 'coral' : type === 'grocery' ? 'green' : 'violet',
    };
  };

  const persistBillToDatabase = async (bill) => {
    const type = inferBillType(bill);
    const response = await billsApiRequest({ method: 'post', path: '/api/bills', data: {
      type,
      billName: bill.name,
      provider: bill.provider,
      amount: bill.amount,
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(bill.due || '')) ? bill.due : null,
      usage: bill.usage,
      usageUnit: bill.usageUnit,
      previousAmount: bill.previousAmount,
      reminderEnabled: bill.reminderEnabled,
      ocrToJson: bill.ocrToJson,
      householdSize: bill.householdSize,
    } });
    return decorateDbBill(response.data?.data || bill);
  };

  useEffect(() => {
    if (incomeOnly) return undefined;
    let active = true;
    let retryTimer = null;
    const loadBills = async () => {
      try {
        const [response, simulationsResponse] = await Promise.all([
          billsApiRequest({ path: '/api/bills' }),
          billsApiRequest({ path: '/api/bills/simulations' }),
        ]);
        const databaseBills = Array.isArray(response.data?.data)
          ? response.data.data.map(decorateDbBill)
          : [];
        const databaseSimulations = Array.isArray(simulationsResponse.data?.data) ? simulationsResponse.data.data : [];

        if (active) {
          setFinanceError('');
          save((current) => ({
            ...current,
            bills: databaseBills,
            analyses: [
              ...databaseSimulations,
              ...(current.analyses || []).filter((item) => !['appliance', 'grocery_item'].includes(item?.type)),
            ].slice(0, 100),
          }));
        }
      } catch (error) {
        console.warn('Unable to load database bills:', error);
        if (active) {
          setFinanceError(error?.response?.data?.error || error.message || 'Unable to load bills. Reconnecting...');
          retryTimer = window.setTimeout(loadBills, 5000);
        }
      }
    };
    const recover = () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      loadBills();
    };
    loadBills();
    window.addEventListener('focus', recover);
    window.addEventListener('online', recover);
    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('focus', recover);
      window.removeEventListener('online', recover);
    };
  }, [incomeOnly]);

  useEffect(() => {
    if (!selectedExpenseBill) return undefined;
    const pending = selectedExpenseItems.filter((item) => item.type === 'grocery_item' && item.id && !String(item.inputs?.taxNote || '').includes('Verified:'));
    if (!pending.length) return undefined;
    let active = true;
    setVerifyingTaxIds((current) => [...new Set([...current, ...pending.map((item) => item.id)])]);
    Promise.allSettled(pending.map(async (item) => {
      const response = await billsApiRequest({ method: 'post', path: `/api/bills/simulations/grocery/${item.id}/verify-tax` });
      if (!active || !response.data?.data) return;
      save((current) => ({
        ...current,
        analyses: (current.analyses || []).map((analysis) => analysis.id === item.id ? response.data.data : analysis),
      }));
    })).finally(() => {
      if (active) setVerifyingTaxIds((current) => current.filter((id) => !pending.some((item) => item.id === id)));
    });
    return () => { active = false; };
  }, [selectedExpenseBill?.id, selectedExpenseItems]);

  const flash = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  };

  const loadCreditHealth = async () => {
    setCreditHealthLoading(true);
    setCreditHealthError('');
    try {
      const response = await billsApiRequest({ path: '/api/bills/credit-health' });
      const assessment = response.data?.data;
      setCreditHealth(assessment);
      setCreditAnswers(Object.fromEntries((assessment?.questions || []).map(({ field }) => [field, assessment?.known?.[field] ?? ''])));
    } catch (error) {
      setCreditHealthError(error?.response?.data?.error || error.message || 'Unable to calculate credit health.');
    } finally { setCreditHealthLoading(false); }
  };

  const openCreditHealth = () => {
    setShowCreditMonitor(true);
    loadCreditHealth();
  };

  const loadFinancialSummary = async () => {
    setFinanceLoading(true); setFinanceError('');
    try {
      const response = await billsApiRequest({ path: '/api/bills/financial-summary' });
      setFinancialSummary(response.data?.data);
      setBudgetInput(response.data?.data?.budgetLimit ?? '');
    } catch (error) { setFinanceError(error?.response?.data?.error || error.message || 'Unable to calculate savings.'); }
    finally { setFinanceLoading(false); }
  };
  useEffect(() => { loadFinancialSummary(); }, []);

  const openSavingsPlanner = (tab = 'saved') => { setSavingsTab(tab); setShowSavings(true); loadFinancialSummary(); };
  const saveFinanceItem = async (event) => {
    event.preventDefault(); setFinanceLoading(true); setFinanceError('');
    try {
      const response = await billsApiRequest({ method: 'post', path: '/api/bills/income-sources', data: { name: incomeForm.name, monthlyAmount: Number(incomeForm.monthlyAmount) } });
      setFinancialSummary(response.data?.data); setIncomeForm({ name: '', monthlyAmount: '' });
      flash('Income added and savings recalculated');
    } catch (error) { setFinanceError(error?.response?.data?.error || error.message); }
    finally { setFinanceLoading(false); }
  };
  const saveBudget = async (event) => {
    event.preventDefault(); setFinanceLoading(true); setFinanceError('');
    try { const response = await billsApiRequest({ method: 'put', path: '/api/bills/budget', data: { spendingLimit: Number(budgetInput) } }); setFinancialSummary(response.data?.data); flash('Monthly budget saved'); }
    catch (error) { setFinanceError(error?.response?.data?.error || error.message); } finally { setFinanceLoading(false); }
  };
  const saveGoal = async (event) => {
    event.preventDefault(); setFinanceLoading(true); setFinanceError('');
    try { const response = await billsApiRequest({ method: 'post', path: '/api/bills/savings-goals', data: { ...goalForm, targetAmount: Number(goalForm.targetAmount), targetDate: goalForm.targetDate || null } }); setFinancialSummary(response.data?.data); setGoalForm({ name: '', reason: '', targetAmount: '', targetDate: '' }); flash('Savings goal created'); }
    catch (error) { setFinanceError(error?.response?.data?.error || error.message); } finally { setFinanceLoading(false); }
  };

  const loadHustlePlan = async () => {
    setHustleLoading(true); setHustleError('');
    try { const response = await billsApiRequest({ path: '/api/bills/side-hustle/plan' }); setHustlePlan(response.data?.data || null); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); }
    finally { setHustleLoading(false); }
  };
  const loadHustleGuides = async (preserveSelection = false) => {
    setHustleLoading(true); setHustleError(''); if (!preserveSelection) setHustlePlan(null);
    try { const response = await billsApiRequest({ path: '/api/bills/side-hustle/guides' }); setHustleGuides(response.data?.data || []); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); }
    finally { setHustleLoading(false); }
  };
  const openHustleGuide = async (guideId) => {
    setHustleLoading(true); setHustleError('');
    try { const response = await billsApiRequest({ path: `/api/bills/side-hustle/guides/${guideId}` }); setHustlePlan(response.data?.data); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); }
    finally { setHustleLoading(false); }
  };
  const startBrainstormWorkflow = () => {
    setHustleStep(0); setHustleAnswers({}); setHustleDraft(''); setHustleIdeas([]); setHustleSessionId(null); setHustlePlan(null); setHustleError(''); setHustleStarted(true);
  };
  const answerHustleQuestion = async (answer) => {
    const question = SIDE_HUSTLE_QUESTIONS[hustleStep]; if (!question || !String(answer).trim()) return;
    const nextAnswers = { ...hustleAnswers, [question.field]: String(answer).trim() };
    setHustleAnswers(nextAnswers); setHustleDraft('');
    if (hustleStep < SIDE_HUSTLE_QUESTIONS.length - 1) return setHustleStep((step) => step + 1);
    setHustleLoading(true); setHustleError('');
    try { const response = await billsApiRequest({ method: 'post', path: '/api/bills/side-hustle/ideas', data: { answers: nextAnswers } }); setHustleIdeas(response.data?.data?.ideas || []); setHustleSessionId(response.data?.data?.sessionId); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); }
    finally { setHustleLoading(false); }
  };
  const chooseHustleIdea = async (idea) => {
    setHustleLoading(true); setHustleError('');
    try { const response = await billsApiRequest({ method: 'post', path: '/api/bills/side-hustle/plan', data: { idea, sessionId: hustleSessionId } }); setHustlePlan(response.data?.data); setIncomeTab('guide'); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); }
    finally { setHustleLoading(false); }
  };
  const toggleHustleTask = async (task) => {
    const completed = !task.completed;
    setHustlePlan((plan) => ({ ...plan, tasks: plan.tasks.map((item) => item.id === task.id ? { ...item, completed } : item) }));
    try { await billsApiRequest({ method: 'patch', path: `/api/bills/side-hustle/tasks/${task.id}`, data: { completed } }); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); loadHustlePlan(); }
  };
  const startHustleTimer = async (task) => {
    try {
      const response = await billsApiRequest({ method: 'patch', path: `/api/bills/side-hustle/tasks/${task.id}`, data: { completed: task.completed, startTimer: true } });
      setHustlePlan((plan) => ({ ...plan, tasks: plan.tasks.map((item) => item.id === task.id ? { ...item, timer_started_at: response.data?.data?.timer_started_at || new Date().toISOString() } : item) }));
      flash(`${task.timer_minutes || 30}-minute focus timer started`);
    } catch (error) { setHustleError(error?.response?.data?.error || error.message); }
  };
  const setHustleTaskDeadline = async (task, dueAt) => {
    setHustlePlan((plan) => ({ ...plan, tasks: plan.tasks.map((item) => item.id === task.id ? { ...item, due_at: dueAt } : item) }));
    try { await billsApiRequest({ method: 'patch', path: `/api/bills/side-hustle/tasks/${task.id}`, data: { completed: task.completed, dueAt } }); }
    catch (error) { setHustleError(error?.response?.data?.error || error.message); }
  };
  const saveHustleSection = async (sectionTitle, sectionData) => {
    try {
      const response = await billsApiRequest({ method: 'put', path: `/api/bills/side-hustle/guides/${hustlePlan.id}/sections/${encodeURIComponent(sectionTitle)}`, data: { data: sectionData } });
      setHustlePlan((plan) => ({ ...plan, sectionState: { ...(plan.sectionState || {}), [sectionTitle]: response.data?.data || sectionData } }));
      flash(`${sectionTitle} saved`);
    } catch (error) { setHustleError(error?.response?.data?.error || error.message); }
  };
  const assistHustleSection = async (sectionTitle, question) => {
    const planId = hustlePlan.id;
    try {
      const response = await billsApiRequest({ method: 'post', path: `/api/bills/side-hustle/guides/${planId}/sections/${encodeURIComponent(sectionTitle)}/assist`, data: { question } });
      setHustlePlan((plan) => plan?.id === planId ? ({ ...plan, sectionState: { ...(plan.sectionState || {}), [sectionTitle]: { ...(plan.sectionState?.[sectionTitle] || {}), assistantLog: response.data?.assistantLog || [] } } }) : plan);
      return response.data?.data;
    } catch (error) { const message = error?.response?.data?.error || error.message; setHustleError(message); return { error: message }; }
  };
  const uploadHustleDocument = async (file) => {
    const payload = new FormData(); payload.append('document', file);
    try {
      const response = await billsApiRequest({ method: 'post', path: `/api/bills/side-hustle/guides/${hustlePlan.id}/documents`, data: payload });
      setHustlePlan((plan) => ({ ...plan, documents: [response.data?.data, ...(plan.documents || [])] }));
      flash('Document read and added to the Guide');
    } catch (error) { setHustleError(error?.response?.data?.error || error.message); }
  };

  const submitCreditQuestionnaire = async (event) => {
    event.preventDefault();
    setCreditHealthLoading(true);
    setCreditHealthError('');
    try {
      const payload = Object.fromEntries(Object.entries({ ...(creditHealth?.known || {}), ...creditAnswers }).map(([field, value]) => [field, Number(value)]));
      const response = await billsApiRequest({ method: 'post', path: '/api/bills/credit-health/questionnaire', data: payload });
      setCreditHealth(response.data?.data);
      flash('Credit health updated from your latest answers');
    } catch (error) {
      setCreditHealthError(error?.response?.data?.error || error.message || 'Unable to save the questionnaire.');
    } finally { setCreditHealthLoading(false); }
  };

  const addBill = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.amount || !form.due) return;
    const bill = {
      id: crypto.randomUUID?.() || String(Date.now()),
      ...form,
      amount: Number(form.amount),
      icon: 'mobile',
      color: 'green',
    };
    try {
      const savedBill = await persistBillToDatabase({ ...bill, type: 'other' });
      save((current) => ({ ...current, bills: [savedBill, ...current.bills] }));
      setForm({ name: '', provider: '', amount: '', due: '' });
      setShowAdd(false);
      flash('Bill saved to your monthly plan');
    } catch (error) {
      flash(error?.response?.data?.error || error.message || 'Unable to save bill');
    }
  };

  const askBillsAgent = (prompt) => navigate('/chat', {
    state: { selectedAgent: 'Bills', prefill: prompt },
  });

  const iconFor = (type) => type === 'water'
    ? <Droplets size={20} />
    : type === 'energy'
      ? <Lightbulb size={20} />
      : type === 'gas'
        ? <Flame size={20} />
      : type === 'grocery'
        ? <ShoppingBasket size={20} />
      : type === 'accommodation'
        ? <Home size={20} />
      : type === 'activity'
        ? <Sparkles size={20} />
      : <ReceiptText size={20} />;

  const saveDrillBill = async (bill) => {
    try {
      const savedBill = await persistBillToDatabase(bill);
      save((current) => ({ ...current, bills: [savedBill, ...current.bills] }));
      flash(`${bill.name} bill saved to the database${bill.reminderEnabled ? ' with a reminder' : ''}`);
      return savedBill;
    } catch (error) {
      flash(error?.response?.data?.error || error.message || 'Unable to save bill');
      throw error;
    }
  };

  const saveDrillAnalysis = async (analysis) => {
    if (['appliance', 'grocery_item'].includes(analysis.type)) {
      try {
        const response = await billsApiRequest({ method: 'post', path: '/api/bills/simulations', data: {
          billId: analysis.billId,
          utilityType: analysis.utilityType || inferBillType(linkedBill),
          inputs: analysis.inputs,
        } });
        const savedAnalysis = response.data?.data || analysis;
        save((current) => ({ ...current, analyses: [savedAnalysis, ...(current.analyses || [])].slice(0, 100) }));
        flash(analysis.type === 'grocery_item' ? 'Grocery item contribution saved' : 'Appliance contribution saved and recalibrated');
        return savedAnalysis;
      } catch (error) {
        flash(error?.response?.data?.error || error.message || 'Unable to save appliance contribution');
        throw error;
      }
      return;
    }
    save((current) => ({ ...current, analyses: [analysis, ...(current.analyses || [])].slice(0, 100) }));
    flash(analysis.type === 'groceries' ? 'Grocery drill saved' : 'Utility drill saved');
  };

  const incomeCard = showIncome && (
        <div className={incomeOnly ? "orb-income-card-container" : "modal-backdrop savings-pop-backdrop"} onMouseDown={(event) => !incomeOnly && event.target === event.currentTarget && setShowIncome(false)}>
          <section className="savings-pop-card income-planner-card" role={incomeOnly ? "region" : "dialog"} aria-modal={incomeOnly ? undefined : true} aria-label="Income Sources">
            <div className="modal-title">
              <div><p className="eyebrow">INCOME</p><h2>Income Sources</h2></div>
              {!incomeOnly && <button type="button" className="icon-button" onClick={() => setShowIncome(false)} aria-label="Close income sources"><X /></button>}
            </div>
            <div className="savings-tabs income-tabs" role="tablist" aria-label="Income views">
              <button type="button" role="tab" aria-selected={incomeTab === 'active'} className={incomeTab === 'active' ? 'active' : ''} onClick={() => setIncomeTab('active')}>Active</button>
              <button type="button" role="tab" aria-selected={incomeTab === 'ideas'} className={incomeTab === 'ideas' ? 'active' : ''} onClick={() => { setIncomeTab('ideas'); setHustleStarted(false); setHustlePlan(null); setHustleIdeas([]); setHustleStep(0); setHustleAnswers({}); setHustleDraft(''); setHustleSessionId(null); }}>Ideas</button>
              <button type="button" role="tab" aria-selected={incomeTab === 'guide'} className={incomeTab === 'guide' ? 'active' : ''} onClick={() => { setIncomeTab('guide'); loadHustleGuides(); }}>Guide</button>
              <button type="button" role="tab" aria-selected={incomeTab === 'sprig'} className={incomeTab === 'sprig' ? 'active' : ''} onClick={() => { setIncomeTab('sprig'); loadHustleGuides(true); }}>Sprig</button>
            </div>
            {incomeTab === 'active' ? (
              <div className="income-manager">
                <div className="auto-savings-total"><span>Total monthly income</span><strong>{money(financialSummary?.monthlyIncome)}</strong><small>Used automatically in the savings calculation.</small></div>
                <form className="mini-finance-form" onSubmit={saveFinanceItem}><strong>Add an income source</strong><div><input placeholder="Salary or side hustle" value={incomeForm.name} onChange={(e) => setIncomeForm({ ...incomeForm, name: e.target.value })} required /><input type="number" min="0" step="0.01" placeholder="Monthly amount" value={incomeForm.monthlyAmount} onChange={(e) => setIncomeForm({ ...incomeForm, monthlyAmount: e.target.value })} required /><button disabled={financeLoading}>Add</button></div></form>
                <div className="income-source-list">{(financialSummary?.incomeSources || []).map((source) => <div key={source.id}><span>{source.name}</span><strong>{money(source.monthlyAmount)}</strong></div>)}{!financialSummary?.incomeSources?.length && <p>No income sources recorded yet.</p>}</div>
                {financeError && <p className="credit-inline-error">{financeError}</p>}
              </div>
            ) : incomeTab === 'sprig' ? <SprigGuide plan={hustlePlan} guides={hustleGuides} loading={hustleLoading} error={hustleError} onSelectGuide={openHustleGuide} onAsk={assistHustleSection} onOpenGuide={() => setIncomeTab('guide')} onIdeas={() => { setIncomeTab('ideas'); startBrainstormWorkflow(); }} onToggleTask={toggleHustleTask} onStartTimer={startHustleTimer} renderSection={(section) => <SectionWorkspace plan={hustlePlan} section={section} value={hustlePlan.sectionState?.[section.title]} onSave={saveHustleSection} onAssist={assistHustleSection} onUploadDocument={uploadHustleDocument} hideAssistant />} /> : incomeTab === 'guide' ? (<>{
              hustlePlan ? <><button type="button" className="guide-back-button" onClick={() => setHustlePlan(null)}>← All Guides</button><HustleGuideView plan={hustlePlan} loading={hustleLoading} error={hustleError} onToggleTask={toggleHustleTask} onStartTimer={startHustleTimer} onTaskDeadline={setHustleTaskDeadline} onSaveSection={saveHustleSection} onAssist={assistHustleSection} onUploadDocument={uploadHustleDocument} /></> : <div className="guide-library">{hustleLoading ? <div className="hustle-loading"><Sparkles size={22} /><strong>Loading your Guides…</strong></div> : hustleGuides.map((guide) => <button type="button" key={guide.id} onClick={() => openHustleGuide(guide.id)}><span><TrendingUp size={18} /></span><div><strong>{guide.title}</strong><p>{guide.summary}</p><small>{guide.viabilityScore ?? '—'}/100 · {guide.viabilityBand || 'uncertain'} · launch {guide.targetLaunchDate ? new Date(guide.targetLaunchDate).toLocaleDateString('en-BB') : 'not set'}</small></div><ChevronRight size={18} /></button>)}{!hustleLoading && !hustleGuides.length && <div className="savings-empty"><span><TrendingUp size={25} /></span><strong>No Guides yet</strong><p>Brainstorm an idea and select it to create your first complete Guide.</p></div>}{hustleError && <p className="credit-inline-error">{hustleError}</p>}</div>
              }</>) : (
              <div className="hustle-helper">
                {hustleLoading && <div className="hustle-loading"><Sparkles size={22} /><strong>Building your next step…</strong></div>}
                {!hustleLoading && hustlePlan ? (() => { const completed = hustlePlan.tasks.filter((task) => task.completed).length; const points = hustlePlan.tasks.filter((task) => task.completed).reduce((sum, task) => sum + Number(task.points), 0); return <div className="hustle-plan-doc"><div className="hustle-plan-hero"><span><TrendingUp size={20} /></span><div><small>ACTIVE BUSINESS QUEST</small><h3>{hustlePlan.title}</h3><p>{hustlePlan.summary}</p></div></div><div className="hustle-level"><strong>{points} XP</strong><span>{completed}/{hustlePlan.tasks.length} missions complete</span><i><b style={{ width: `${hustlePlan.tasks.length ? completed / hustlePlan.tasks.length * 100 : 0}%` }} /></i></div>{[...new Set(hustlePlan.tasks.map((task) => task.phase))].map((phase) => <section key={phase}><h4><span>{phase}</span>{hustlePlan.tasks.find((task) => task.phase === phase)?.phase_title}</h4>{hustlePlan.tasks.filter((task) => task.phase === phase).map((task) => <button type="button" key={task.id} className={task.completed ? 'completed' : ''} onClick={() => toggleHustleTask(task)}><i>{task.completed ? '✓' : '○'}</i><span><strong>{task.title}</strong><small>{task.description}</small></span><b>+{task.points} XP</b></button>)}</section>)}</div>; })() : !hustleLoading && hustleIdeas.length ? <div className="hustle-ideas"><div className="hustle-chat-bubble bot">I matched these ideas to your skills, interests, time and safe test budget. Pick one to generate your business quest.</div>{hustleIdeas.map((idea, index) => <button type="button" key={`${idea.title}-${index}`} onClick={() => chooseHustleIdea(idea)}><span>{index + 1}</span><div><strong>{idea.title}</strong><p>{idea.pitch}</p><small>{idea.startupCost} · {idea.fit}</small><em>First move: {idea.firstCustomer}</em></div><ChevronRight size={18} /></button>)}</div> : !hustleLoading && !hustleStarted ? <div className="savings-empty"><span><Lightbulb size={25} /></span><strong>Find a side hustle that fits you</strong><p>Answer five quick questions inside this card, then choose an idea to unlock an interactive business quest.</p><button className="primary-button" onClick={() => setHustleStarted(true)}>Brainstorm ideas</button></div> : !hustleLoading && (() => { const question = SIDE_HUSTLE_QUESTIONS[hustleStep]; return <div className="hustle-chat"><div className="hustle-chat-bubble bot"><Sparkles size={15} /> {question.question}</div>{Object.entries(hustleAnswers).map(([field, answer]) => <div className="hustle-chat-bubble user" key={field}>{answer}</div>)}{question.options ? <div className="hustle-options">{question.options.map((option) => <button type="button" key={option} onClick={() => answerHustleQuestion(option)}>{option}</button>)}</div> : <form onSubmit={(event) => { event.preventDefault(); answerHustleQuestion(hustleDraft); }}><input autoFocus placeholder={question.placeholder} value={hustleDraft} onChange={(event) => setHustleDraft(event.target.value)} /><button>Send</button></form>}<small>Question {hustleStep + 1} of {SIDE_HUSTLE_QUESTIONS.length}</small></div>; })()}
                {hustleError && <p className="credit-inline-error">{hustleError}</p>}
              </div>
            )}
          </section>
        </div>
      );

  if (incomeOnly) return <section className="bills-page orb-bills-component"><div className="bills-shell orb-bills-shell">{incomeCard}</div></section>;

  return (
    <main className="bills-page">
      <header className="bills-topbar">
        <button className="leisure-home-button" onClick={() => navigate('/chat')} title="Home" aria-label="Home"><Home size={18} strokeWidth={2.4} aria-hidden="true" /></button>
        {false && <div className="topbar-actions">
          <button className="bills-tools-button" onClick={() => setShowTools(true)}><Sparkles size={17} /><span>Money tools</span></button>
          <span className="country-pill">🇧🇧 <span>Barbados</span></span>
          <button className="icon-button" aria-label="Notifications"><Bell size={20} /></button>
          <span className="avatar">TG</span>
        </div>}
      </header>

      <section className="bills-shell">
        <div className="welcome-row">
          <div>
            <p className="eyebrow"><Sparkles size={15} /> BILLS AGENT</p>
            <h1>Let’s make every dollar count.</h1>
            <p>Your money companion for bills, savings and smarter earning.</p>
          </div>
          <button className="primary-button" onClick={() => setShowBillDrillPicker(true)}><Plus size={18} /> Add a bill</button>
        </div>

        <div className="summary-grid">
          <article className="balance-card">
            <div className="summary-label"><WalletCards size={19} /> Total Monthly Bills</div>
            <strong>{money(total)}</strong>
            <span>{data.bills.length} bill{data.bills.length === 1 ? '' : 's'}</span>
            <div className="progress-track"><i style={{ width: `${Math.min(100, total / 18)}%` }} /></div>
            <small>Keep bills below your personal monthly target.</small>
            <InternalAdvice key={`advice-v3-bills-${largestBill?.id || 'none'}-${largestBill?.amount || 0}`}>{largestBill ? `Start with ${largestBill.name}, your largest tracked payment. Review its usage or plan before the next billing cycle and aim for a 10% reduction; that would free about ${money(Number(largestBill.amount || 0) * .1)} each month without changing every bill at once.` : 'Add the recurring payments you cannot avoid first, then Isle can prioritise the best bill to reduce.'}</InternalAdvice>
            <button type="button" className="text-button" onClick={openCreditHealth}><ShieldCheck size={16} /> Monitor credit impact</button>
          </article>
          <article className="insight-card savings-card">
            <div className="insight-icon"><PiggyBank size={22} /></div>
            <div>
              <span>SAVINGS</span>
              <strong>Track what you save</strong>
              <p>Review saved amounts and build savings goals.</p>
              <InternalAdvice key={`advice-v3-savings-${syncedIncome}-${syncedBills}-${syncedSavings}-${goalCount}`}>{!financialSummary && financeLoading ? 'Reviewing cash flow and savings goals…' : syncedSavings > 0 ? `Automate ${money(suggestedTransfer)} after each month’s income arrives${primaryGoal ? ` toward “${primaryGoal.name}”` : ' into a named emergency or short-term goal'}. This amount is supported by the current cash-flow margin while leaving room for unrecorded spending.` : `Pause new savings commitments and reduce one flexible expense first. The current records do not show a reliable monthly surplus to transfer.`}</InternalAdvice>
            </div>
            <button onClick={() => openSavingsPlanner('saved')} aria-label="Open savings"><ChevronRight /></button>
          </article>
          <article className="insight-card income-card">
            <div className="insight-icon"><BadgeDollarSign size={22} /></div>
            <div>
              <span>INCOME SOURCES</span>
              <strong>Manage your earnings</strong>
              <p>Keep salary, side hustles and other income in one view.</p>
              <InternalAdvice key={`advice-v3-income-${syncedIncome}-${incomeSourceCount}-${syncedBills}`}>{!financialSummary && financeLoading ? 'Reviewing income stability and bill affordability…' : syncedIncome <= 0 ? 'Add the most dependable income source first so Isle can judge affordability before suggesting new commitments.' : billIncomeRatio > .5 ? 'Bills are absorbing a high share of recorded income. Prioritise increasing dependable earnings or renegotiating the largest bill before taking on another fixed payment.' : incomeSourceCount === 1 ? 'Current bills appear manageable, but all recorded earnings depend on one source. Protect that income and validate one small secondary source before relying on it in the budget.' : 'Current bills appear manageable across the recorded income sources. Keep the most dependable source assigned to fixed bills and direct variable earnings toward savings and goals.'}</InternalAdvice>
            </div>
            <button onClick={() => { setIncomeTab('active'); setShowIncome(true); loadFinancialSummary(); }} aria-label="Review income sources"><ChevronRight /></button>
          </article>
        </div>

        <div className="content-grid" style={{ gridTemplateColumns: '1fr' }}>
          <section className="panel bills-list-panel">
            <div className="panel-heading">
              <div><h2>Bills</h2><p>Your payments in BBD</p></div>
              <button className="text-button" onClick={() => setShowBillDrillPicker(true)}>Add new</button>
            </div>
            <div className="bill-list-scroll" role="region" aria-label="Scrollable bills" tabIndex={0}>
            <div className="bill-list">
              {visibleBills.map((bill) => (
                <div className="bill-row" key={bill.id}>
                  <span className={`bill-icon ${bill.color}`}>{iconFor(bill.icon)}</span>
                  <div className="bill-name"><strong>{bill.name}</strong><span>{bill.provider || 'Local provider'}</span><small className="bill-advice-inline"><Sparkles size={10} /> {billAdvice(bill)}</small></div>
                  <div className="bill-due"><span>Due</span><strong>{bill.due}</strong></div>
                  <strong className="bill-amount">{money(bill.amount)}</strong>
                  <button className="row-arrow" onClick={() => setSelectedExpenseBill(bill)} aria-label={`Open ${bill.name} expense details`}><ChevronRight size={18} /></button>
                </div>
              ))}
            </div>
            </div>
            <nav className="bills-pagination" aria-label="Bills pagination">
              <button type="button" disabled={billPage === 0} onClick={() => setBillPage((page) => Math.max(0, page - 1))}>Previous</button>
              <span>Page {billPage + 1} of {billPageCount} · Bills {data.bills.length ? billPage * billsPerPage + 1 : 0}–{Math.min(data.bills.length, (billPage + 1) * billsPerPage)} of {data.bills.length}</span>
              <button type="button" disabled={billPage >= billPageCount - 1} onClick={() => setBillPage((page) => Math.min(billPageCount - 1, page + 1))}>Next</button>
            </nav>
            <label className="reminder-toggle">
              <span><Bell size={18} /><span><strong>Payment reminders</strong><small>Get a nudge 3 days before each bill</small></span></span>
              <input type="checkbox" checked={data.reminders} onChange={(e) => { save({ ...data, reminders: e.target.checked }); flash(e.target.checked ? 'Reminders turned on' : 'Reminders turned off'); }} />
              <i />
            </label>
          </section>

        </div>

        {false && <section className="tools-section">
          <div className="panel-heading"><div><h2>Explore money tools</h2><p>Built for everyday Caribbean life</p></div></div>
          <div className="tool-grid">
            <button className="tool-card" onClick={() => setActiveDrill('gas')}>
              <span className="tool-icon coral"><Flame size={22} /></span>
              <span><strong>Gas drill</strong><small>Capture gas usage, compare periods and find practical efficiencies.</small></span>
              <ChevronRight size={18} />
            </button>
            {[
              [Droplets, 'Water saver', 'Upload or enter a bill, then get practical ways to use less.', 'Review my water bill and ask me questions before suggesting ways to save water.', 'blue'],
              [Lightbulb, 'Energy coach', 'Spot costly habits and lower electricity use at home.', 'Help me lower my energy bill. Ask about my appliances, household and daily routines.', 'gold'],
              [ShoppingBasket, 'Grocery planner', 'Plan local meals and shop within a weekly budget.', 'Create a Barbados grocery plan. Ask about my household, diet and weekly budget.', 'green'],
              [ShieldCheck, 'Credit health', 'Understand how late bills can affect future borrowing.', 'Explain how my bill payment habits may affect credit and borrowing. Keep it educational.', 'violet'],
              [ReceiptText, 'Tax-aware spending', 'Learn which expenses may qualify—then verify locally.', 'Help me identify expenses that may be tax deductible or refundable in Barbados, and tell me what to verify with the BRA.', 'coral'],
              [TrendingUp, 'Side hustle helper', 'Turn your skills and spare time into extra income.', 'Help me choose and validate a Caribbean side hustle based on my skills, time and startup budget.', 'teal'],
            ].map(([Icon, title, copy, prompt, color]) => (
              <button className="tool-card" key={title} onClick={() => {
                if (title === 'Water saver') return setActiveDrill('water');
                if (title === 'Energy coach') return setActiveDrill('electricity');
                if (title === 'Grocery planner') return setActiveDrill('groceries');
                if (title === 'Credit health') return openCreditHealth();
                return askBillsAgent(prompt);
              }}>
                <span className={`tool-icon ${color}`}><Icon size={22} /></span>
                <span><strong>{title}</strong><small>{copy}</small></span>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        </section>}

        <p className="disclaimer">Isle provides educational guidance, not financial or tax advice. Confirm tax eligibility with the Barbados Revenue Authority or a qualified local professional.</p>
      </section>

      {showAdd && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowAdd(false); }}>
          <form className="bill-modal" onSubmit={addBill}>
            <div className="modal-title"><div><p className="eyebrow">NEW PAYMENT</p><h2>Add a bill</h2></div><button type="button" className="icon-button" onClick={() => setShowAdd(false)}><X /></button></div>
            <label>Bill name<input autoFocus placeholder="e.g. Internet" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label>Provider<input placeholder="e.g. Digicel" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} /></label>
            <div className="form-row">
              <label>Amount (BBD)<input type="number" min="0" step="0.01" placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></label>
              <label>Due date<input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} required /></label>
            </div>
            <button className="primary-button wide" type="submit">Save bill</button>
          </form>
        </div>
      )}
      {!showMiniChat && (
        <button
          type="button"
          className="bills-agent-launcher"
          onClick={() => setShowMiniChat(true)}
          aria-label="Open mini chat"
        >
          <span><Sparkles size={21} /></span>
          <strong>Bills Agent</strong>
        </button>
      )}
      {showMiniChat && (
        <div className="bills-mini-chat" role="dialog" aria-label="Bills Agent mini chat">
          <div className="bills-mini-chat-header">
            <div><Sparkles size={17} /><strong>Bills Agent</strong></div>
            <button type="button" onClick={() => setShowMiniChat(false)} aria-label="Close mini chat"><X size={19} /></button>
          </div>
          <iframe
            src="/chat?embedded=1&agent=Bills"
            title="Bills Agent chat"
            className="bills-mini-chat-frame"
          />
        </div>
      )}
      {showTools && (
        <div className="bills-tools-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowTools(false); }}>
          <div className="bills-tools-drawer">
            <button type="button" className="bills-tools-close" onClick={() => setShowTools(false)} aria-label="Close money tools"><X size={20} /></button>
            <ChatBarBills
              bills={data.bills}
              reminders={data.reminders}
              financialSummary={financialSummary}
              onPrompt={askBillsAgent}
              onAddBill={() => { setShowTools(false); setShowBillDrillPicker(true); }}
            />
          </div>
        </div>
      )}
      {toast && <div className="bills-toast"><ShieldCheck size={18} /> {toast}</div>}
      {showBillDrillPicker && (
        <div className="modal-backdrop bill-drill-picker-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowBillDrillPicker(false)}>
          <section className="bill-drill-picker" role="dialog" aria-modal="true" aria-label="Choose bill type">
            <div className="modal-title">
              <div><p className="eyebrow">ADD A BILL</p><h2>Which bill are you adding?</h2><small>Utility bills use the guided manual or OCR drill.</small></div>
              <button type="button" className="icon-button" onClick={() => setShowBillDrillPicker(false)}><X /></button>
            </div>
            <div className="bill-drill-options">
              <button onClick={() => { setShowBillDrillPicker(false); setLinkedBill(null); setActiveDrill('water'); }}><span className="tool-icon blue"><Droplets /></span><span><strong>Water</strong><small>Bill intake, usage questions and saving advice</small></span><ChevronRight /></button>
              <button onClick={() => { setShowBillDrillPicker(false); setLinkedBill(null); setActiveDrill('electricity'); }}><span className="tool-icon gold"><Lightbulb /></span><span><strong>Electricity</strong><small>Bill comparison and household energy questions</small></span><ChevronRight /></button>
              <button onClick={() => { setShowBillDrillPicker(false); setLinkedBill(null); setActiveDrill('gas'); }}><span className="tool-icon coral"><Flame /></span><span><strong>Gas</strong><small>Usage review, comparison and efficiency advice</small></span><ChevronRight /></button>
              <button onClick={() => { setShowBillDrillPicker(false); setLinkedBill(null); setActiveDrill('grocery-bill'); }}><span className="tool-icon green"><ShoppingBasket /></span><span><strong>Grocery Bill</strong><small>For supermarket, restaurant, shop, etc. purchases</small></span><ChevronRight /></button>
              <button onClick={() => { setShowBillDrillPicker(false); setShowAdd(true); }}><span className="tool-icon green"><ReceiptText /></span><span><strong>Other bill</strong><small>Enter a standard bill manually</small></span><ChevronRight /></button>
            </div>
            <p className="picker-note"><Gauge size={15} /> Appliance drills are added from an existing Bill.</p>
          </section>
        </div>
      )}
      {showSavings && (
        <div className="modal-backdrop savings-pop-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowSavings(false)}>
          <section className="savings-pop-card" role="dialog" aria-modal="true" aria-label="Savings">
            <div className="modal-title">
              <div><p className="eyebrow">SAVINGS</p><h2>Your savings</h2></div>
              <button type="button" className="icon-button" onClick={() => setShowSavings(false)} aria-label="Close savings"><X /></button>
            </div>
            <div className="savings-tabs" role="tablist" aria-label="Savings views">
              <button type="button" role="tab" aria-selected={savingsTab === 'saved'} className={savingsTab === 'saved' ? 'active' : ''} onClick={() => setSavingsTab('saved')}>Saved</button>
              <button type="button" role="tab" aria-selected={savingsTab === 'goals'} className={savingsTab === 'goals' ? 'active' : ''} onClick={() => setSavingsTab('goals')}>Goals</button>
            </div>
            {savingsTab === 'saved' ? (
              <div className="savings-planner">
                {financeLoading && !financialSummary ? <div className="finance-loading">Calculating savings…</div> : financialSummary && <>
                  <div className={`auto-savings-total ${financialSummary.calculatedSavings < 0 ? 'negative' : ''}`}><span>Income − bills − expenses</span><strong>{money(financialSummary.calculatedSavings)}</strong><small>{money(financialSummary.monthlyIncome)} income − {money(financialSummary.monthlyBills)} bills − {money(financialSummary.additionalExpensesTotal)} other expenses</small></div>
                  <div className="finance-summary-grid"><div><span>Monthly budget</span><strong>{financialSummary.budgetLimit == null ? 'Not set' : money(financialSummary.budgetLimit)}</strong></div><div><span>Budget remaining</span><strong>{financialSummary.budgetRemaining == null ? 'Set a budget' : money(financialSummary.budgetRemaining)}</strong></div></div>
                  <form className="mini-finance-form" onSubmit={saveBudget}><strong>Set monthly spending budget</strong><div><input type="number" min="0" step="0.01" placeholder="Budget amount" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} required /><button disabled={financeLoading}>Save</button></div></form>
                </>}
                {financeError && <p className="credit-inline-error">{financeError}</p>}
              </div>
            ) : (
              <div className="savings-goals-panel">
                <form className="goal-form" onSubmit={saveGoal}><strong>Create a savings target</strong><input placeholder="Goal name" value={goalForm.name} onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })} required /><textarea placeholder="Why are you saving for this?" value={goalForm.reason} onChange={(e) => setGoalForm({ ...goalForm, reason: e.target.value })} required /><div><input type="number" min="0.01" step="0.01" placeholder="Target amount" value={goalForm.targetAmount} onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })} required /><input type="date" value={goalForm.targetDate} onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })} /></div><button className="primary-button wide" disabled={financeLoading}>Create goal</button></form>
                <div className="goal-list">{(financialSummary?.goals || []).map((goal) => <article key={goal.id}><div><strong>{goal.name}</strong><small>{goal.reason}</small></div><span>{money(goal.savedAmount)} / {money(goal.targetAmount)}</span><i><b style={{ width: `${goal.progress}%` }} /></i></article>)}{!financialSummary?.goals?.length && <p>No savings goals yet.</p>}</div>
                {financeError && <p className="credit-inline-error">{financeError}</p>}
              </div>
            )}
          </section>
        </div>
      )}
      {incomeCard}
      {showCreditMonitor && (
        <div className="modal-backdrop savings-pop-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowCreditMonitor(false)}>
          <section className="savings-pop-card credit-health-card" role="dialog" aria-modal="true" aria-label="Credit health monitoring">
            <div className="modal-title"><div><p className="eyebrow">CREDIT HEALTH</p><h2>Automatic borrowing-health check</h2></div><button type="button" className="icon-button" onClick={() => setShowCreditMonitor(false)}><X /></button></div>
            {creditHealthLoading && !creditHealth ? <div className="credit-health-loading"><ShieldCheck size={27} /><strong>Calculating from your known records…</strong></div> : creditHealthError ? <div className="credit-health-error"><strong>We couldn’t update credit health</strong><span>{creditHealthError}</span><button type="button" onClick={loadCreditHealth}>Try again</button></div> : creditHealth?.provisional ? (
              <form className="credit-questionnaire" onSubmit={submitCreditQuestionnaire}>
                <div className="credit-score-head provisional"><span>More info needed</span><strong>—</strong><small>Complete these missing details before Isle shows a health indicator.</small></div>
                <div className="credit-known-summary"><span>Known monthly bills</span><strong>{money(creditHealth.known?.monthlyBills)}</strong></div>
                <BillsQuickChat context="credit health and borrowing readiness" fields={(creditHealth.questions || []).map(({ field, question }) => ({ field, label: question, placeholder: 'Enter a number or explain naturally' }))} values={creditAnswers} onAnswer={(field, answer) => setCreditAnswers((current) => ({ ...current, [field]: answer }))} title="Credit health quick chat" />
                {creditHealthError && <p className="credit-inline-error">{creditHealthError}</p>}
                <button className="primary-button wide" disabled={creditHealthLoading}>{creditHealthLoading ? 'Updating…' : 'Save and calculate credit health'}</button>
              </form>
            ) : creditHealth ? (
              <div className="credit-health-result">
                <div className={`credit-score-head ${creditHealth.band}`}><span>{String(creditHealth.band).replaceAll('_', ' ')}</span><strong>{creditHealth.score}/100</strong><small>Educational indicator based on the information stored in Isle.</small></div>
                <div className="credit-factor-grid">
                  <div><span>Payment history</span><strong>{creditHealth.factors?.paymentHistory?.late || 0} late · {creditHealth.factors?.paymentHistory?.missed || 0} missed</strong></div>
                  <div><span>Credit usage</span><strong>{((creditHealth.factors?.creditUtilization || 0) * 100).toFixed(0)}%</strong></div>
                  <div><span>Account history</span><strong>{creditHealth.factors?.accountHistoryMonths || 0} months</strong></div>
                  <div><span>Applications</span><strong>{creditHealth.factors?.applications6m || 0} in 6 months</strong></div>
                  <div><span>Defaults / collections</span><strong>{creditHealth.factors?.adverseEvents?.defaults || 0} / {creditHealth.factors?.adverseEvents?.collections || 0}</strong></div>
                  <div><span>Affordability</span><strong>{creditHealth.factors?.affordabilityRatio == null ? 'Not available' : `${(creditHealth.factors.affordabilityRatio * 100).toFixed(0)}%`}</strong></div>
                </div>
                <p className="credit-health-note">This is not an official credit-bureau score or a lending decision. It helps you spot habits that may affect future borrowing.</p>
                <button className="primary-button wide" onClick={() => { setShowCreditMonitor(false); askBillsAgent(`Review my credit-health indicator of ${creditHealth.score}/100 and help me improve the weakest factors. Keep it educational.`); }}>Review improvement steps</button>
              </div>
            ) : null}
          </section>
        </div>
      )}
      {selectedExpenseBill && (
        <div className="modal-backdrop expense-pop-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelectedExpenseBill(null)}>
          <section className="expense-pop-card" role="dialog" aria-modal="true" aria-label={`${selectedExpenseBill.name} expense details`}>
            <div className="expense-pop-header">
              <div className={`bill-icon ${selectedExpenseBill.color}`}>{iconFor(selectedExpenseBill.icon)}</div>
              <div><p className="eyebrow">EXPENSES</p><h2>{selectedExpenseBill.name} expenses</h2><span>{selectedExpenseBill.provider || 'Local provider'}</span></div>
              <button type="button" className="icon-button" onClick={() => setSelectedExpenseBill(null)} aria-label="Close expense details"><X /></button>
            </div>
            <div className="expense-list-total"><span>Current bill total</span><strong>{money(selectedExpenseBill.amount)}</strong></div>
            <div className="expense-items-list">
              <div className="expense-items-heading"><strong>Tracked expense contributions</strong><span>{selectedExpenseItems.length} item{selectedExpenseItems.length === 1 ? '' : 's'}</span></div>
              <div className="expense-items-scroll" aria-label="Scrollable expense contributions">
              {selectedExpenseItems.length === 0 ? (
                <div className="expense-empty"><Gauge /><strong>No expenses tracked yet</strong><span>Add an appliance or device to estimate how much it contributes to this bill.</span></div>
              ) : visibleExpenseItems.map((item, index) => (
                <article className="expense-item" key={`${item.createdAt || 'expense'}-${index}`}>
                  <span className="expense-item-icon"><Gauge size={18} /></span>
                  <div>
                    <strong>{item.inputs?.itemName || item.inputs?.applianceName || 'Expense item'}</strong>
                    {item.type === 'grocery_item' && (
                      <small>
                        {verifyingTaxIds.includes(item.id)
                          ? 'Consulting current BRA guidance…'
                          : String(item.inputs?.taxNote || `${String(item.inputs?.taxTreatment || 'verify').replaceAll('_', ' ')} — not yet verified`).split(' Source:')[0]}
                      </small>
                    )}
                  </div>
                  <div className="expense-item-values"><strong>{money(item.result?.monthlyCost || 0)}</strong><small>{Number(
                    item.type === 'grocery_item' && !Number(item.result?.contribution)
                      ? (Number(item.result?.monthlyCost || 0) / Number(selectedExpenseBill.amount || 1)) * 100
                      : item.result?.contribution || 0
                  ).toFixed(1)}% of bill</small></div>
                </article>
              ))}
              </div>
            </div>
            <nav className="expense-pagination" aria-label="Expenses pagination">
              <button type="button" disabled={expensePage === 0} onClick={() => setExpensePage((page) => Math.max(0, page - 1))}>Previous</button>
              <span>Page {expensePage + 1} of {expensePageCount} · Items {selectedExpenseItems.length ? expensePage * expensesPerPage + 1 : 0}–{Math.min(selectedExpenseItems.length, (expensePage + 1) * expensesPerPage)} of {selectedExpenseItems.length}</span>
              <button type="button" disabled={expensePage >= expensePageCount - 1} onClick={() => setExpensePage((page) => Math.min(expensePageCount - 1, page + 1))}>Next</button>
            </nav>
            <InternalAdvice>{billAdvice(selectedExpenseBill)}</InternalAdvice>
            <div className="expense-pop-actions">
              {['water', 'electricity', 'gas'].includes(inferBillType(selectedExpenseBill)) && (
                <button className="expense-appliance-action" onClick={() => { const bill = selectedExpenseBill; setSelectedExpenseBill(null); setLinkedBill(bill); setActiveDrill('appliance'); }}>
                  <span><Gauge size={20} /></span>
                  <span>
                    <strong>{inferBillType(selectedExpenseBill) === 'water' ? 'Add Water Usage Contribution' : inferBillType(selectedExpenseBill) === 'gas' ? 'Add Gas Appliance Contribution' : 'Add Appliance Contribution'}</strong>
                    <small>{inferBillType(selectedExpenseBill) === 'water' ? 'Enter flow rate, minutes and daily uses to estimate water consumption.' : inferBillType(selectedExpenseBill) === 'gas' ? 'Enter fuel consumption and usage time to estimate gas cost.' : 'Scan wattage and enter usage time to estimate electricity cost.'}</small>
                  </span>
                  <ChevronRight size={19} />
                </button>
              )}
              {inferBillType(selectedExpenseBill) === 'grocery' && (
                <>
                  <button className="expense-appliance-action" onClick={() => { const bill = selectedExpenseBill; setSelectedExpenseBill(null); setLinkedBill(bill); setActiveDrill('groceries'); }}>
                    <span><ShoppingBasket size={20} /></span><span><strong>Open Grocery Planner</strong><small>Use this bill and its receipt items to create a household shopping plan and weekly budget.</small></span><ChevronRight size={19} />
                  </button>
                  <button className="expense-appliance-action" onClick={() => { const bill = selectedExpenseBill; setSelectedExpenseBill(null); setLinkedBill(bill); setActiveDrill('grocery-item'); }}>
                    <span><ReceiptText size={20} /></span><span><strong>Add Grocery Item Contribution</strong><small>Record item, quantity, price, category and potential tax treatment.</small></span><ChevronRight size={19} />
                  </button>
                </>
              )}
              <button className="expense-agent-action" onClick={() => { const bill = selectedExpenseBill; setSelectedExpenseBill(null); askBillsAgent(`Review my ${bill.name} bill of ${money(bill.amount)} and help me find savings.`); }}>
                <Sparkles size={17} /> Ask Bills Agent about this expense
              </button>
            </div>
          </section>
        </div>
      )}
      {activeDrill && (
        <BillsDrillModal
          drill={activeDrill}
          bills={data.bills}
          linkedBill={linkedBill}
          onClose={() => { setActiveDrill(null); setLinkedBill(null); }}
          onSaveBill={saveDrillBill}
          onSaveAnalysis={saveDrillAnalysis}
        />
      )}
    </main>
  );
};

export default BillsAgent;
